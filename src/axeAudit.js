/**
 * i11y - Axe Quick Scan
 * 
 * Fast automated accessibility scan using Axe-core.
 * Crawls site (sitemap + DOM discovery) and generates report.
 * 
 * Usage: bun run axe <url> [options]
 * 
 * Options:
 *   --max-pages <n>  Maximum pages to scan (default: 50)
 *   --lang <code>    Report language: en, de (default: en)
 *   --headed         Run with visible browser
 *   --help           Show help
 */

import { chromium } from 'playwright';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

import { ensureProtocol, getBaseDomain } from './lib/urlUtils.js';
import { crawl, checkBrokenLinks } from './lib/crawler.js';
import { writeReports } from './lib/report.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// --- CLI ARGUMENT PARSING ---

function parseArgs(args) {
  const result = {
    url: null,
    maxPages: 50,
    lang: 'en',
    headed: false,
    help: false,
    checkLinks: false  // opt-IN now (slow)
  };
  
  let i = 0;
  while (i < args.length) {
    const arg = args[i];
    
    if (arg === '--help' || arg === '-h') {
      result.help = true;
    } else if (arg === '--headed') {
      result.headed = true;
    } else if (arg === '--check-links') {
      result.checkLinks = true;
    } else if (arg === '--max-pages' && args[i + 1]) {
      result.maxPages = parseInt(args[i + 1], 10) || 50;
      i++;
    } else if ((arg === '--lang' || arg === '-l') && args[i + 1]) {
      result.lang = args[i + 1];
      i++;
    } else if (!arg.startsWith('-') && !result.url) {
      result.url = arg;
    }
    
    i++;
  }
  
  return result;
}

function showHelp() {
  console.log(`
i11y - Axe Quick Scan

Fast automated accessibility scan using Axe-core.

Usage:
  bun run axe <url> [options]

Examples:
  bun run axe apple.com
  bun run axe https://example.com --max-pages 30
  bun run axe nordcloud.com --lang de
  bun run axe mozilla.org --headed

Options:
  --max-pages <n>  Maximum pages to scan (default: 50)
  --lang <code>    Report language: en, de (default: en)
  --headed         Run with visible browser (for debugging)
  --check-links    Enable broken link checking (slow, ~1 sec/link)
  --help, -h       Show this help message

Output:
  Creates evidence folder with:
  - report.pdf       Professional PDF report
  - report.json      Structured scan data
  - report.md        Human-readable Markdown
  - raw/pages.jsonl  Per-page Axe results
`);
}

// --- EVIDENCE FOLDER ---

function getEvidencePath(url) {
  const domain = new URL(url).hostname.replace('www.', '').replace(/\./g, '_');
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const folderName = `${domain}_axe_${timestamp}`;
  return path.join(__dirname, '..', 'evidence', folderName);
}

// --- PROGRESS LOGGING ---

function logProgress(info) {
  const { phase, current, max, queued, url, status, error, message, linksAdded } = info;
  
  if (phase === 'sitemap') {
    console.log(`📋 ${message}`);
  } else if (phase === 'crawl' && url) {
    const progress = `[${current}/${max}]`;
    const queueInfo = queued > 0 ? ` (${queued} queued)` : '';
    
    if (status === 'scanned') {
      const links = linksAdded > 0 ? ` +${linksAdded} links` : '';
      console.log(`✅ ${progress} ${url}${links}${queueInfo}`);
    } else if (status === 'error') {
      console.log(`❌ ${progress} ${url} — ${error}`);
    } else {
      console.log(`🔍 ${progress} Scanning: ${url}${queueInfo}`);
    }
  } else if (phase === 'complete') {
    console.log(`\n${message}`);
  }
}

// --- MAIN ---

async function main() {
  const args = parseArgs(process.argv.slice(2));
  
  if (args.help) {
    showHelp();
    process.exit(0);
  }
  
  if (!args.url) {
    console.error('❌ Error: URL is required\n');
    showHelp();
    process.exit(1);
  }
  
  const startUrl = ensureProtocol(args.url);
  const baseDomain = getBaseDomain(startUrl);
  
  if (!baseDomain) {
    console.error(`❌ Error: Invalid URL: ${args.url}`);
    process.exit(1);
  }
  
  const config = {
    maxPages: args.maxPages,
    lang: args.lang,
    headed: args.headed,
    headless: !args.headed,
    checkLinks: args.checkLinks
  };
  
  console.log(`
🔍 i11y Axe Quick Scan
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Target:     ${startUrl}
Domain:     ${baseDomain} (+ subdomains)
Max Pages:  ${config.maxPages}
Language:   ${config.lang.toUpperCase()}
Mode:       ${config.headless ? 'Headless' : 'Headed'}
Link Check: ${config.checkLinks ? 'Enabled (slow)' : 'Skipped'}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`);

  const evidencePath = getEvidencePath(startUrl);
  await fs.mkdir(evidencePath, { recursive: true });
  console.log(`📁 Evidence: ${evidencePath}\n`);
  
  const startTime = Date.now();
  
  // Launch browser with stealth settings
  console.log('🚀 Launching browser...\n');
  
  // Get system timezone dynamically to match IP location
  const systemTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const systemLocale = Intl.DateTimeFormat().resolvedOptions().locale || 'en-US';
  
  const browser = await chromium.launch({
    headless: config.headless,
    args: [
      '--disable-blink-features=AutomationControlled',
      '--disable-dev-shm-usage',
      '--no-sandbox',
      '--disable-setuid-sandbox',
    ]
  });
  
  // Stealth config: Simulate MacBook Air M1 (Retina display)
  // - 16:10 aspect ratio (Mac standard, NOT 16:9 Windows)
  // - 1440x900 logical resolution (default macOS scaling)
  // - deviceScaleFactor 2 for Retina
  // - Timezone matches system/IP location
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
    viewport: { width: 1440, height: 900 },
    screen: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    locale: systemLocale,
    timezoneId: systemTimezone,
    // Bypass some bot detection
    bypassCSP: true,
    ignoreHTTPSErrors: true,
    // Grant permissions to appear more like real user
    permissions: ['geolocation'],
  });
  
  // Add stealth script to hide automation
  await context.addInitScript(() => {
    // Hide webdriver flag (primary bot detection method)
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    // Add chrome runtime object (expected on real Chrome)
    window.navigator.chrome = { runtime: {} };
    // Hide automation-related properties
    delete window.cdc_adoQpoasnfa76pfcZLmcfl_Array;
    delete window.cdc_adoQpoasnfa76pfcZLmcfl_Promise;
    delete window.cdc_adoQpoasnfa76pfcZLmcfl_Symbol;
  });
  
  const page = await context.newPage();
  
  try {
    // Run the crawl
    const { results, stats, uniqueHrefs } = await crawl(page, startUrl, {
      maxPages: config.maxPages,
      sitemapLimit: 25,
      onProgress: logProgress
    });

    // Check for broken links (opt-in, slow)
    let brokenLinks = { broken: [], rateLimited: [], checked: 0 };
    if (config.checkLinks) {
      console.log(`\n🔗 Checking ${uniqueHrefs.length} unique links for broken URLs...`);
      brokenLinks = await checkBrokenLinks(uniqueHrefs, {
        baseDelay: 500,
        jitter: 500,
        timeout: 5000,
        onProgress: (info) => {
          if (info.current % 25 === 0 || info.current === info.total) {
            console.log(`   [${info.current}/${info.total}] Checking links...`);
          }
        }
      });
      console.log(`   Checked ${brokenLinks.checked} links`);
      console.log(`   Found ${brokenLinks.broken.length} broken links`);
      if (brokenLinks.rateLimited.length > 0) {
        console.log(`   ⚠️  ${brokenLinks.rateLimited.length} links could not be verified (rate limited after retries)`);
      }
    }

    const duration = Date.now() - startTime;

    // Generate reports
    console.log('\n📝 Generating reports...');
    
    const { jsonReport } = await writeReports({
      evidencePath,
      target: startUrl,
      config,
      results,
      stats,
      duration,
      brokenLinks
    });
    
    // Print summary
    const { summary } = jsonReport;
    const durationSec = Math.round(duration / 1000);
    const minutes = Math.floor(durationSec / 60);
    const seconds = durationSec % 60;
    const durationStr = minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;
    
    console.log(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
✨ Scan Complete!
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📊 Results:
   Pages Scanned:    ${summary.pagesScanned}
   Pages with Issues: ${summary.pagesWithViolations}
   Total Violations:  ${summary.totalViolations}

   🔴 Critical: ${summary.bySeverity.critical}
   🟠 Serious:  ${summary.bySeverity.serious}
   🟡 Moderate: ${summary.bySeverity.moderate}
   ⚪ Minor:    ${summary.bySeverity.minor}

⏱️  Duration: ${durationStr}

📁 Reports:
   ${path.join(evidencePath, 'report.pdf')}
   ${path.join(evidencePath, 'report.md')}
   ${path.join(evidencePath, 'report.json')}
`);

  } catch (err) {
    console.error(`\n❌ Fatal error: ${err.message}`);
    console.error(err.stack);
    process.exit(1);
  } finally {
    await context.close();
    await browser.close();
  }
}

main().catch(err => {
  console.error('❌ Unexpected error:', err);
  process.exit(1);
});
