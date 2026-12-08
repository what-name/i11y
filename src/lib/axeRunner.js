/**
 * Axe Runner - Per-page Axe analysis with cookie banner handling
 */

import AxeBuilder from '@axe-core/playwright';

// Common cookie consent button selectors
const BANNER_SELECTORS = [
  // ID-based
  'button[id*="accept" i]',
  'button[id*="agree" i]',
  'button[id*="consent" i]',
  'button[id*="cookie" i]',
  'a[id*="accept" i]',
  
  // Class-based
  'button[class*="accept" i]',
  'button[class*="agree" i]',
  'button[class*="consent" i]',
  '[class*="cookie"] button',
  '[class*="consent"] button',
  '[class*="banner"] button[class*="accept" i]',
  
  // Data attributes
  '[data-testid*="accept" i]',
  '[data-testid*="cookie" i]',
  '[data-action*="accept" i]',
  
  // ARIA
  'button[aria-label*="accept" i]',
  'button[aria-label*="agree" i]',
  
  // Common frameworks (OneTrust, CookieBot, etc.)
  '#onetrust-accept-btn-handler',
  '.cc-accept',
  '.cc-allow',
  '#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll',
  '[data-cookiefirst-action="accept"]',
];

// Text patterns to look for in buttons
const ACCEPT_TEXT_PATTERNS = [
  'Accept',
  'Accept all',
  'Accept cookies',
  'I agree',
  'Agree',
  'OK',
  'Got it',
  'Allow',
  'Allow all',
  'Understood',
  'Continue',
  'Close',
];

/**
 * Attempt to dismiss cookie banner (best effort)
 * @param {import('playwright').Page} page 
 * @returns {Promise<{dismissed: boolean, selector?: string, method?: string}>}
 */
export async function tryDismissBanner(page) {
  // Method 1: Try CSS selectors
  for (const selector of BANNER_SELECTORS) {
    try {
      const btn = await page.$(selector);
      if (btn) {
        const isVisible = await btn.isVisible().catch(() => false);
        if (isVisible) {
          await btn.click({ timeout: 2000 });
          await page.waitForTimeout(500); // Let animation complete
          return { dismissed: true, selector, method: 'selector' };
        }
      }
    } catch {
      // Ignore, try next
    }
  }
  
  // Method 2: Try text-based matching
  for (const text of ACCEPT_TEXT_PATTERNS) {
    try {
      // Look for buttons with this text
      const btn = await page.locator(`button:has-text("${text}")`).first();
      const isVisible = await btn.isVisible({ timeout: 500 }).catch(() => false);
      if (isVisible) {
        await btn.click({ timeout: 2000 });
        await page.waitForTimeout(500);
        return { dismissed: true, selector: `text="${text}"`, method: 'text' };
      }
    } catch {
      // Ignore, try next
    }
  }
  
  return { dismissed: false };
}

/**
 * Run Axe analysis on a page
 * @param {import('playwright').Page} page 
 * @returns {Promise<import('axe-core').AxeResults>}
 */
export async function runAxe(page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
    .analyze();
  
  return results;
}

/**
 * Scan a single page: navigate, handle banner, run Axe
 * @param {import('playwright').Page} page 
 * @param {string} url 
 * @param {object} options
 * @param {number} options.timeout - Navigation timeout in ms
 * @returns {Promise<{
 *   url: string,
 *   status: 'scanned' | 'error',
 *   error?: string,
 *   cookieBanner?: {dismissed: boolean, selector?: string},
 *   axeResults?: import('axe-core').AxeResults,
 *   timing?: {navigation: number, banner: number, axe: number}
 * }>}
 */
export async function scanPage(page, url, options = {}) {
  const timeout = options.timeout || 30000;
  const timing = { navigation: 0, banner: 0, axe: 0 };
  
  // Navigate to URL
  const navStart = Date.now();
  try {
    const response = await page.goto(url, { 
      waitUntil: 'domcontentloaded',
      timeout 
    });
    timing.navigation = Date.now() - navStart;
    
    // Check response status
    const status = response?.status();
    if (status && status >= 400) {
      return {
        url,
        status: 'error',
        error: `HTTP ${status}`,
        timing
      };
    }
    
    // Check for non-HTML content
    const contentType = response?.headers()['content-type'] || '';
    if (contentType && !contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
      return {
        url,
        status: 'error',
        error: `Non-HTML content: ${contentType.split(';')[0]}`,
        timing
      };
    }
  } catch (err) {
    timing.navigation = Date.now() - navStart;
    
    // Classify the error
    let errorMsg = err.message || String(err);
    if (errorMsg.includes('net::ERR_')) {
      errorMsg = 'Network error: ' + (errorMsg.match(/net::\w+/)?.[0] || 'connection failed');
    } else if (errorMsg.includes('Timeout')) {
      errorMsg = 'Navigation timeout';
    }
    
    return {
      url,
      status: 'error',
      error: errorMsg,
      timing
    };
  }
  
  // Wait a bit for dynamic content
  try {
    await page.waitForLoadState('networkidle', { timeout: 5000 });
  } catch {
    // Timeout is fine, some sites never go idle
  }
  
  // Attempt to dismiss cookie banner
  const bannerStart = Date.now();
  const bannerResult = await tryDismissBanner(page);
  timing.banner = Date.now() - bannerStart;
  
  // Run Axe analysis
  const axeStart = Date.now();
  let axeResults;
  try {
    axeResults = await runAxe(page);
  } catch (err) {
    timing.axe = Date.now() - axeStart;
    return {
      url,
      status: 'error',
      error: `Axe analysis failed: ${err.message}`,
      cookieBanner: bannerResult,
      timing
    };
  }
  timing.axe = Date.now() - axeStart;

  // Capture page title for duplicate detection
  let pageTitle = '';
  try {
    pageTitle = await page.evaluate(() => document.title);
  } catch {
    // Ignore title extraction failures
  }

  // Extract rich link data for redundant link detection
  const links = await extractLinks(page);

  return {
    url,
    status: 'scanned',
    cookieBanner: bannerResult,
    axeResults,
    pageTitle,
    links,
    timing
  };
}

/**
 * Extract rich link data from page DOM
 * @param {import('playwright').Page} page
 * @returns {Promise<Array<{href: string, text: string, ariaLabel: string|null, index: number, hasImage: boolean}>>}
 */
export async function extractLinks(page) {
  try {
    const links = await page.$$eval('a[href]', anchors =>
      anchors
        .filter(a => a.href && typeof a.href === 'string')
        .map((a, index) => ({
          href: a.href,
          text: (a.textContent || '').trim().slice(0, 100),
          ariaLabel: a.getAttribute('aria-label'),
          index,
          hasImage: !!a.querySelector('img')
        }))
    );
    return links;
  } catch {
    return [];
  }
}

/**
 * Extract just hrefs from rich link data (for backward compatibility)
 * @param {Array<{href: string}>} links - Rich link data
 * @returns {string[]} Array of href values
 */
export function extractHrefs(links) {
  return links.map(l => l.href);
}
