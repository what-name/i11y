/**
 * Crawler - BFS crawl with sitemap + DOM discovery
 */

import { 
  getBaseDomain, 
  isInScope, 
  normalizeUrl, 
  shouldSkipUrl, 
  resolveUrl 
} from './urlUtils.js';
import { scanPage, extractLinks, extractHrefs } from './axeRunner.js';

/**
 * Fetch and parse robots.txt to find sitemap URLs
 * @param {string} baseUrl - Origin URL (e.g., https://apple.com)
 * @returns {Promise<string[]>} Array of sitemap URLs
 */
async function fetchSitemapFromRobots(baseUrl) {
  try {
    const robotsUrl = new URL('/robots.txt', baseUrl).href;
    const response = await fetch(robotsUrl, { 
      signal: AbortSignal.timeout(5000),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; i11yBot/1.0)' }
    });
    
    if (!response.ok) return [];
    
    const text = await response.text();
    const sitemaps = [];
    
    // Parse Sitemap: directives
    for (const line of text.split('\n')) {
      const match = line.match(/^Sitemap:\s*(.+)/i);
      if (match) {
        sitemaps.push(match[1].trim());
      }
    }
    
    return sitemaps;
  } catch {
    return [];
  }
}

/**
 * Fetch and parse a sitemap XML to extract page URLs
 * @param {string} sitemapUrl 
 * @param {number} limit - Max URLs to extract
 * @returns {Promise<string[]>}
 */
async function fetchSitemapUrls(sitemapUrl, limit = 25) {
  try {
    const response = await fetch(sitemapUrl, {
      signal: AbortSignal.timeout(10000),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; i11yBot/1.0)' }
    });
    
    if (!response.ok) return [];
    
    const text = await response.text();
    const urls = [];
    
    // Simple regex extraction of <loc> tags
    // Works for both sitemap.xml and sitemap index files
    const locMatches = text.matchAll(/<loc>([^<]+)<\/loc>/gi);
    
    for (const match of locMatches) {
      const url = match[1].trim();
      
      // If it's a nested sitemap, skip (we don't recurse in v1)
      if (url.includes('sitemap') && url.endsWith('.xml')) {
        continue;
      }
      
      urls.push(url);
      if (urls.length >= limit) break;
    }
    
    return urls;
  } catch {
    return [];
  }
}

/**
 * Discover initial URLs from sitemap sources
 * @param {string} startUrl - The start URL
 * @param {number} limit - Max URLs to collect from sitemap
 * @returns {Promise<{urls: string[], source: string}>}
 */
async function discoverFromSitemap(startUrl, limit = 25) {
  const origin = new URL(startUrl).origin;
  
  // Try robots.txt first
  const robotsSitemaps = await fetchSitemapFromRobots(origin);
  
  if (robotsSitemaps.length > 0) {
    // Use first sitemap found in robots.txt
    const urls = await fetchSitemapUrls(robotsSitemaps[0], limit);
    if (urls.length > 0) {
      return { urls, source: `robots.txt → ${robotsSitemaps[0]}` };
    }
  }
  
  // Fallback: try common sitemap locations
  const commonLocations = [
    '/sitemap.xml',
    '/sitemap_index.xml',
    '/sitemap-index.xml',
  ];
  
  for (const path of commonLocations) {
    const sitemapUrl = origin + path;
    const urls = await fetchSitemapUrls(sitemapUrl, limit);
    if (urls.length > 0) {
      return { urls, source: sitemapUrl };
    }
  }
  
  return { urls: [], source: 'none found' };
}

/**
 * Main crawl function
 * @param {import('playwright').Page} page - Playwright page instance
 * @param {string} startUrl - Starting URL
 * @param {object} options
 * @param {number} options.maxPages - Maximum pages to scan
 * @param {number} options.sitemapLimit - Max URLs from sitemap
 * @param {function} options.onProgress - Callback for progress updates
 * @returns {Promise<{
 *   results: Array<object>,
 *   stats: {
 *     pagesScanned: number,
 *     pagesErrored: number,
 *     sitemapSource: string,
 *     sitemapUrls: number,
 *     domUrls: number
 *   }
 * }>}
 */
export async function crawl(page, startUrl, options = {}) {
  const maxPages = options.maxPages || 50;
  const sitemapLimit = options.sitemapLimit || 25;
  const onProgress = options.onProgress || (() => {});
  
  const baseDomain = getBaseDomain(startUrl);
  if (!baseDomain) {
    throw new Error(`Invalid start URL: ${startUrl}`);
  }
  
  const queue = [];           // URLs to visit
  const visited = new Set();  // Normalized URLs processed
  const enqueued = new Set(); // Normalized URLs in queue (avoid dupes)
  const results = [];         // Scan results
  
  const stats = {
    pagesScanned: 0,
    pagesErrored: 0,
    sitemapSource: 'none',
    sitemapUrls: 0,
    domUrls: 0
  };
  
  /**
   * Add URL to queue if valid and not seen
   */
  function enqueue(url, source = 'dom') {
    const normalized = normalizeUrl(url);
    if (!normalized) return false;
    
    // Already processed or queued
    if (visited.has(normalized) || enqueued.has(normalized)) {
      return false;
    }
    
    // Check scope
    if (!isInScope(normalized, baseDomain)) {
      return false;
    }
    
    // Check skip rules
    const skipCheck = shouldSkipUrl(normalized);
    if (skipCheck.skip) {
      return false;
    }
    
    queue.push(url); // Keep original URL for fetching
    enqueued.add(normalized);
    
    if (source === 'sitemap') stats.sitemapUrls++;
    else stats.domUrls++;
    
    return true;
  }
  
  // Step 1: Discover from sitemap (capped)
  onProgress({ phase: 'sitemap', message: 'Checking for sitemap...' });
  const sitemapResult = await discoverFromSitemap(startUrl, sitemapLimit);
  stats.sitemapSource = sitemapResult.source;
  
  for (const url of sitemapResult.urls) {
    enqueue(url, 'sitemap');
  }
  
  onProgress({ 
    phase: 'sitemap', 
    message: `Found ${sitemapResult.urls.length} URLs from sitemap`,
    sitemapSource: sitemapResult.source
  });
  
  // Step 2: Ensure start URL is in queue
  enqueue(startUrl, 'start');
  
  // Step 3: BFS crawl
  onProgress({ phase: 'crawl', message: 'Starting crawl...' });
  
  while (queue.length > 0 && stats.pagesScanned < maxPages) {
    const url = queue.shift();
    const normalized = normalizeUrl(url);
    
    // Double-check we haven't visited (race condition protection)
    if (visited.has(normalized)) continue;
    visited.add(normalized);
    
    // Progress update
    const progress = {
      phase: 'crawl',
      current: stats.pagesScanned + 1,
      max: maxPages,
      queued: queue.length,
      url
    };
    onProgress(progress);
    
    // Scan the page
    const result = await scanPage(page, url, { timeout: 30000 });
    results.push(result);
    
    if (result.status === 'scanned') {
      stats.pagesScanned++;

      // Use links from scanPage result (already extracted)
      const hrefs = extractHrefs(result.links || []);
      let linksAdded = 0;

      for (const href of hrefs) {
        const resolved = resolveUrl(href, url);
        if (resolved && enqueue(resolved, 'dom')) {
          linksAdded++;
        }
      }

      onProgress({
        phase: 'crawl',
        current: stats.pagesScanned,
        max: maxPages,
        queued: queue.length,
        url,
        linksFound: hrefs.length,
        linksAdded,
        status: 'scanned'
      });
    } else {
      stats.pagesErrored++;
      onProgress({
        phase: 'crawl',
        current: stats.pagesScanned,
        max: maxPages,
        queued: queue.length,
        url,
        status: 'error',
        error: result.error
      });
    }
    
    // Random delay between pages (500-1500ms)
    const delay = 500 + Math.random() * 1000;
    await new Promise(r => setTimeout(r, delay));
  }
  
  // Collect unique internal hrefs for broken link checking
  const allHrefs = new Set();
  for (const result of results) {
    if (result.links) {
      for (const link of result.links) {
        if (link.href && link.href.startsWith('http')) {
          allHrefs.add(link.href);
        }
      }
    }
  }

  onProgress({
    phase: 'complete',
    message: `Crawl complete. Scanned ${stats.pagesScanned} pages.`
  });

  return { results, stats, uniqueHrefs: Array.from(allHrefs) };
}

/**
 * Check a single URL with retry on rate limiting
 * @param {string} href - URL to check
 * @param {number} timeout - Request timeout in ms
 * @param {number} maxRetries - Max retries on 429
 * @returns {Promise<{href: string, status: number, ok: boolean, error?: string, rateLimited?: boolean}>}
 */
async function checkSingleLink(href, timeout, maxRetries = 3) {
  let lastStatus = 0;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      const res = await fetch(href, {
        method: 'HEAD',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'
        }
      });

      clearTimeout(timeoutId);
      lastStatus = res.status;

      // Success
      if (res.ok) {
        return { href, status: res.status, ok: true };
      }

      // Rate limited - exponential backoff and retry
      if (res.status === 429) {
        if (attempt < maxRetries) {
          const backoff = Math.pow(2, attempt) * 1000 + Math.random() * 500;
          await new Promise(r => setTimeout(r, backoff));
          continue;
        }
        // Max retries exhausted - mark as rate limited
        return { href, status: 429, ok: false, rateLimited: true };
      }

      // Real broken link (4xx, 5xx)
      return { href, status: res.status, ok: false };

    } catch (err) {
      const errorMsg = err.name === 'AbortError' ? 'Timeout' : err.message;
      return { href, status: 0, ok: false, error: errorMsg };
    }
  }

  // Should never reach here
  return { href, status: lastStatus, ok: false };
}

/**
 * Random delay with jitter
 * @param {number} base - Base delay in ms
 * @param {number} jitter - Max jitter in ms
 */
function randomDelay(base, jitter) {
  return new Promise(r => setTimeout(r, base + Math.random() * jitter));
}

/**
 * Check for broken links using HEAD requests
 * Groups by domain to avoid hammering single servers.
 * Uses exponential backoff on rate limits.
 *
 * @param {string[]} hrefs - Array of URLs to check
 * @param {object} options
 * @param {number} options.baseDelay - Base delay between requests in ms (default: 500)
 * @param {number} options.jitter - Random jitter added to delay in ms (default: 500)
 * @param {number} options.timeout - Request timeout in ms (default: 5000)
 * @param {function} options.onProgress - Progress callback
 * @returns {Promise<{broken: Array, rateLimited: Array, checked: number}>}
 */
export async function checkBrokenLinks(hrefs, options = {}) {
  const { baseDelay = 500, jitter = 500, timeout = 5000, onProgress = () => {} } = options;

  // Filter to only http(s) links
  const httpHrefs = hrefs.filter(h => h.startsWith('http'));

  // Group by domain
  const byDomain = new Map();
  for (const href of httpHrefs) {
    try {
      const domain = new URL(href).hostname;
      if (!byDomain.has(domain)) byDomain.set(domain, []);
      byDomain.get(domain).push(href);
    } catch {
      // Invalid URL, skip
    }
  }

  const broken = [];
  const rateLimited = [];
  let checked = 0;
  const total = httpHrefs.length;

  // Process one domain at a time to avoid hammering
  for (const [domain, domainHrefs] of byDomain) {
    for (const href of domainHrefs) {
      onProgress({
        phase: 'broken-links',
        current: ++checked,
        total,
        domain
      });

      const result = await checkSingleLink(href, timeout);

      if (result.rateLimited) {
        rateLimited.push(result);
      } else if (!result.ok) {
        broken.push(result);
      }

      // Random delay between requests (human-like)
      if (checked < total) {
        await randomDelay(baseDelay, jitter);
      }
    }
  }

  return { broken, rateLimited, checked };
}
