/**
 * PDF Generator - Converts report to PDF using Playwright
 * 
 * Renders HTML report and prints to PDF with professional styling.
 */

import { chromium } from 'playwright';
import path from 'path';
import {
  getTemplate,
  isWcagViolation,
  getWcagCriterion,
  getWcagLevel,
  WCAG_CRITERIA
} from './issueTemplates.js';
import { createTranslator } from './i18n.js';

/**
 * Generate HTML from JSON report data
 * @param {object} jsonReport - The JSON report data
 * @param {string} locale - Locale code (en, de)
 * @returns {string} HTML content
 */
export function generateHtmlReport(jsonReport, locale = 'en') {
  const t = createTranslator(locale);
  const { meta, summary, topIssues, verifiedPasses, couldNotAssess, beyondStaticAnalysis, pages, errors, lawsuitRelevant } = jsonReport;
  
  const domain = new URL(meta.target).hostname;
  const dateLocale = locale === 'de' ? 'de-DE' : 'en-GB';
  const date = new Date(meta.timestamp).toLocaleString(dateLocale, {
    dateStyle: 'long',
    timeStyle: 'short'
  });

  // Categorize issues
  const wcagViolations = topIssues.filter(i => 
    i.tags?.some(tag => /^wcag2?1?a{1,2}$/.test(tag) || /^wcag\d{3,4}$/.test(tag))
  );
  const bestPractices = topIssues.filter(i => 
    !i.tags?.some(tag => /^wcag2?1?a{1,2}$/.test(tag) || /^wcag\d{3,4}$/.test(tag))
  );

  const violationCount = wcagViolations.reduce((sum, v) => sum + v.count, 0);
  const bpCount = bestPractices.reduce((sum, v) => sum + v.count, 0);

  const impactColors = {
    critical: '#dc2626',
    serious: '#ea580c',
    moderate: '#ca8a04',
    minor: '#6b7280'
  };

  const impactLabels = {
    critical: t('severity.critical'),
    serious: t('severity.serious'),
    moderate: t('severity.moderate'),
    minor: t('severity.minor')
  };

  // Labels for violations section
  const violationLabels = {
    whatsWrong: t('report.violationsSection.whatsWrong'),
    whyItMatters: t('report.violationsSection.whyItMatters'),
    details: t('report.violationsSection.details'),
    howToFix: t('report.violationsSection.howToFix'),
    foundOn: t('report.violationsSection.foundOn'),
    learnMore: t('report.violationsSection.learnMore'),
    exampleFrom: t('report.violationsSection.exampleFrom') || 'Example from',
    selector: t('report.violationsSection.selector') || 'Selector',
    pagesInstances: locale === 'de' ? '{pages} Seiten · {count} Vorkommen' : '{pages} pages · {count} instances'
  };

  let violationsHtml = '';
  wcagViolations.forEach((issue, i) => {
    const template = getTemplate(issue.id);
    const wcagCriterion = getWcagCriterion(issue.tags);
    const wcagInfo = wcagCriterion ? WCAG_CRITERIA[wcagCriterion] : null;
    
    // Get localized rule content if available
    const ruleTranslation = t(`rules.${issue.id}`);
    const hasTranslation = typeof ruleTranslation === 'object' && ruleTranslation?.title;
    
    // Use translated data if available, fallback to template, then axe data
    const title = hasTranslation ? ruleTranslation.title : (template?.title || issue.help || issue.id);
    const whatWrong = hasTranslation ? ruleTranslation.what : (template?.what || null);
    const whyMatters = hasTranslation ? ruleTranslation.why : (template?.why || null);
    const howToFix = hasTranslation ? ruleTranslation.fix : (template?.fix || null);
    
    // Extract specific details (e.g., contrast ratios)
    let details = null;
    if (template?.extractDetails && issue.examples?.[0]) {
      try { details = template.extractDetails(issue.examples[0]); } catch {}
    }
    // For color-contrast, extract from data
    if (issue.id === 'color-contrast' && issue.examples?.[0]?.data) {
      const d = issue.examples[0].data;
      if (d.contrastRatio) {
        const currentLabel = locale === 'de' ? 'Aktuell' : 'Current';
        const needLabel = locale === 'de' ? 'benötigt' : 'need';
        const colorsLabel = locale === 'de' ? 'Farben' : 'Colors';
        details = `${currentLabel}: ${d.contrastRatio}:1 (${needLabel} ${d.expectedContrastRatio}) · ${colorsLabel}: ${d.fgColor} on ${d.bgColor}`;
      }
    }
    
    // Get concrete example from first violation
    let exampleHtml = '';
    if (issue.examples?.[0]) {
      const ex = issue.examples[0];
      const pagePath = (() => { try { return new URL(ex.url).pathname || '/'; } catch { return ex.url; } })();
      exampleHtml = `
        <div class="example">
          <div class="example-label">${violationLabels.exampleFrom} <code>${escapeHtml(pagePath)}</code>:</div>
          <code class="html-snippet">${escapeHtml(ex.html || '')}</code>
          ${ex.target?.[0] ? `<div class="selector">${violationLabels.selector}: <code>${escapeHtml(ex.target[0])}</code></div>` : ''}
        </div>
      `;
    }
    
    // Format affected pages
    let affectedPagesHtml = '';
    if (issue.examples?.length > 0) {
      const uniquePages = [...new Set(issue.examples.map(e => {
        try { return new URL(e.url).pathname || '/'; } catch { return e.url; }
      }))].slice(0, 3);
      const moreLabel = locale === 'de' ? 'weitere' : 'more';
      const more = issue.pagesAffected > 3 ? ` +${issue.pagesAffected - 3} ${moreLabel}` : '';
      affectedPagesHtml = `<p class="found-on"><strong>${violationLabels.foundOn}:</strong> ${uniquePages.map(p => `<code>${escapeHtml(p)}</code>`).join(', ')}${more}</p>`;
    }

    const countLabel = violationLabels.pagesInstances.replace('{pages}', issue.pagesAffected).replace('{count}', issue.count);

    violationsHtml += `
      <div class="issue">
        <h3>${i + 1}. ${escapeHtml(title)}</h3>
        <div class="issue-meta">
          <span class="impact" style="background: ${impactColors[issue.impact] || impactColors.minor}">${impactLabels[issue.impact] || 'Minor'}</span>
          ${wcagCriterion ? `<span class="wcag">WCAG ${wcagCriterion}${wcagInfo ? ` (${wcagInfo.title})` : ''}</span>` : ''}
          <span class="count">${countLabel}</span>
        </div>
        ${whatWrong ? `<p><strong>${violationLabels.whatsWrong}:</strong> ${escapeHtml(whatWrong)}</p>` : ''}
        ${whyMatters ? `<p><strong>${violationLabels.whyItMatters}:</strong> ${escapeHtml(whyMatters)}</p>` : ''}
        ${details ? `<p><strong>${violationLabels.details}:</strong> ${escapeHtml(details)}</p>` : ''}
        ${howToFix ? `<p><strong>${violationLabels.howToFix}:</strong> ${escapeHtml(howToFix)}</p>` : ''}
        ${exampleHtml}
        ${affectedPagesHtml}
        ${issue.helpUrl ? `<a href="${issue.helpUrl}" class="learn-more">${violationLabels.learnMore} →</a>` : ''}
      </div>
    `;
  });

  let bestPracticesHtml = '';
  bestPractices.slice(0, 8).forEach((issue, i) => {
    // Get localized rule content if available
    const ruleTranslation = t(`rules.${issue.id}`);
    const hasTranslation = typeof ruleTranslation === 'object' && ruleTranslation?.title;
    const template = getTemplate(issue.id);
    
    const title = hasTranslation ? ruleTranslation.title : (template?.title || issue.help || issue.id);
    const description = hasTranslation ? ruleTranslation.what : (template?.what || issue.description || '');
    const countLabel = locale === 'de' 
      ? `${issue.pagesAffected} Seiten · ${issue.count} Vorkommen`
      : `${issue.pagesAffected} pages · ${issue.count} instances`;
    
    bestPracticesHtml += `
      <div class="issue best-practice">
        <h3>${i + 1}. ${escapeHtml(title)}</h3>
        <div class="issue-meta">
          <span class="count">${countLabel}</span>
        </div>
        <p>${escapeHtml(description)}</p>
      </div>
    `;
  });

  // Lawsuit-Relevant Checks Section
  let lawsuitHtml = '';
  const hasDuplicateTitles = lawsuitRelevant?.duplicateTitles?.length > 0;
  const hasRedundantLinks = lawsuitRelevant?.redundantLinks?.length > 0;
  const hasBrokenLinks = lawsuitRelevant?.brokenLinks?.length > 0;
  const hasRateLimited = lawsuitRelevant?.rateLimitedLinks?.length > 0;

  if (hasDuplicateTitles || hasRedundantLinks || hasBrokenLinks || hasRateLimited) {
    let duplicateTitlesHtml = '';
    if (hasDuplicateTitles) {
      let rows = '';
      lawsuitRelevant.duplicateTitles.slice(0, 10).forEach(dup => {
        const urlList = dup.urls.slice(0, 3).map(u => {
          try { return new URL(u).pathname; } catch { return u; }
        }).join(', ');
        const more = dup.urls.length > 3 ? ` +${dup.urls.length - 3} more` : '';
        rows += `<tr><td>${escapeHtml(dup.title.slice(0, 50))}</td><td class="center">${dup.count}</td><td><code>${escapeHtml(urlList)}${more}</code></td></tr>`;
      });
      duplicateTitlesHtml = `
        <div class="lawsuit-subsection">
          <h3>Duplicate Page Titles</h3>
          <p>Multiple pages share identical titles, making it difficult for screen reader users to distinguish between them.</p>
          <table class="data-table">
            <thead><tr><th>Title</th><th>Pages</th><th>URLs</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;
    }

    let redundantLinksHtml = '';
    if (hasRedundantLinks) {
      const patterns = lawsuitRelevant.redundantLinksByPattern || {};
      const totalCount = lawsuitRelevant.redundantLinks.length;

      // Pattern summary
      let patternRows = '';
      if (patterns.image_text > 0) {
        patternRows += `<tr><td>Image + Text</td><td class="center">${patterns.image_text}</td><td>Product image followed by product name</td></tr>`;
      }
      if (patterns.text_text > 0) {
        patternRows += `<tr><td>Text + Text</td><td class="center">${patterns.text_text}</td><td>Two text links (often navigation)</td></tr>`;
      }
      if (patterns.image_image > 0) {
        patternRows += `<tr><td>Image + Image</td><td class="center">${patterns.image_image}</td><td>Two consecutive image links</td></tr>`;
      }
      if (patterns.other > 0) {
        patternRows += `<tr><td>Other</td><td class="center">${patterns.other}</td><td>Other combinations</td></tr>`;
      }

      // Instance table
      let rows = '';
      lawsuitRelevant.redundantLinks.slice(0, 12).forEach(rl => {
        const pagePath = (() => { try { return new URL(rl.pageUrl).pathname; } catch { return rl.pageUrl; } })();
        const targetPath = (() => { try { return new URL(rl.href).pathname; } catch { return rl.href; } })();
        rows += `<tr><td><code>${escapeHtml(targetPath.slice(0, 30))}</code></td><td>${escapeHtml(rl.first)}</td><td>${escapeHtml(rl.second)}</td><td><code>${escapeHtml(pagePath)}</code></td></tr>`;
      });
      const moreCount = lawsuitRelevant.redundantLinks.length > 12 ? lawsuitRelevant.redundantLinks.length - 12 : 0;

      redundantLinksHtml = `
        <div class="lawsuit-subsection">
          <h3>Redundant Adjacent Links (${totalCount} instances)</h3>
          <p><strong>The Problem:</strong> Two separate links in a row go to the same URL. Screen readers announce them as separate links, confusing users.</p>

          <div class="example-box">
            <p><strong>What VoiceOver announces:</strong></p>
            <ol style="margin: 8px 0 8px 20px; font-size: 9pt;">
              <li>"Link, image" — first link (product photo)</li>
              <li>"Link, Product Name" — second link (product title)</li>
            </ol>
            <p style="font-size: 9pt; color: #64748b;">User hears two links but doesn't know they go to the same page.</p>
          </div>

          <p style="margin-top: 12px;"><strong>The Fix:</strong> Wrap both elements in a single <code>&lt;a&gt;</code> tag.</p>

          ${patternRows ? `
          <p style="margin-top: 15px;"><strong>Pattern Breakdown:</strong></p>
          <table class="data-table" style="margin-bottom: 15px;">
            <thead><tr><th>Pattern</th><th>Count</th><th>Description</th></tr></thead>
            <tbody>${patternRows}</tbody>
          </table>
          ` : ''}

          <p><strong>Instances Found:</strong></p>
          <table class="data-table">
            <thead><tr><th>Destination</th><th>Link 1</th><th>Link 2</th><th>Page</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
          ${moreCount > 0 ? `<p class="note">+ ${moreCount} more instances</p>` : ''}
        </div>
      `;
    }

    let brokenLinksHtml = '';
    if (hasBrokenLinks) {
      let rows = '';
      lawsuitRelevant.brokenLinks.slice(0, 15).forEach(bl => {
        const urlPath = (() => { try { return new URL(bl.href).pathname; } catch { return bl.href; } })();
        const error = bl.error || (bl.status >= 400 ? `HTTP ${bl.status}` : '');
        rows += `<tr><td><code>${escapeHtml(urlPath.slice(0, 50))}</code></td><td class="center">${bl.status || '—'}</td><td>${escapeHtml(error)}</td></tr>`;
      });
      brokenLinksHtml = `
        <div class="lawsuit-subsection">
          <h3>Broken Links</h3>
          <p>Links that return error status codes. Users cannot determine why navigation failed.</p>
          <table class="data-table">
            <thead><tr><th>URL</th><th>Status</th><th>Error</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;
    }

    let rateLimitedHtml = '';
    if (hasRateLimited) {
      rateLimitedHtml = `
        <div class="lawsuit-subsection">
          <h3>Links Not Verified</h3>
          <p class="note">${lawsuitRelevant.rateLimitedLinks.length} links could not be verified due to server rate limiting. Manual verification recommended.</p>
        </div>
      `;
    }

    lawsuitHtml = `
      <section class="lawsuit-section">
        <h2>⚖️ Accessibility Audit Findings</h2>
        <p>The following issues are commonly cited in accessibility complaints and lawsuits.</p>
        ${duplicateTitlesHtml}
        ${redundantLinksHtml}
        ${brokenLinksHtml}
        ${rateLimitedHtml}
      </section>
    `;
  }

  let beyondStaticHtml = '';
  if (beyondStaticAnalysis?.items?.length > 0) {
    const totalElements = beyondStaticAnalysis.totalElements || beyondStaticAnalysis.items.reduce((s, i) => s + i.count, 0);
    const elementsText = locale === 'de' ? `${totalElements} Elemente` : `${totalElements} elements`;
    const pagesText = locale === 'de' ? 'Seiten' : 'pages';
    const onText = locale === 'de' ? 'auf' : 'on';
    
    // Create simple list of items that need real testing
    let itemsList = '';
    beyondStaticAnalysis.items.slice(0, 5).forEach(item => {
      // Get localized title if available
      const ruleTranslation = t(`rules.${item.id}`);
      const itemTitle = (typeof ruleTranslation === 'object' && ruleTranslation?.title) 
        ? ruleTranslation.title 
        : item.title;
      
      itemsList += `
        <div class="pending-item">
          <strong>${escapeHtml(itemTitle)}</strong>
          <span class="pending-count">${item.count} ${locale === 'de' ? 'Elemente' : 'elements'} ${onText} ${item.pagesAffected} ${pagesText}</span>
        </div>
      `;
    });

    const realTestingItems = t('report.beyondStaticAnalysis.whatRealTestingCovers.items');
    const testingListHtml = Array.isArray(realTestingItems) 
      ? realTestingItems.map(item => `<li>${item}</li>`).join('')
      : '';

    beyondStaticHtml = `
      <section class="beyond-static">
        <h2>🔍 ${t('report.beyondStaticAnalysis.title')}</h2>
        <p class="beyond-intro">${t('report.beyondStaticAnalysis.intro').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</p>
        
        <div class="pending-tests">
          <h3>${t('report.beyondStaticAnalysis.pendingVerification') || (locale === 'de' ? 'Ausstehende Verifizierung' : 'Pending Verification')}</h3>
          ${itemsList}
        </div>
        
        <div class="real-testing-box">
          <h3>${t('report.beyondStaticAnalysis.whatRealTestingCovers.title')}</h3>
          <ul class="testing-list">
            ${testingListHtml}
          </ul>
        </div>
      </section>
    `;
  }

  let passesHtml = '';
  if (verifiedPasses?.length > 0) {
    // Get pass descriptions from locale file, with fallback to cleaning up axe descriptions
    const passList = verifiedPasses.slice(0, 10).map(p => {
      // Try to get translation from locale file
      const passTranslation = t(`passes.${p.id}`);
      let desc;
      if (typeof passTranslation === 'string' && passTranslation !== `passes.${p.id}`) {
        desc = passTranslation;
      } else {
        // Fallback: clean up axe description
        desc = p.description?.replace(/^Ensure /i, '').replace(/^Ensures? /i, '') || p.id;
      }
      return `<li>${escapeHtml(desc)}</li>`;
    }).join('');
    
    passesHtml = `
      <section class="passes">
        <h2>✅ ${t('report.passesSection.title')}</h2>
        <p>${t('report.passesSection.intro')}</p>
        <ul>${passList}</ul>
      </section>
    `;
  }

  let pagesHtml = '';
  const scannedPages = pages.filter(p => p.status === 'scanned');
  if (scannedPages.length > 0) {
    let pageRows = '';
    scannedPages.forEach(p => {
      const pagePath = (() => {
        try { return new URL(p.url).pathname || '/'; } catch { return p.url; }
      })();
      pageRows += `
        <tr>
          <td><code>${escapeHtml(pagePath)}</code></td>
          <td class="center">${p.violations}</td>
          <td class="center">${p.status === 'scanned' ? '✅' : '❌'}</td>
        </tr>
      `;
    });
    pagesHtml = `
      <section class="pages">
        <h2>${t('report.pagesSection.title')} (${scannedPages.length})</h2>
        <table class="data-table">
          <thead>
            <tr>
              <th>${t('report.pagesSection.tableHeaders.page')}</th>
              <th>${t('report.pagesSection.tableHeaders.issues')}</th>
              <th>${t('report.pagesSection.tableHeaders.status')}</th>
            </tr>
          </thead>
          <tbody>${pageRows}</tbody>
        </table>
      </section>
    `;
  }

  return `<!DOCTYPE html>
<html lang="${locale}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Accessibility Audit Report: ${escapeHtml(domain)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      font-size: 11pt;
      line-height: 1.5;
      color: #1f2937;
      padding: 40px 50px;
      max-width: 100%;
    }
    
    header {
      border-bottom: 2px solid #e5e7eb;
      padding-bottom: 20px;
      margin-bottom: 30px;
    }
    
    h1 {
      font-size: 22pt;
      font-weight: 600;
      color: #111827;
      margin-bottom: 8px;
    }
    
    .meta {
      color: #6b7280;
      font-size: 10pt;
    }
    
    .meta span { margin-right: 20px; }
    
    h2 {
      font-size: 14pt;
      font-weight: 600;
      color: #111827;
      margin: 25px 0 15px 0;
      padding-bottom: 8px;
      border-bottom: 1px solid #e5e7eb;
    }
    
    h3 {
      font-size: 11pt;
      font-weight: 600;
      color: #374151;
      margin: 15px 0 8px 0;
    }
    
    p { margin-bottom: 10px; }
    
    .summary-table {
      width: 100%;
      border-collapse: collapse;
      margin: 15px 0;
    }
    
    .summary-table th,
    .summary-table td {
      padding: 10px 12px;
      text-align: left;
      border: 1px solid #e5e7eb;
    }
    
    .summary-table th {
      background: #f9fafb;
      font-weight: 600;
    }
    
    .summary-table .number {
      text-align: center;
      font-weight: 600;
    }
    
    .violations { color: #dc2626; }
    .recommendations { color: #2563eb; }
    
    section {
      margin-bottom: 30px;
      page-break-inside: avoid;
    }
    
    .issue {
      background: #fafafa;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      padding: 15px;
      margin-bottom: 12px;
      page-break-inside: avoid;
    }
    
    .beyond-static {
      page-break-before: always;
      page-break-inside: avoid;
    }
    
    .violations-section {
      page-break-before: always;
    }
    
    .recommendations-section {
      page-break-before: always;
    }
    
    .issue h3 {
      margin: 0 0 8px 0;
    }
    
    .issue-meta {
      display: flex;
      gap: 10px;
      align-items: center;
      margin-bottom: 10px;
      flex-wrap: wrap;
    }
    
    .impact {
      color: white;
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 9pt;
      font-weight: 500;
    }
    
    .wcag {
      background: #dbeafe;
      color: #1d4ed8;
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 9pt;
    }
    
    .count {
      color: #6b7280;
      font-size: 9pt;
    }
    
    .learn-more {
      color: #2563eb;
      text-decoration: none;
      font-size: 9pt;
    }
    
    .example {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-left: 3px solid #3b82f6;
      border-radius: 4px;
      padding: 10px 12px;
      margin: 10px 0;
      font-size: 9pt;
    }
    
    .example-label {
      color: #64748b;
      margin-bottom: 6px;
    }
    
    .html-snippet {
      display: block;
      background: #1e293b;
      color: #e2e8f0;
      padding: 8px 10px;
      border-radius: 4px;
      font-family: 'SF Mono', Monaco, Consolas, monospace;
      font-size: 8.5pt;
      overflow-x: auto;
      white-space: pre-wrap;
      word-break: break-all;
    }
    
    .selector {
      color: #64748b;
      font-size: 8pt;
      margin-top: 6px;
    }
    
    .selector code {
      background: #f1f5f9;
      padding: 1px 4px;
      border-radius: 2px;
      font-size: 8pt;
    }
    
    .found-on {
      margin-top: 8px;
      font-size: 9pt;
    }
    
    .found-on code {
      background: #f1f5f9;
      padding: 1px 4px;
      border-radius: 2px;
      margin: 0 2px;
    }
    
    .beyond-static {
      background: #fffbeb;
      border: 1px solid #fcd34d;
      border-radius: 8px;
      padding: 20px;
      margin: 20px 0;
    }
    
    .beyond-static h2 {
      color: #92400e;
      border: none;
      margin-top: 0;
      padding: 0;
    }
    
    .beyond-intro {
      color: #78350f;
      margin-bottom: 15px;
    }
    
    .pending-tests {
      background: white;
      border-radius: 6px;
      padding: 12px 15px;
      margin-bottom: 15px;
    }
    
    .pending-tests h3 {
      color: #b45309;
      margin: 0 0 10px 0;
      font-size: 10pt;
    }
    
    .pending-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 6px 0;
      border-bottom: 1px solid #fef3c7;
    }
    
    .pending-item:last-child {
      border-bottom: none;
    }
    
    .pending-count {
      color: #92400e;
      font-size: 9pt;
    }
    
    .real-testing-box {
      background: white;
      border-radius: 6px;
      padding: 12px 15px;
    }
    
    .real-testing-box h3 {
      color: #b45309;
      margin: 0 0 10px 0;
      font-size: 10pt;
    }
    
    .testing-list {
      margin: 0;
      padding-left: 20px;
    }
    
    .testing-list li {
      margin-bottom: 6px;
      color: #78350f;
    }
    
    .testing-list strong {
      color: #92400e;
    }
    
    .data-table {
      width: 100%;
      border-collapse: collapse;
      margin: 12px 0;
      font-size: 10pt;
    }
    
    .data-table th,
    .data-table td {
      padding: 8px 10px;
      text-align: left;
      border: 1px solid #e5e7eb;
    }
    
    .data-table th {
      background: #f3f4f6;
      font-weight: 600;
    }
    
    .data-table .center { text-align: center; }
    
    .data-table code {
      font-family: 'SF Mono', Monaco, monospace;
      font-size: 9pt;
      background: #f3f4f6;
      padding: 1px 4px;
      border-radius: 3px;
    }
    
    .passes ul {
      margin-left: 20px;
      color: #374151;
    }
    
    .passes li {
      margin-bottom: 4px;
    }
    
    .note {
      color: #6b7280;
      font-size: 9pt;
      font-style: italic;
    }

    .lawsuit-section {
      background: #f0f9ff;
      border: 1px solid #0ea5e9;
      border-radius: 8px;
      padding: 20px;
      margin: 20px 0;
      page-break-inside: avoid;
    }

    .lawsuit-section h2 {
      color: #0369a1;
      border: none;
      margin-top: 0;
      padding: 0;
    }

    .lawsuit-subsection {
      background: white;
      border-radius: 6px;
      padding: 12px 15px;
      margin: 12px 0;
    }

    .lawsuit-subsection h3 {
      color: #0369a1;
      margin: 0 0 8px 0;
      font-size: 11pt;
    }

    .lawsuit-subsection p {
      font-size: 9pt;
      margin-bottom: 10px;
    }

    .example-box {
      background: #f8fafc;
      border-left: 3px solid #0ea5e9;
      padding: 10px 12px;
      margin: 10px 0;
      font-size: 9pt;
    }
    
    .methodology {
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      padding: 20px;
      margin-top: 30px;
    }
    
    .methodology h2 {
      margin-top: 0;
      border: none;
      padding: 0;
    }
    
    .methodology ul {
      margin-left: 20px;
      margin-bottom: 12px;
    }
    
    .methodology li {
      margin-bottom: 4px;
    }
    
    footer {
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid #e5e7eb;
      text-align: center;
      color: #9ca3af;
      font-size: 9pt;
    }
    
    @media print {
      body { padding: 20px 30px; }
      section { page-break-inside: avoid; }
      .issue { page-break-inside: avoid; }
      .beyond-static { page-break-before: always; page-break-inside: avoid; }
      .violations-section { page-break-before: always; }
      .recommendations-section { page-break-before: always; }
    }
  </style>
</head>
<body>
  <header>
    <h1>${t('report.title')}</h1>
    <p style="font-size: 15pt; color: #111827; font-weight: 600; margin-bottom: 4px;">${escapeHtml(domain)}</p>
    <p style="font-size: 9pt; color: #6b7280; margin-bottom: 12px;">${t('report.footer')}</p>
    <div class="meta">
      <span><strong>${t('report.scanned')}:</strong> ${date}</span>
      <span><strong>${t('report.pagesAnalyzed')}:</strong> ${summary.pagesScanned}</span>
    </div>
  </header>

  <section class="summary">
    <h2>${t('report.executiveSummary')}</h2>
    <p>${t('report.weScanned', { count: summary.pagesScanned, domain: escapeHtml(domain) }).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')} ${wcagViolations.length === 0 
      ? `✅ <strong>${t('report.noViolations')}</strong>`
      : `⚠️ <strong>${t('report.violationsFound', { count: wcagViolations.length })}</strong>`
    }</p>
    
    <table class="summary-table">
      <thead>
        <tr>
          <th>${t('report.category')}</th>
          <th class="number">${t('report.uniqueIssues')}</th>
          <th class="number">${t('report.totalInstances')}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="violations">🚨 ${t('report.wcagViolations')}</td>
          <td class="number">${wcagViolations.length}</td>
          <td class="number">${violationCount}</td>
        </tr>
        <tr>
          <td class="recommendations">💡 ${t('report.bestPractices')}</td>
          <td class="number">${bestPractices.length}</td>
          <td class="number">${bpCount}</td>
        </tr>
      </tbody>
    </table>
  </section>

  ${lawsuitHtml}

  ${beyondStaticHtml}

  ${wcagViolations.length > 0 ? `
  <section class="violations-section">
    <h2>🚨 ${t('report.violationsSection.title')}</h2>
    <p>${t('report.violationsSection.intro')}</p>
    ${violationsHtml}
  </section>
  ` : ''}

  ${bestPractices.length > 0 ? `
  <section class="recommendations-section">
    <h2>💡 ${t('report.recommendationsSection.title')}</h2>
    <p>${t('report.recommendationsSection.intro')}</p>
    ${bestPracticesHtml}
  </section>
  ` : ''}

  ${passesHtml}

  <section class="methodology">
    <h2>${t('report.methodology.title')}</h2>
    <p><strong>${t('report.methodology.methodologyLabel')}:</strong></p>
    <ul>
      ${t('report.methodology.items').map(item => `<li>${item.replace('{version}', '4.11').replace('{pages}', summary.pagesScanned)}</li>`).join('')}
    </ul>
    <p><strong>${t('report.methodology.limitationsLabel')}:</strong></p>
    <ul>
      ${t('report.methodology.limitations').map(item => `<li>${item}</li>`).join('')}
    </ul>
    <p><strong>${t('report.methodology.standardsLabel')}:</strong> ${t('report.methodology.standards')}</p>
  </section>

  ${pagesHtml}

  <footer>
    ${t('report.footer')}
  </footer>
</body>
</html>`;
}

/**
 * Escape HTML special characters
 */
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generate PDF from JSON report using Playwright
 * @param {object} jsonReport - The JSON report data
 * @param {string} outputPath - Path to save PDF
 * @param {object} browser - Optional existing browser instance
 * @param {string} locale - Locale code (en, de)
 * @returns {Promise<void>}
 */
export async function generatePdf(jsonReport, outputPath, browser = null, locale = 'en') {
  const html = generateHtmlReport(jsonReport, locale);
  
  const shouldCloseBrowser = !browser;
  if (!browser) {
    browser = await chromium.launch({ headless: true });
  }
  
  const context = await browser.newContext();
  const page = await context.newPage();
  
  try {
    await page.setContent(html, { waitUntil: 'networkidle' });
    
    const pageLabel = locale === 'de' ? 'Seite' : 'Page';
    
    await page.pdf({
      path: outputPath,
      format: 'A4',
      margin: {
        top: '0.75in',
        bottom: '1in',
        left: '0.5in',
        right: '0.5in'
      },
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: '<div></div>',
      footerTemplate: `
        <div style="width: 100%; font-size: 9px; color: #9ca3af; text-align: center; padding: 10px 0;">
          <span>${pageLabel} <span class="pageNumber"></span> / <span class="totalPages"></span></span>
        </div>
      `
    });
  } finally {
    await context.close();
    if (shouldCloseBrowser) {
      await browser.close();
    }
  }
}
