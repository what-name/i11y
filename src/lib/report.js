/**
 * Report Generator - JSON and Markdown output
 * 
 * Generates human-readable accessibility reports with:
 * - WCAG 2.1 AA violations (must fix for compliance)
 * - Best practice recommendations
 * - De-duplicated issues by root cause
 * - Actionable fix instructions
 */

import fs from 'fs/promises';
import path from 'path';
import {
  ISSUE_TEMPLATES,
  WCAG_CRITERIA,
  getTemplate,
  isWcagViolation,
  getWcagCriterion,
  getWcagLevel,
  categorizeIssue
} from './issueTemplates.js';
import { generatePdf } from './pdfGenerator.js';
import { createTranslator } from './i18n.js';

/**
 * Aggregate page titles to find duplicates
 * @param {Array} results - Array of scan results from crawler
 * @returns {Array<{title: string, count: number, urls: string[]}>} Duplicate titles
 */
function aggregatePageTitles(results) {
  const titleMap = new Map();

  for (const r of results) {
    if (r.status !== 'scanned' || !r.pageTitle) continue;
    const title = r.pageTitle.trim();
    if (!title) continue;

    if (!titleMap.has(title)) {
      titleMap.set(title, []);
    }
    titleMap.get(title).push(r.url);
  }

  // Return only duplicates (titles appearing on 2+ pages)
  return [...titleMap.entries()]
    .filter(([_, urls]) => urls.length > 1)
    .map(([title, urls]) => ({ title, count: urls.length, urls }))
    .sort((a, b) => b.count - a.count);
}

/**
 * Find redundant adjacent links (image + text linking to same URL)
 * @param {Array} results - Array of scan results from crawler
 * @returns {object} {issues: Array, byPattern: object}
 */
function aggregateRedundantLinks(results) {
  const issues = [];
  const byPattern = {
    image_text: 0,  // Most common: image link followed by text link
    text_text: 0,   // Two text links (e.g., nav menus)
    image_image: 0, // Two image links
    other: 0        // Other combinations
  };

  for (const r of results) {
    if (r.status !== 'scanned' || !r.links) continue;

    for (let i = 0; i < r.links.length - 1; i++) {
      const current = r.links[i];
      const next = r.links[i + 1];

      // Check if consecutive links go to same URL
      if (current.href === next.href) {
        // Determine pattern type
        const firstIsImage = current.hasImage && !current.text?.trim();
        const secondIsImage = next.hasImage && !next.text?.trim();
        const firstIsText = !!current.text?.trim() || !!current.ariaLabel;
        const secondIsText = !!next.text?.trim() || !!next.ariaLabel;

        let pattern = 'other';
        if (firstIsImage && secondIsText) {
          pattern = 'image_text';
        } else if (firstIsText && secondIsText) {
          pattern = 'text_text';
        } else if (firstIsImage && secondIsImage) {
          pattern = 'image_image';
        }
        byPattern[pattern]++;

        // Clean up labels for display
        const cleanLabel = (text) => {
          if (!text) return null;
          const trimmed = text.trim();
          // Detect raw image HTML/URLs that shouldn't be shown
          if (trimmed.startsWith('<img') || trimmed.startsWith('//') ||
              trimmed.startsWith('http') || /^\s*</.test(trimmed)) {
            return null;
          }
          // Clean up excessive whitespace
          return trimmed.replace(/\s+/g, ' ').slice(0, 50);
        };

        let firstLabel, secondLabel;
        if (firstIsImage) {
          firstLabel = '[image]';
        } else {
          firstLabel = cleanLabel(current.text) || cleanLabel(current.ariaLabel) || '[empty]';
        }
        if (secondIsImage) {
          secondLabel = '[image]';
        } else {
          secondLabel = cleanLabel(next.text) || cleanLabel(next.ariaLabel) || '[empty]';
        }

        issues.push({
          pageUrl: r.url,
          href: current.href,
          first: firstLabel,
          second: secondLabel,
          pattern
        });
      }
    }
  }

  return { issues, byPattern };
}

/**
 * Aggregate results from all scanned pages
 * @param {Array} results - Array of scan results from crawler
 * @returns {object} Aggregated data
 */
function aggregateResults(results) {
  const scanned = results.filter(r => r.status === 'scanned');
  const errors = results.filter(r => r.status === 'error');
  
  // Aggregate violations by rule ID
  const violationsByRule = new Map();
  // Aggregate passes by rule ID
  const passesByRule = new Map();
  // Aggregate incomplete by rule ID
  const incompleteByRule = new Map();
  // Track severity counts
  const bySeverity = { critical: 0, serious: 0, moderate: 0, minor: 0 };
  // Track pages with violations
  let pagesWithViolations = 0;
  
  for (const result of scanned) {
    const axe = result.axeResults;
    if (!axe) continue;
    
    let pageHasViolations = false;
    
    // Process violations
    for (const violation of axe.violations || []) {
      pageHasViolations = true;
      const nodeCount = violation.nodes?.length || 0;
      
      if (!violationsByRule.has(violation.id)) {
        violationsByRule.set(violation.id, {
          id: violation.id,
          impact: violation.impact,
          description: violation.description,
          help: violation.help,
          helpUrl: violation.helpUrl,
          tags: violation.tags,
          count: 0,
          pagesAffected: new Set(),
          examples: []
        });
      }
      
      const entry = violationsByRule.get(violation.id);
      entry.count += nodeCount;
      entry.pagesAffected.add(result.url);
      
      // Keep first few examples with full node data for detail extraction
      if (entry.examples.length < 3 && violation.nodes?.length > 0) {
        const node = violation.nodes[0];
        entry.examples.push({
          url: result.url,
          html: node.html?.slice(0, 200),
          target: node.target,
          failureSummary: node.failureSummary,
          data: node.any?.[0]?.data || node.all?.[0]?.data || null
        });
      }
      
      // Count severity
      if (violation.impact && bySeverity.hasOwnProperty(violation.impact)) {
        bySeverity[violation.impact] += nodeCount;
      }
    }
    
    if (pageHasViolations) pagesWithViolations++;
    
    // Process passes
    for (const pass of axe.passes || []) {
      const nodeCount = pass.nodes?.length || 0;
      
      if (!passesByRule.has(pass.id)) {
        passesByRule.set(pass.id, {
          id: pass.id,
          description: pass.description,
          help: pass.help,
          count: 0,
          pagesCount: 0
        });
      }
      
      const entry = passesByRule.get(pass.id);
      entry.count += nodeCount;
      entry.pagesCount++;
    }
    
    // Process incomplete
    for (const incomplete of axe.incomplete || []) {
      const nodeCount = incomplete.nodes?.length || 0;
      
      if (!incompleteByRule.has(incomplete.id)) {
        incompleteByRule.set(incomplete.id, {
          id: incomplete.id,
          description: incomplete.description,
          help: incomplete.help,
          count: 0,
          pagesCount: 0
        });
      }
      
      const entry = incompleteByRule.get(incomplete.id);
      entry.count += nodeCount;
      entry.pagesCount++;
    }
  }
  
  // Convert Maps to sorted arrays
  const violations = Array.from(violationsByRule.values())
    .map(v => ({ ...v, pagesAffected: v.pagesAffected.size }))
    .sort((a, b) => b.count - a.count);
  
  const passes = Array.from(passesByRule.values())
    .sort((a, b) => b.pagesCount - a.pagesCount);
  
  const incomplete = Array.from(incompleteByRule.values())
    .sort((a, b) => b.count - a.count);
  
  return {
    scanned,
    errors,
    violations,
    passes,
    incomplete,
    bySeverity,
    pagesWithViolations,
    totalViolations: violations.reduce((sum, v) => sum + v.count, 0),
    totalPasses: passes.reduce((sum, p) => sum + p.count, 0),
    totalIncomplete: incomplete.reduce((sum, i) => sum + i.count, 0)
  };
}

/**
 * Extract WCAG criteria from Axe tags
 * @param {string[]} tags 
 * @returns {string[]}
 */
function extractWcagCriteria(tags) {
  if (!tags) return [];
  const criteria = [];
  for (const t of tags) {
    // Only match success criterion tags like wcag143, wcag1412
    // Skip level tags like wcag2a, wcag2aa, wcag21a, wcag21aa
    const match = t.match(/^wcag(\d)(\d)(\d+)$/);
    if (match) {
      criteria.push(`${match[1]}.${match[2]}.${match[3]}`);
    }
  }
  return criteria;
}

/**
 * Generate JSON report
 * @param {object} params
 * @returns {object} Report JSON structure
 */
function generateJsonReport({ target, config, results, stats, duration, brokenLinks = [] }) {
  const agg = aggregateResults(results);
  const duplicateTitles = aggregatePageTitles(results);
  const redundantLinksData = aggregateRedundantLinks(results);

  return {
    meta: {
      tool: 'i11y-axe',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      duration_ms: duration,
      target,
      config
    },
    summary: {
      pagesScanned: agg.scanned.length,
      pagesErrored: agg.errors.length,
      pagesWithViolations: agg.pagesWithViolations,
      totalViolations: agg.totalViolations,
      totalPasses: agg.totalPasses,
      totalIncomplete: agg.totalIncomplete,
      bySeverity: agg.bySeverity
    },
    crawlStats: stats,
    topIssues: agg.violations.slice(0, 15).map(v => ({
      id: v.id,
      impact: v.impact,
      description: v.description,
      help: v.help,
      helpUrl: v.helpUrl,
      tags: v.tags,
      wcag: extractWcagCriteria(v.tags),
      count: v.count,
      pagesAffected: v.pagesAffected,
      examples: v.examples
    })),
    verifiedPasses: agg.passes.slice(0, 15).map(p => ({
      id: p.id,
      description: p.description,
      count: p.count,
      pagesVerified: p.pagesCount
    })),
    couldNotAssess: agg.incomplete.slice(0, 10).map(i => ({
      id: i.id,
      description: i.description,
      count: i.count,
      pagesAffected: i.pagesCount
    })),
    lawsuitRelevant: {
      duplicateTitles,
      redundantLinks: redundantLinksData.issues,
      redundantLinksByPattern: redundantLinksData.byPattern,
      brokenLinks: brokenLinks.broken || brokenLinks.filter?.(b => !b.ok) || [],
      rateLimitedLinks: brokenLinks.rateLimited || []
    },
    beyondStaticAnalysis: {
      summary: 'These items require real interaction testing with assistive technology.',
      totalElements: agg.incomplete.reduce((sum, i) => sum + i.count, 0),
      items: agg.incomplete.slice(0, 10).map(i => {
        const reasons = {
          'color-contrast': {
            whyNotStatic: 'Background images, gradients, or overlays prevent automated contrast calculation. Component states (hover, focus, disabled) require real interaction.',
            whatToTest: 'Contrast in all component states, text over images/gradients, non-text contrast for controls.',
            risk: 'Low-vision users may not be able to read or identify interactive elements.'
          },
          'link-in-text-block': {
            whyNotStatic: 'Determining if links are visually distinguishable requires evaluating color, underline, and focus states in context.',
            whatToTest: 'Link visibility without relying on color alone, focus and hover states.',
            risk: 'Users with color vision deficiency may not identify links within text.'
          }
        };
        const info = reasons[i.id] || {
          whyNotStatic: 'This check requires human judgment or real assistive technology interaction to verify.',
          whatToTest: 'Verify with screen reader and keyboard navigation.',
          risk: 'May create barriers for users of assistive technology.'
        };
        return {
          id: i.id,
          title: getTemplate(i.id)?.title || i.help || i.id,
          count: i.count,
          pagesAffected: i.pagesCount,
          ...info
        };
      }),
      realTestingCovers: [
        { area: 'keyboard_navigation', description: 'All controls reachable, logical tab order, no focus traps' },
        { area: 'screen_reader_announcements', description: 'Buttons, inputs, and dynamic updates announced correctly' },
        { area: 'form_error_handling', description: 'Errors announced, recovery path clear' },
        { area: 'focus_visibility', description: 'Current focus always visible and follows logical order' },
        { area: 'dynamic_content', description: 'Notifications, state changes announced to assistive technology' }
      ]
    },
    pages: results.map(r => ({
      url: r.url,
      status: r.status,
      error: r.error,
      violations: r.axeResults?.violations?.length || 0,
      passes: r.axeResults?.passes?.length || 0,
      incomplete: r.axeResults?.incomplete?.length || 0,
      cookieBanner: r.cookieBanner,
      timing: r.timing
    })),
    errors: agg.errors.map(e => ({
      url: e.url,
      error: e.error
    }))
  };
}

/**
 * Categorize issues into WCAG violations vs best practices
 * @param {Array} violations - Aggregated violations
 * @returns {object} Categorized issues
 */
function categorizeIssues(violations) {
  const wcagViolations = [];
  const bestPractices = [];
  
  for (const v of violations) {
    const isViolation = isWcagViolation(v.tags);
    const template = getTemplate(v.id);
    const wcagCriterion = getWcagCriterion(v.tags);
    const wcagLevel = getWcagLevel(v.tags);
    const wcagInfo = wcagCriterion ? WCAG_CRITERIA[wcagCriterion] : null;
    
    const enriched = {
      ...v,
      template,
      wcagCriterion,
      wcagLevel,
      wcagInfo,
      isViolation,
      // Use template title if available, fallback to axe help
      title: template?.title || v.help,
      what: template?.what || v.description,
      why: template?.why || null,
      fix: template?.fix || null,
      category: template?.category || 'Other'
    };
    
    if (isViolation) {
      wcagViolations.push(enriched);
    } else {
      bestPractices.push(enriched);
    }
  }
  
  // Sort by impact then count
  const impactOrder = { critical: 0, serious: 1, moderate: 2, minor: 3 };
  const sortByImpact = (a, b) => {
    const impactDiff = (impactOrder[a.impact] || 4) - (impactOrder[b.impact] || 4);
    if (impactDiff !== 0) return impactDiff;
    return b.count - a.count;
  };
  
  wcagViolations.sort(sortByImpact);
  bestPractices.sort(sortByImpact);
  
  return { wcagViolations, bestPractices };
}

/**
 * Extract specific details from axe node data (e.g., contrast ratios)
 * @param {object} issue - The issue with examples
 * @returns {string|null} Extracted detail string
 */
function extractIssueDetails(issue) {
  const template = getTemplate(issue.id);
  if (!template?.extractDetails || !issue.examples?.length) return null;
  
  // Try to extract from first example
  const example = issue.examples[0];
  try {
    return template.extractDetails(example);
  } catch {
    return null;
  }
}

function formatInlineCode(str) {
  if (!str) return str;

  return String(str)
    .replace(/<[^>\n]+>/g, m => `\`${m}\``)
    .replace(/\brole="[^"]+"/g, m => `\`${m}\``)
    .replace(/\balt="[^"]*"/g, m => `\`${m}\``)
    .replace(/\baria-[a-z0-9-]+="[^"]*"/gi, m => `\`${m}\``);
}

function formatMdTableCell(str) {
  return String(str).replace(/\|/g, '\\|');
}

/**
 * Format a page list for display (truncated)
 * @param {Set|Array} pages - Pages affected
 * @param {number} max - Max to show
 * @returns {string}
 */
function formatPageList(pages, max = 3) {
  const arr = Array.isArray(pages) ? pages : Array.from(pages);
  const shown = arr.slice(0, max);
  const paths = shown.map(url => {
    try {
      const u = new URL(url);
      return `\`${u.pathname || '/'}\``;
    } catch {
      return `\`${url}\``;
    }
  });
  
  if (arr.length > max) {
    return paths.join(', ') + `, +${arr.length - max} more`;
  }
  return paths.join(', ');
}

/**
 * Generate improved Markdown report with WCAG categorization
 * @param {object} jsonReport - The JSON report data
 * @param {function} t - Translation function
 * @returns {string} Markdown content
 */
function generateMarkdownReport(jsonReport, t) {
  const { meta, summary, topIssues, verifiedPasses, couldNotAssess, pages, errors, crawlStats, lawsuitRelevant } = jsonReport;
  
  const domain = new URL(meta.target).hostname;
  const dateLocale = t('meta.locale') === 'de' ? 'de-DE' : 'en-US';
  const date = new Date(meta.timestamp).toLocaleString(dateLocale, {
    dateStyle: 'long',
    timeStyle: 'short'
  });
  const duration = Math.round(meta.duration_ms / 1000);
  const minutes = Math.floor(duration / 60);
  const seconds = duration % 60;
  const durationStr = minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;
  
  // Categorize issues
  const { wcagViolations, bestPractices } = categorizeIssues(topIssues);
  
  // Count violations vs recommendations
  const violationCount = wcagViolations.reduce((sum, v) => sum + v.count, 0);
  const bpCount = bestPractices.reduce((sum, v) => sum + v.count, 0);
  const uniqueViolations = wcagViolations.length;
  const uniqueBP = bestPractices.length;
  
  let md = `# Accessibility Audit Report: ${domain}

**Scanned:** ${date}  
**Pages Analyzed:** ${summary.pagesScanned}

---

## Executive Summary

We scanned **${summary.pagesScanned} pages** on ${domain}.

| Category | Unique Issues | Total Instances |
|----------|---------------|------------------|
| 🚨 **WCAG 2.1 AA Violations** | ${uniqueViolations} | ${violationCount} |
| 💡 **Best Practice Recommendations** | ${uniqueBP} | ${bpCount} |

`;

  // Compliance statement
  if (uniqueViolations === 0) {
    md += `✅ **No WCAG 2.1 AA violations detected.** This site passes automated accessibility checks.\n\n`;
  } else {
    md += `⚠️ **${uniqueViolations} types of WCAG violations found.** These must be fixed for accessibility compliance.\n\n`;
  }

  // WCAG Violations Section
  if (wcagViolations.length > 0) {
    md += `---

## 🚨 WCAG 2.1 AA Violations (Must Fix)

These issues violate Web Content Accessibility Guidelines and may expose your organization to legal risk.

`;
    
    wcagViolations.forEach((issue, i) => {
      const impactEmoji = {
        critical: '🔴 Critical',
        serious: '🟠 Serious',
        moderate: '🟡 Moderate',
        minor: '⚪ Minor'
      }[issue.impact] || '⚪ Minor';
      
      const wcagRef = issue.wcagCriterion 
        ? `WCAG ${issue.wcagCriterion}` + (issue.wcagInfo ? ` (${issue.wcagInfo.title})` : '')
        : 'WCAG';
      
      md += `### ${i + 1}. ${issue.title}

**${impactEmoji}** · ${wcagRef} · Affects **${issue.pagesAffected} pages**

`;
      
      // What's wrong
      if (issue.what) {
        md += `**What's wrong:** ${formatInlineCode(issue.what)}\n\n`;
      }
      
      // Why it matters
      if (issue.why) {
        md += `**Why it matters:** ${formatInlineCode(issue.why)}\n\n`;
      }
      
      // Specific details (e.g., contrast ratios)
      const details = extractIssueDetails(issue);
      if (details) {
        md += `**Details:** ${details}\n\n`;
      }
      
      // How to fix
      if (issue.fix) {
        md += `**How to fix:** ${formatInlineCode(issue.fix)}\n\n`;
      }
      
      // Affected pages
      if (issue.examples?.length > 0) {
        const pageUrls = issue.examples.map(e => e.url);
        md += `**Found on:** ${formatPageList(pageUrls)}\n\n`;
      }
      
      if (issue.helpUrl) {
        md += `[📖 Learn more](${issue.helpUrl})\n\n`;
      }
      
      md += `---\n\n`;
    });
  }

  // Best Practices Section
  if (bestPractices.length > 0) {
    md += `## 💡 Recommendations (Best Practices)

These are not WCAG violations but are recommended for optimal accessibility.

`;
    
    bestPractices.slice(0, 10).forEach((issue, i) => {
      md += `### ${i + 1}. ${issue.title}

**Affects ${issue.pagesAffected} pages** · ${issue.count} instances\n\n`;
      
      if (issue.what) {
        md += `${formatInlineCode(issue.what)}`;
        if (issue.why) md += ` ${formatInlineCode(issue.why)}`;
        md += `\n\n`;
      } else {
        md += `${formatInlineCode(issue.description)}\n\n`;
      }
      
      if (issue.fix) {
        md += `**Recommendation:** ${formatInlineCode(issue.fix)}\n\n`;
      }
    });

    md += `---\n\n`;
  }

  // Lawsuit-Relevant Checks Section
  const hasDuplicateTitles = lawsuitRelevant?.duplicateTitles?.length > 0;
  const hasRedundantLinks = lawsuitRelevant?.redundantLinks?.length > 0;
  const hasBrokenLinks = lawsuitRelevant?.brokenLinks?.length > 0;
  const hasRateLimited = lawsuitRelevant?.rateLimitedLinks?.length > 0;

  if (hasDuplicateTitles || hasRedundantLinks || hasBrokenLinks || hasRateLimited) {
    md += `## ⚖️ Lawsuit-Relevant Checks

These issues are commonly alleged in ADA website accessibility lawsuits.

`;

    // Duplicate Page Titles
    if (hasDuplicateTitles) {
      md += `### Duplicate Page Titles

Multiple pages share identical titles, making it difficult for screen reader users to distinguish between them.

| Title | Pages | URLs |
|-------|-------|------|
`;
      for (const dup of lawsuitRelevant.duplicateTitles.slice(0, 10)) {
        const urlList = dup.urls.slice(0, 3).map(u => {
          try {
            return new URL(u).pathname;
          } catch {
            return u;
          }
        }).join(', ');
        const more = dup.urls.length > 3 ? ` +${dup.urls.length - 3} more` : '';
        md += `| ${formatMdTableCell(dup.title.slice(0, 50))} | ${dup.count} | ${formatMdTableCell(urlList)}${more} |\n`;
      }
      md += `\n`;
    }

    // Redundant Adjacent Links
    if (hasRedundantLinks) {
      const patterns = lawsuitRelevant.redundantLinksByPattern || {};
      const totalCount = lawsuitRelevant.redundantLinks.length;

      md += `### Redundant Adjacent Links

**${totalCount} instances found.** This is commonly cited in ADA lawsuits (e.g., *Robles v. Domino's Pizza*).

**The Problem:** Two separate \`<a>\` links in a row go to the same URL. Screen reader users hear two separate link announcements and don't know they lead to the same place.

**Example of what VoiceOver announces:**
\`\`\`
1. "Link, image"         ← first <a> (product image, no alt text)
2. "Link, Product Name"  ← second <a> (product title)
\`\`\`
The user hears two links but doesn't know they go to the same product page.

**The Fix:** Wrap both elements in a single \`<a>\` tag:
\`\`\`html
<a href="/product/123">
  <img src="product.jpg" alt="">
  Product Name
</a>
\`\`\`

`;

      // Pattern breakdown if available
      if (patterns.image_text || patterns.text_text) {
        md += `**Pattern Breakdown:**\n\n`;
        md += `| Pattern | Count | Description |\n`;
        md += `|---------|-------|-------------|\n`;
        if (patterns.image_text > 0) {
          md += `| Image + Text | ${patterns.image_text} | Product image followed by product name |\n`;
        }
        if (patterns.text_text > 0) {
          md += `| Text + Text | ${patterns.text_text} | Two text links (often in navigation) |\n`;
        }
        if (patterns.image_image > 0) {
          md += `| Image + Image | ${patterns.image_image} | Two consecutive image links |\n`;
        }
        if (patterns.other > 0) {
          md += `| Other | ${patterns.other} | Other combinations |\n`;
        }
        md += `\n`;
      }

      // Show instances grouped by destination
      md += `**Instances Found:**\n\n`;
      md += `| Destination | Link 1 | Link 2 | Page |\n`;
      md += `|-------------|--------|--------|------|\n`;

      for (const rl of lawsuitRelevant.redundantLinks.slice(0, 15)) {
        const pagePath = (() => {
          try {
            return new URL(rl.pageUrl).pathname;
          } catch {
            return rl.pageUrl;
          }
        })();
        const targetPath = (() => {
          try {
            return new URL(rl.href).pathname;
          } catch {
            return rl.href;
          }
        })();
        md += `| \`${formatMdTableCell(targetPath.slice(0, 35))}\` | ${formatMdTableCell(rl.first)} | ${formatMdTableCell(rl.second)} | \`${formatMdTableCell(pagePath)}\` |\n`;
      }
      if (lawsuitRelevant.redundantLinks.length > 15) {
        md += `\n*+ ${lawsuitRelevant.redundantLinks.length - 15} more instances*\n`;
      }
      md += `\n`;
    }

    // Broken Links
    if (hasBrokenLinks) {
      md += `### Broken Links

Links that return error status codes. Screen reader users cannot determine why navigation failed.

| URL | Status | Error |
|-----|--------|-------|
`;
      for (const bl of lawsuitRelevant.brokenLinks.slice(0, 20)) {
        const urlPath = (() => {
          try {
            return new URL(bl.href).pathname;
          } catch {
            return bl.href;
          }
        })();
        const status = bl.status || '—';
        const error = bl.error || (bl.status >= 400 ? `HTTP ${bl.status}` : '');
        md += `| \`${formatMdTableCell(urlPath.slice(0, 60))}\` | ${status} | ${formatMdTableCell(error)} |\n`;
      }
      if (lawsuitRelevant.brokenLinks.length > 20) {
        md += `\n*+ ${lawsuitRelevant.brokenLinks.length - 20} more broken links*\n`;
      }
      md += `\n`;
    }

    // Rate-Limited (Could Not Verify)
    if (hasRateLimited) {
      md += `### Links Not Verified (Rate Limited)

These links could not be verified because the server rate-limited our requests after multiple retry attempts. Manual verification is recommended.

**${lawsuitRelevant.rateLimitedLinks.length} links** could not be verified.

`;
      if (lawsuitRelevant.rateLimitedLinks.length <= 10) {
        md += `| URL |\n|-----|\n`;
        for (const rl of lawsuitRelevant.rateLimitedLinks) {
          const urlPath = (() => {
            try {
              return new URL(rl.href).pathname;
            } catch {
              return rl.href;
            }
          })();
          md += `| \`${formatMdTableCell(urlPath.slice(0, 60))}\` |\n`;
        }
      }
      md += `\n`;
    }

    md += `---\n\n`;
  }

  // What's Working Well
  if (verifiedPasses.length > 0) {
    md += `## ✅ What's Working Well

These accessibility features were verified as correctly implemented across all scanned pages:

`;
    
    // Group passes by category
    const goodItems = verifiedPasses.slice(0, 10).map(pass => {
      const template = getTemplate(pass.id);
      return template?.title || pass.description;
    });
    
    goodItems.forEach(item => {
      md += `- ${item}\n`;
    });
    
    md += `\n---\n\n`;
  }

  // Beyond Static Analysis Section
  if (couldNotAssess.length > 0) {
    const totalIncompleteElements = couldNotAssess.reduce((sum, i) => sum + i.count, 0);
    
    md += `## ⚠️ Beyond Static Analysis

Automated tools analyze code patterns and can verify approximately 30-40% of WCAG 2.1 AA requirements. The following items require **real interaction testing**—navigating with keyboard and verifying behavior with assistive technology.

`;

    // Table of incomplete items with reasons
    md += `| Issue | Elements | Pages | Why Static Analysis Cannot Verify |\n`;
    md += `|-------|----------|-------|-----------------------------------|\n`;
    
    const incompleteReasons = {
      'color-contrast': 'Background images, gradients, or overlays prevent automated calculation. Component states require interaction.',
      'link-in-text-block': 'Visual distinguishability requires evaluating color, underline, and focus states in context.',
      'aria-allowed-role': 'Role appropriateness depends on surrounding context and intended interaction pattern.',
      'default': 'Requires human judgment or assistive technology interaction to verify.'
    };
    
    couldNotAssess.slice(0, 6).forEach(item => {
      const template = getTemplate(item.id);
      const title = template?.title || item.id;
      const reason = incompleteReasons[item.id] || incompleteReasons.default;
      md += `| ${title} | ${item.count} | ${item.pagesAffected} | ${reason} |\n`;
    });
    
    md += `\n### What Real Interaction Testing Verifies\n\n`;
    md += `| Test Area | What Is Checked |\n`;
    md += `|-----------|-----------------|\n`;
    md += `| Keyboard Navigation | All controls reachable, logical tab order, no focus traps |\n`;
    md += `| Screen Reader Announcements | Buttons, inputs, and dynamic updates announced correctly |\n`;
    md += `| Form Error Handling | Errors announced, recovery path clear |\n`;
    md += `| Focus Visibility | Current focus always visible and follows logical order |\n`;
    md += `| Dynamic Content | Notifications, state changes announced to assistive technology |\n`;
    
    md += `\nThese items can be verified through real interaction testing using assistive technology.\n\n`;
    md += `---\n\n`;
  }

  // Pages Summary (collapsed)
  md += `## Pages Scanned (${pages.length})

<details>\n<summary>Click to expand full page list</summary>\n\n`;
  
  md += `| Page | Issues | Status |\n|------|--------|--------|\n`;
  
  pages.forEach(p => {
    const statusIcon = p.status === 'scanned' ? '✅' : '❌';
    const violationCount = p.status === 'scanned' ? p.violations : '—';
    const pagePath = (() => {
      try {
        return new URL(p.url).pathname || '/';
      } catch {
        return p.url;
      }
    })();
    md += `| \`${formatMdTableCell(pagePath)}\` | ${violationCount} | ${statusIcon} |\n`;
  });
  
  md += `\n</details>\n`;

  // Errors section (if any)
  if (errors.length > 0) {
    md += `\n### Pages That Could Not Be Scanned\n\n`;
    errors.forEach(e => {
      md += `- **${e.url}** — ${e.error}\n`;
    });
  }

  // Methodology
  md += `\n---\n\n## About This Report\n\n**Methodology:**\n- Automated scan using Axe-core 4.11\n- ${summary.pagesScanned} pages scanned via sitemap and DOM link discovery\n- Cookie banners dismissed where possible before scanning\n\n**Limitations:**\n- Automated tools detect ~30-40% of accessibility issues\n- Real interaction testing with assistive technology is required for full compliance\n- Dynamic content loaded after initial page load may not be assessed\n\n**Standards:** WCAG 2.1 Level AA\n\n---\n\n*Generated by [i11y Accessibility Auditor](https://github.com/what-name/i11y)*\n`;

  return md;
}

/**
 * Write reports to evidence folder
 * @param {object} params
 * @param {string} params.evidencePath - Path to evidence folder
 * @param {string} params.target - Target URL
 * @param {object} params.config - Configuration used
 * @param {Array} params.results - Scan results
 * @param {object} params.stats - Crawl stats
 * @param {number} params.duration - Duration in ms
 * @param {Array} params.brokenLinks - Broken link check results
 */
export async function writeReports({ evidencePath, target, config, results, stats, duration, brokenLinks = [] }) {
  const locale = config.lang || 'en';
  const t = createTranslator(locale);
  // Ensure directories exist
  await fs.mkdir(evidencePath, { recursive: true });
  await fs.mkdir(path.join(evidencePath, 'raw'), { recursive: true });
  
  // Generate JSON report
  const jsonReport = generateJsonReport({ target, config, results, stats, duration, brokenLinks });
  
  // Write JSON report
  await fs.writeFile(
    path.join(evidencePath, 'report.json'),
    JSON.stringify(jsonReport, null, 2)
  );
  
  // Generate and write Markdown report
  const mdReport = generateMarkdownReport(jsonReport, t);
  await fs.writeFile(
    path.join(evidencePath, 'report.md'),
    mdReport
  );
  
  // Write raw page data as JSONL
  const rawLines = results.map(r => JSON.stringify({
    url: r.url,
    status: r.status,
    error: r.error,
    cookieBanner: r.cookieBanner,
    timing: r.timing,
    axeResults: r.axeResults
  }));
  
  await fs.writeFile(
    path.join(evidencePath, 'raw', 'pages.jsonl'),
    rawLines.join('\n')
  );
  
  // Generate PDF report
  try {
    await generatePdf(jsonReport, path.join(evidencePath, 'report.pdf'), null, locale);
  } catch (err) {
    console.warn('⚠️ PDF generation failed:', err.message);
  }
  
  return { jsonReport, mdReport };
}
