/**
 * URL Utilities for Axe Crawler
 * Handles normalization, scope checking, and URL validation
 */

// AGGRESSIVE QUERY STRIPPING
// We strip ALL query parameters to prevent URL explosion from:
// - Search pages: /search?q=foo, /search?q=bar (infinite)
// - Pagination: /page?p=1, /page?p=2 (hundreds)
// - Filters: /products?color=red&size=large (combinatorial)
// - Tracking: ?utm_source=..., ?gclid=..., ?fbclid=...
//
// This may skip legitimate query-based pages. If needed in future:
// - Add --keep-query flag
// - Or whitelist specific param names

const SKIP_EXTENSIONS = new Set([
  '.pdf', '.jpg', '.jpeg', '.png', '.gif', '.svg', '.webp', '.ico',
  '.zip', '.tar', '.gz', '.rar',
  '.mp4', '.mp3', '.wav', '.avi', '.mov', '.webm',
  '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
  '.css', '.js', '.json', '.xml', '.rss', '.atom',
]);

const SKIP_PATH_PATTERNS = [
  '/login', '/logout', '/signin', '/signout', '/sign-in', '/sign-out',
  '/account', '/my-account', '/profile', '/settings',
  '/cart', '/checkout', '/basket', '/bag',
  '/admin', '/wp-admin', '/dashboard',
  '/api/', '/graphql',
];

/**
 * Extract base domain from a URL, stripping www prefix
 * @param {string} url 
 * @returns {string} Base domain (e.g., "apple.com")
 */
export function getBaseDomain(url) {
  try {
    const parsed = new URL(url);
    let hostname = parsed.hostname.toLowerCase();
    // Strip www. prefix
    if (hostname.startsWith('www.')) {
      hostname = hostname.slice(4);
    }
    return hostname;
  } catch {
    return null;
  }
}

/**
 * Check if a URL is within scope (same domain or subdomain)
 * @param {string} candidateUrl - URL to check
 * @param {string} baseDomain - Base domain to match against
 * @returns {boolean}
 */
export function isInScope(candidateUrl, baseDomain) {
  try {
    const parsed = new URL(candidateUrl);
    let hostname = parsed.hostname.toLowerCase();
    
    // Strip www. for comparison
    if (hostname.startsWith('www.')) {
      hostname = hostname.slice(4);
    }
    
    // Must be http or https
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return false;
    }
    
    // Check if hostname equals base domain or is a subdomain
    // e.g., baseDomain = "apple.com"
    // Valid: "apple.com", "support.apple.com", "www.support.apple.com"
    // Invalid: "notapple.com", "apple.com.malicious.com"
    return hostname === baseDomain || hostname.endsWith('.' + baseDomain);
  } catch {
    return false;
  }
}

/**
 * Normalize a URL for deduplication
 * - Strips fragment
 * - Strips all query parameters
 * - Lowercases hostname
 * - Removes trailing slash (except for root)
 * @param {string} url 
 * @returns {string|null} Normalized URL or null if invalid
 */
export function normalizeUrl(url) {
  try {
    const parsed = new URL(url);
    
    // Only http/https
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return null;
    }
    
    // Lowercase hostname
    parsed.hostname = parsed.hostname.toLowerCase();
    
    // Strip fragment
    parsed.hash = '';
    
    // Strip all query parameters
    parsed.search = '';
    
    // Build normalized URL
    let normalized = parsed.origin + parsed.pathname;
    
    // Remove trailing slash unless it's the root
    if (normalized.endsWith('/') && parsed.pathname !== '/') {
      normalized = normalized.slice(0, -1);
    }
    
    return normalized;
  } catch {
    return null;
  }
}

/**
 * Check if a URL should be skipped based on extension or path patterns
 * @param {string} url 
 * @returns {{skip: boolean, reason?: string}}
 */
export function shouldSkipUrl(url) {
  try {
    const parsed = new URL(url);
    const pathname = parsed.pathname.toLowerCase();
    
    // Check file extension
    const lastDot = pathname.lastIndexOf('.');
    if (lastDot !== -1) {
      const ext = pathname.slice(lastDot);
      if (SKIP_EXTENSIONS.has(ext)) {
        return { skip: true, reason: `file extension: ${ext}` };
      }
    }
    
    // Check path patterns
    for (const pattern of SKIP_PATH_PATTERNS) {
      if (pathname.includes(pattern)) {
        return { skip: true, reason: `path pattern: ${pattern}` };
      }
    }
    
    return { skip: false };
  } catch {
    return { skip: true, reason: 'invalid URL' };
  }
}

/**
 * Resolve a potentially relative URL against a base URL
 * @param {string} href - The href (may be relative)
 * @param {string} baseUrl - The current page URL
 * @returns {string|null} Absolute URL or null if invalid
 */
export function resolveUrl(href, baseUrl) {
  try {
    // Handle empty or invalid hrefs
    if (!href || typeof href !== 'string') {
      return null;
    }
    
    // Skip javascript:, mailto:, tel:, etc.
    const trimmed = href.trim();
    if (trimmed.startsWith('javascript:') || 
        trimmed.startsWith('mailto:') || 
        trimmed.startsWith('tel:') ||
        trimmed.startsWith('data:') ||
        trimmed.startsWith('#')) {
      return null;
    }
    
    // Resolve relative to base
    return new URL(trimmed, baseUrl).href;
  } catch {
    return null;
  }
}

/**
 * Ensure URL has a protocol, defaulting to https
 * @param {string} input - User input (e.g., "apple.com" or "https://apple.com")
 * @returns {string} URL with protocol
 */
export function ensureProtocol(input) {
  const trimmed = input.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return 'https://' + trimmed;
}
