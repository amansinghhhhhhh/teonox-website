#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const landingPageLib = require('./lib/landing-pages.cjs');

const ROOT = landingPageLib.ROOT;
const REGISTERED_LANDING_PAGES = landingPageLib.getPublishedLandingPages();
const DIST = path.join(ROOT, 'dist');
const GA_ID = 'G-YZ0K65RBRD';
const GA_LOADER = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
const GA_CONFIG = `gtag('config', '${GA_ID}')`;
const GTM_ID = 'GTM-NXCPRP3J';
const GTM_SNIPPET = `'GTM-NXCPRP3J'`;
const GTM_LOADER = 'googletagmanager.com/gtm.js';
const GTM_NOSCRIPT = `https://www.googletagmanager.com/ns.html?id=${GTM_ID}`;
const META_PIXEL_ID = '2960469077709298';
const META_LOADER = 'https://connect.facebook.net/en_US/fbevents.js';
const META_INIT = `fbq('init', '${META_PIXEL_ID}')`;
const META_PAGE_VIEW = `fbq('track', 'PageView')`;
const META_NOSCRIPT = `https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`;
const failures = [];

function fail(message) {
  failures.push(message);
}

function abs(relativePath) {
  return path.join(ROOT, relativePath);
}

function read(relativePath, required = true) {
  const filePath = abs(relativePath);
  if (!fs.existsSync(filePath)) {
    if (required) fail(`Missing required file: ${relativePath}`);
    return null;
  }
  return fs.readFileSync(filePath, 'utf8');
}

function countOccurrences(text, needle) {
  if (!text || !needle) return 0;
  let count = 0;
  let index = 0;
  while ((index = text.indexOf(needle, index)) !== -1) {
    count += 1;
    index += needle.length;
  }
  return count;
}

function expectExactlyOnce(relativePath, text, needle, label) {
  if (text == null) return;
  const actual = countOccurrences(text, needle);
  if (actual !== 1) {
    fail(`${label}: ${relativePath} has ${actual} occurrence(s) of ${JSON.stringify(needle)}; expected exactly 1`);
  }
}

function expectAbsent(relativePath, text, needle, label) {
  if (text == null) return;
  const actual = countOccurrences(text, needle);
  if (actual !== 0) {
    fail(`${label}: ${relativePath} has ${actual} occurrence(s) of ${JSON.stringify(needle)}; expected 0`);
  }
}

function expectSourceMatchCount(relativePath, text, pattern, expected, label) {
  if (text == null) return;
  const actual = (text.match(pattern) || []).length;
  if (actual !== expected) {
    fail(`${label}: ${relativePath} has ${actual} match(es) for ${pattern}; expected ${expected}`);
  }
}

function expectMetaPixel(relativePath, html) {
  if (html == null) return;
  expectExactlyOnce(relativePath, html, META_LOADER, 'Meta Pixel loader');
  expectExactlyOnce(relativePath, html, META_INIT, 'Meta Pixel init');
  expectExactlyOnce(relativePath, html, META_PAGE_VIEW, 'Meta Pixel PageView');
  expectExactlyOnce(relativePath, html, META_NOSCRIPT, 'Meta Pixel noscript');
}

function expectGtm(relativePath, html) {
  if (html == null) return;
  expectExactlyOnce(relativePath, html, GTM_SNIPPET, 'GTM container ID');
  expectExactlyOnce(relativePath, html, GTM_LOADER, 'GTM head loader');
  expectExactlyOnce(relativePath, html, GTM_NOSCRIPT, 'GTM noscript');
  expectAbsent(relativePath, html, GA_LOADER, 'Hardcoded GA4 loader');
  expectAbsent(relativePath, html, GA_CONFIG, 'Hardcoded GA4 config');
}

function checkSourcePatterns(relativePath, patterns) {
  const source = read(relativePath);
  if (source == null) return;
  for (const [label, pattern] of patterns) {
    if (!pattern.test(source)) {
      fail(`${relativePath}: missing ${label}`);
    }
  }
}

function listGeneratedBlogPages() {
  const blogDir = path.join(DIST, 'blog');
  if (!fs.existsSync(blogDir) || !fs.statSync(blogDir).isDirectory()) {
    fail('Missing generated blog directory: dist/blog');
    return [];
  }

  const pages = [];
  for (const entry of fs.readdirSync(blogDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const relativePath = `dist/blog/${entry.name}/index.html`;
    const absolutePath = abs(relativePath);
    if (!fs.existsSync(absolutePath)) {
      fail(`Generated blog directory is missing index.html: dist/blog/${entry.name}/`);
      continue;
    }
    pages.push({ slug: entry.name, relativePath, html: fs.readFileSync(absolutePath, 'utf8') });
  }

  if (pages.length === 0) {
    fail('No generated blog pages found under dist/blog');
  }
  return pages;
}

function listCharacterAssetFiles(directory) {
  if (!fs.existsSync(directory) || !fs.statSync(directory).isDirectory()) return [];
  return fs.readdirSync(directory);
}

function checkPerformanceMarketingWorkshopParity(page, sourceHtml, builtHtml) {
  const sourceLabel = `${page.relativeSourceDir}/index.html`;
  const builtLabel = `dist${page.route}/index.html`;
  const expectedIds = Array.from({ length: 50 }, (_, index) => String(index + 2).padStart(2, '0'));

  if (sourceHtml != null) {
    expectSourceMatchCount(sourceLabel, sourceHtml, /\bhref\s*=\s*["']#/g, 0, 'hash anchor hrefs');
    const scrollTargets = [...sourceHtml.matchAll(/data-scroll-target="([^"]+)"/g)].map((match) => match[1]);
    if (scrollTargets.length === 0) {
      fail(`${sourceLabel}: expected data-scroll-target navigation buttons`);
    }
    for (const targetId of new Set(scrollTargets)) {
      if (!sourceHtml.includes(`id="${targetId}"`)) {
        fail(`${sourceLabel}: data-scroll-target="${targetId}" has no matching id`);
      }
    }
    expectAbsent(sourceLabel, sourceHtml, 'data:image/', 'inline raster data URI');
    expectAbsent(sourceLabel, sourceHtml, 'data:font/', 'inline font data URI');
    expectAbsent(sourceLabel, sourceHtml, 'teonox-character-animations', 'legacy inline animation payload');
    const sourceCharacterIds = [...sourceHtml.matchAll(/data-character-gif="([^"]+)"/g)]
      .map((match) => match[1])
      .sort();
    if (JSON.stringify(sourceCharacterIds) !== JSON.stringify(expectedIds)) {
      fail(`${sourceLabel}: expected data-character-gif IDs 02–51 exactly once each`);
    }
  }

  if (builtHtml == null) return;

  expectSourceMatchCount(builtLabel, builtHtml, /\bhref\s*=\s*["']#/g, 0, 'hash anchor hrefs');
  expectAbsent(builtLabel, builtHtml, 'data:image/', 'inline raster data URI');
  expectAbsent(builtLabel, builtHtml, 'data:font/', 'inline font data URI');
  expectAbsent(builtLabel, builtHtml, '<style', 'inline style tag');
  expectAbsent(builtLabel, builtHtml, 'teonox-character-animations', 'legacy inline animation payload');

  const sourceScrollTargetCount = sourceHtml
    ? (sourceHtml.match(/data-scroll-target=/g) || []).length
    : null;
  const builtScrollTargetCount = (builtHtml.match(/data-scroll-target=/g) || []).length;
  if (sourceScrollTargetCount !== null && builtScrollTargetCount !== sourceScrollTargetCount) {
    fail(`${builtLabel}: data-scroll-target count (${builtScrollTargetCount}) does not match source (${sourceScrollTargetCount})`);
  }

  const builtCharacterIds = [...builtHtml.matchAll(/data-character-gif="([^"]+)"/g)]
    .map((match) => match[1])
    .sort();
  if (JSON.stringify(builtCharacterIds) !== JSON.stringify(expectedIds)) {
    fail(`${builtLabel}: expected data-character-gif IDs 02–51 exactly once each`);
  }

  const builtPosterRefs = [...new Set([...builtHtml.matchAll(/assets\/character-(\d{2})-poster-[^"'()\s]+\.webp/g)].map((match) => match[1]))]
    .sort();
  if (JSON.stringify(builtPosterRefs) !== JSON.stringify(expectedIds)) {
    fail(`${builtLabel}: expected built references to all 50 poster WebP files`);
  }

  if (!/<script\b[^>]*type="module"[^>]*src="\/performance-marketing-workshop\/assets\/[^"]+\.js"/.test(builtHtml)) {
    fail(`${builtLabel}: missing built module script under /performance-marketing-workshop/assets/`);
  }
  if (!/<link\b[^>]*rel="stylesheet"[^>]*href="\/performance-marketing-workshop\/assets\/[^"]+\.css"/.test(builtHtml)) {
    fail(`${builtLabel}: missing built stylesheet under /performance-marketing-workshop/assets/`);
  }

  const assetDirectory = path.join(DIST, 'performance-marketing-workshop', 'assets');
  const assetFiles = listCharacterAssetFiles(assetDirectory);
  const posterFiles = new Set();
  const animationFiles = new Set();
  for (const file of assetFiles) {
    const posterMatch = file.match(/^character-(\d{2})-poster-[^/]+\.webp$/);
    if (posterMatch) {
      posterFiles.add(posterMatch[1]);
      continue;
    }
    const animationMatch = file.match(/^character-(\d{2})-[^/]+\.webp$/);
    if (animationMatch) animationFiles.add(animationMatch[1]);
  }
  for (const id of expectedIds) {
    if (!posterFiles.has(id)) fail(`Missing built poster WebP for character ${id} under dist/performance-marketing-workshop/assets/`);
    if (!animationFiles.has(id)) fail(`Missing built animated WebP for character ${id} under dist/performance-marketing-workshop/assets/`);
  }
}

function checkIndexableLandingPageSitemapParity(page) {
  if (!page.indexable) return;

  const expectedLoc = `<loc>${page.publicUrl}</loc>`;
  for (const relativePath of ['dist/sitemap.xml', 'public/sitemap.xml']) {
    const sitemapXml = read(relativePath);
    if (sitemapXml == null) continue;
    expectExactlyOnce(relativePath, sitemapXml, expectedLoc, 'indexable landing page sitemap entry');
    expectAbsent(relativePath, sitemapXml, `${page.publicUrl}/`, 'trailing-slash landing page sitemap entry');
  }

  const snapshotSource = read('src/data/pageLastmod.json');
  if (snapshotSource != null) {
    try {
      const snapshot = JSON.parse(snapshotSource);
      const entry = snapshot && snapshot[page.route];
      const expectedHash = landingPageLib.hashLandingPageSources(page);
      if (!entry || entry.hash !== expectedHash || !entry.lastmod) {
        fail(`src/data/pageLastmod.json: stale or missing lastmod snapshot for ${page.route}; run npm run sitemap:dates`);
      }
    } catch (error) {
      fail(`src/data/pageLastmod.json is invalid JSON: ${error.message}`);
    }
  }
}

function extractJsonLdBlocks(html) {
  const pattern = /<script\b([^>]*)type=["']application\/ld\+json["']([^>]*)>([\s\S]*?)<\/script>/gi;
  const blocks = [];
  let match;
  while ((match = pattern.exec(html)) !== null) {
    blocks.push({ attrs: `${match[1]} ${match[2]}`, json: match[3] });
  }
  return blocks;
}

// ─── 1. GTM analytics (GTM owns GA4) ────────────────────────────────
const sourceIndexHtml = read('index.html');
const distIndexHtml = read('dist/index.html');
const blogPages = listGeneratedBlogPages();

const gtmPages = [
  'index.html',
  'dist/index.html',
  'designer/marketing-uncovered/marketing-uncovered.html',
  'public/marketing-uncovered/index.html',
  'dist/marketing-uncovered/index.html',
  'webinar-source/index.html',
  'dist/webinar.html',
  'dist/webinar-assets/index.html',
  'public/online-programme/index.html',
  'dist/online-programme/index.html',
];

expectGtm('index.html', sourceIndexHtml);
expectGtm('dist/index.html', distIndexHtml);
for (const page of blogPages) {
  expectGtm(page.relativePath, page.html);
}
for (const relativePath of gtmPages) {
  if (relativePath === 'index.html' || relativePath === 'dist/index.html') continue;
  expectGtm(relativePath, read(relativePath));
}

// ─── 1b. Meta Pixel (all SPA routes, prerendered pages, static landers) ──
const metaPixelPages = [
  'index.html',
  'dist/index.html',
  'designer/marketing-uncovered/marketing-uncovered.html',
  'public/marketing-uncovered/index.html',
  'dist/marketing-uncovered/index.html',
  'webinar-source/index.html',
  'dist/webinar.html',
  'dist/webinar-assets/index.html',
  'public/online-programme/index.html',
  'dist/online-programme/index.html',
];
for (const relativePath of metaPixelPages) {
  if (relativePath === 'index.html') {
    expectMetaPixel(relativePath, sourceIndexHtml);
  } else if (relativePath === 'dist/index.html') {
    expectMetaPixel(relativePath, distIndexHtml);
  } else {
    expectMetaPixel(relativePath, read(relativePath));
  }
}
for (const page of blogPages) {
  expectMetaPixel(page.relativePath, page.html);
}

// ─── 2. Canonical organization + report JSON-LD ─────────────────────
const GOOGLE_PROFILE_PATTERN = /<script\b(?=[^>]*\btype=["']application\/ld\+json["'])(?=[^>]*\bdata-schema-id=["']organization["'])[^>]*>((?:(?!<\/script>)[\s\S])*?)<\/script>/;
const profileMatch = sourceIndexHtml ? sourceIndexHtml.match(GOOGLE_PROFILE_PATTERN) : null;

if (!profileMatch) {
  fail('Canonical organization JSON-LD block not found in index.html');
} else {
  const canonicalBlock = profileMatch[0];
  const jsonText = canonicalBlock
    .replace(/^<script[^>]*>/, '')
    .replace(/<\/script>$/, '');
  try {
    const parsed = JSON.parse(jsonText);
    const types = Array.isArray(parsed['@type']) ? parsed['@type'] : [parsed['@type']];
    for (const requiredType of ['EducationalOrganization', 'LocalBusiness']) {
      if (!types.includes(requiredType)) {
        fail(`Canonical JSON-LD block in index.html is missing @type ${requiredType}`);
      }
    }
    if (parsed['@id'] !== 'https://teonox.com/#organization') {
      fail(`Canonical JSON-LD @id must be https://teonox.com/#organization; found ${JSON.stringify(parsed['@id'])}`);
    }
    if (JSON.stringify(parsed).includes('http://teonox.com')) {
      fail('Canonical JSON-LD block in index.html still contains an insecure http://teonox.com URL');
    }
  } catch (error) {
    fail(`Canonical organization JSON-LD in index.html is invalid JSON: ${error.message}`);
  }

  expectExactlyOnce('dist/index.html', distIndexHtml, canonicalBlock, 'canonical organization JSON-LD');
  for (const page of blogPages) {
    expectExactlyOnce(page.relativePath, page.html, canonicalBlock, 'canonical organization JSON-LD');
  }
}

if (distIndexHtml) {
  const orgNodes = extractJsonLdBlocks(distIndexHtml).filter((block) => {
    try {
      return JSON.parse(block.json)['@id'] === 'https://teonox.com/#organization';
    } catch {
      return false;
    }
  });
  if (orgNodes.length !== 1) {
    fail(`dist/index.html: expected exactly one JSON-LD node with @id https://teonox.com/#organization; found ${orgNodes.length}`);
  }
}

// ─── 2b. Marketing Uncovered standalone landing page ─────────────────
const marketingUncoveredRelativePath = 'dist/marketing-uncovered/index.html';
const marketingUncoveredHtml = read(marketingUncoveredRelativePath);
if (marketingUncoveredHtml != null) {
  expectExactlyOnce(marketingUncoveredRelativePath, marketingUncoveredHtml, GTM_SNIPPET, 'GTM container ID (marketing-uncovered)');
  expectExactlyOnce(marketingUncoveredRelativePath, marketingUncoveredHtml, GTM_LOADER, 'GTM head loader (marketing-uncovered)');
  expectExactlyOnce(marketingUncoveredRelativePath, marketingUncoveredHtml, GTM_NOSCRIPT, 'GTM noscript (marketing-uncovered)');
  expectAbsent(marketingUncoveredRelativePath, marketingUncoveredHtml, GA_LOADER, 'Hardcoded GA4 loader (marketing-uncovered)');
  expectAbsent(marketingUncoveredRelativePath, marketingUncoveredHtml, GA_CONFIG, 'Hardcoded GA4 config (marketing-uncovered)');
  if (profileMatch) {
    expectExactlyOnce(marketingUncoveredRelativePath, marketingUncoveredHtml, profileMatch[0], 'canonical organization JSON-LD (marketing-uncovered)');
  }
  if (!marketingUncoveredHtml.includes('rel="canonical" href="https://teonox.com/marketing-uncovered"')) {
    fail(`${marketingUncoveredRelativePath}: missing canonical https://teonox.com/marketing-uncovered`);
  }
  if (!marketingUncoveredHtml.includes('href="/marketing-uncovered/css/style.css"')) {
    fail(`${marketingUncoveredRelativePath}: missing absolute stylesheet /marketing-uncovered/css/style.css`);
  }
  if (!marketingUncoveredHtml.includes('src="/marketing-uncovered/js/main.js"')) {
    fail(`${marketingUncoveredRelativePath}: missing absolute script /marketing-uncovered/js/main.js`);
  }
  if (/\b(?:href|src|poster|data-src)="(?:css|js|media)\//.test(marketingUncoveredHtml)) {
    fail(`${marketingUncoveredRelativePath}: contains un-rewritten relative asset path`);
  }
}

// ─── 2c. Registry-backed landing pages ───────────────────────────────
for (const page of REGISTERED_LANDING_PAGES) {
  const sourceRelativePath = `${page.relativeSourceDir}/index.html`;
  const sourceHtml = read(sourceRelativePath);
  if (sourceHtml != null) {
    try {
      landingPageLib.assertCleanLandingPageSource(sourceHtml, page);
    } catch (error) {
      fail(error.message);
    }
  }

  const builtRelativePath = `dist${page.route}/index.html`;
  const builtHtml = read(builtRelativePath);
  if (builtHtml == null) continue;

  expectGtm(builtRelativePath, builtHtml);
  expectMetaPixel(builtRelativePath, builtHtml);
  expectAbsent(builtRelativePath, builtHtml, landingPageLib.HEAD_MARKER, 'unprocessed landing-page head marker');
  expectAbsent(builtRelativePath, builtHtml, landingPageLib.BODY_START_MARKER, 'unprocessed landing-page body marker');

  const escape = landingPageLib.escapeHtml;
  expectExactlyOnce(
    builtRelativePath,
    builtHtml,
    `<title>${escape(page.title)}</title>`,
    'landing page title',
  );
  expectExactlyOnce(
    builtRelativePath,
    builtHtml,
    `<meta name="description" content="${escape(page.description)}" />`,
    'landing page description',
  );
  expectExactlyOnce(
    builtRelativePath,
    builtHtml,
    `<meta name="robots" content="${escape(page.robots)}" />`,
    'landing page robots directive',
  );
  expectExactlyOnce(
    builtRelativePath,
    builtHtml,
    `<link rel="canonical" href="${escape(page.publicUrl)}" />`,
    'landing page canonical',
  );

  if (profileMatch) {
    expectExactlyOnce(builtRelativePath, builtHtml, profileMatch[0], 'canonical organization JSON-LD');
  }

  if (page.slug === 'performance-marketing-workshop') {
    checkPerformanceMarketingWorkshopParity(page, sourceHtml, builtHtml);
  }
  checkIndexableLandingPageSitemapParity(page);
}

// Canonical URL trailing-slash check on dist HTML files
function checkCanonicalNoTrailingSlash() {
  const distDir = path.join(ROOT, 'dist');
  const htmlFiles = [];

  function walkDir(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walkDir(fullPath);
      } else if (entry.name.endsWith('.html')) {
        htmlFiles.push(fullPath);
      }
    }
  }
  walkDir(distDir);

  const canonicalUrlPattern = /<link\s+rel="canonical"\s+href="([^"]*)"/gi;
  for (const filePath of htmlFiles) {
    const html = fs.readFileSync(filePath, 'utf8');
    let urlMatch;
    while ((urlMatch = canonicalUrlPattern.exec(html)) !== null) {
      const url = urlMatch[1];
      if (url !== '/' && url.endsWith('/')) {
        fail(`${filePath}: canonical URL ${url} ends with trailing slash (except root /)`);
      }
    }
  }
}

checkCanonicalNoTrailingSlash();

// ─── 2c. FAQPage single-node guardrails ─────────────────────────────
const homeSource = read('src/App.tsx');
const homepageFaqSource = read('src/components/HomepageFAQ.tsx');
const careersSource = read('src/components/CareerOutcomesPage.tsx');
const faqSchemaSource = read('src/components/schema/FAQSchema.tsx');
const faqBuilderSource = read('src/utils/faqSchema.ts');
const homeFaqDataSource = read('src/data/faqData.ts');
const careerFaqDataSource = read('src/data/careerFaqs.ts');

expectSourceMatchCount('src/utils/faqSchema.ts', faqBuilderSource, /'@type':\s*'FAQPage'/g, 1, 'FAQPage builder');

if (homeSource != null) {
  expectSourceMatchCount('src/App.tsx', homeSource, /buildFaqPageNode\(FAQ_DATA/g, 1, 'home FAQPage builder call');
  expectSourceMatchCount('src/App.tsx', homeSource, /'@type':\s*'FAQPage'/g, 0, 'duplicate home FAQPage node');
  if (homeSource.includes('FAQSchema')) {
    fail('src/App.tsx must not render FAQSchema; the home FAQPage belongs in the home @graph');
  }
  for (const [label, needle] of [
    ['home FAQ @id', "id: 'https://teonox.com/#faq'"],
    ['home FAQ organization reference', "aboutId: 'https://teonox.com/#organization'"],
    ['home FAQ webpage reference', "isPartOfId: 'https://teonox.com/#webpage'"],
  ]) {
    if (!homeSource.includes(needle)) fail(`src/App.tsx: missing ${label}`);
  }
}

if (homepageFaqSource != null) {
  expectSourceMatchCount('src/components/HomepageFAQ.tsx', homepageFaqSource, /FAQPage|FAQSchema/g, 0, 'duplicate home FAQPage emitter');
}

if (careersSource != null) {
  expectSourceMatchCount('src/components/CareerOutcomesPage.tsx', careersSource, /<FAQSchema\b/g, 1, 'careers FAQPage emitter');
  expectSourceMatchCount('src/components/CareerOutcomesPage.tsx', careersSource, /'@type':\s*'FAQPage'/g, 0, 'duplicate careers FAQPage node');
  for (const [label, needle] of [
    ['careers FAQ @id', 'id="https://teonox.com/careers#faq"'],
    ['careers FAQ organization reference', 'aboutId="https://teonox.com/#organization"'],
    ['careers FAQ webpage reference', 'isPartOfId="https://teonox.com/careers#webpage"'],
    ['careers WebPage @id', "'@id': 'https://teonox.com/careers#webpage'"],
  ]) {
    if (!careersSource.includes(needle)) fail(`src/components/CareerOutcomesPage.tsx: missing ${label}`);
  }
}

const whyTeonoxSource = read('src/components/WhyTeonoxPage.tsx');
const whyTeonoxFaqDataSource = read('src/data/whyTeonoxFaqs.ts');

if (whyTeonoxSource != null) {
  expectSourceMatchCount('src/components/WhyTeonoxPage.tsx', whyTeonoxSource, /<FAQSchema\b/g, 1, 'why-teonox FAQPage emitter');
  expectSourceMatchCount('src/components/WhyTeonoxPage.tsx', whyTeonoxSource, /'@type':\s*'FAQPage'/g, 0, 'duplicate why-teonox FAQPage node');
  expectSourceMatchCount('src/components/WhyTeonoxPage.tsx', whyTeonoxSource, /'@id':\s*'https:\/\/teonox\.com\/#organization'/g, 0, 'duplicate why-teonox organization definition');
  expectSourceMatchCount('src/components/WhyTeonoxPage.tsx', whyTeonoxSource, /'@id':\s*'https:\/\/teonox\.com\/why-teonox#webpage'/g, 1, 'why-teonox WebPage @id');
  expectSourceMatchCount('src/components/WhyTeonoxPage.tsx', whyTeonoxSource, /WHY_TEONOX_FAQS\.map/g, 2, 'why-teonox shared FAQ data usage');
  for (const [label, needle] of [
    ['why-teonox FAQ @id', 'id="https://teonox.com/why-teonox#faq"'],
    ['why-teonox FAQ organization reference', 'aboutId="https://teonox.com/#organization"'],
    ['why-teonox FAQ webpage reference', 'isPartOfId="https://teonox.com/why-teonox#webpage"'],
    ['why-teonox WebPage @id', "'@id': 'https://teonox.com/why-teonox#webpage'"],
  ]) {
    if (!whyTeonoxSource.includes(needle)) fail(`src/components/WhyTeonoxPage.tsx: missing ${label}`);
  }
}

if (whyTeonoxFaqDataSource != null) {
  expectSourceMatchCount('src/data/whyTeonoxFaqs.ts', whyTeonoxFaqDataSource, /^\s*q:\s*['"]/gm, 7, 'why-teonox FAQ count');
}

// audit for guardrails check
let audit = null;
const auditSource = read('src/data/schemaAudit.json');
if (auditSource != null) {
  try {
    audit = JSON.parse(auditSource);
  } catch (error) {
    fail(`src/data/schemaAudit.json is invalid JSON: ${error.message}`);
  }
}

// auditEntries for guardrails check
const auditEntries = audit && audit.blogPosts && typeof audit.blogPosts === 'object'
  ? Object.entries(audit.blogPosts)
  : [];

// ─── 3. Dynamic Rank Math meta + blog prerender coverage ─────────────
checkSourcePatterns('server.ts', [
  ['program REST fields including rank_math_seo', /_fields=id,slug,title,acf,rank_math_seo/],
  ['Rank Math title resolution', /normalizeProgramSeoTitle\(post\.rank_math_seo\?\.title/],
  ['Rank Math description resolution', /normalizeProgramSeoDescription\(post\.rank_math_seo\?\.description/],
  ['route slug mapped to CMS slug', /resolveCmsProgramSlug\(routeSlug\)/],
  [
    'dynamic programme meta resolved before static fallback',
    /segments\[0\]\s*===\s*'programmes'[\s\S]*?fetchProgramMeta\(segments\[1\]\)[\s\S]*?META_MAP\[clean\]/,
  ],
  ['canonical preserved on the site route', /canonical:\s*`\/programmes\/\$\{routeSlug\}`/],
]);

checkSourcePatterns('scripts/prerender.cjs', [
  ['live CMS blog slug fetch', /const cmsPosts\s*=\s*await fetchBlogSlugs\(\)/],
  ['audit slugs loaded from the report', /const auditSlugs\s*=\s*Object\.keys\(auditSchemas\.blogPosts\)/],
  ['audit and CMS slugs merged', /new Set\(\[\.\.\.auditSlugs,\s*\.\.\.postsBySlug\.keys\(\)\]\)/],
  [
    'every merged slug is written',
    /for \(const slug of allSlugs\)[\s\S]*?writePage\(distDir,\s*'\/blog\/'\s*\+\s*slug\s*,\s*pageHtml\)/,
  ],
  [
    'audit BlogPosting schema injected at prerender time',
    /injectSchemaBlock\(pageHtml,\s*`blog:\$\{slug\}`,\s*auditPost,\s*'prerender'\)/,
  ],
]);

const sitemap = read('dist/sitemap.xml');
if (sitemap != null) {
  const sitemapSlugs = new Set();
  const sitemapPattern = /<loc>https:\/\/teonox\.com\/blog\/([^<]+)<\/loc>/g;
  let match;
  while ((match = sitemapPattern.exec(sitemap)) !== null) {
    try {
      sitemapSlugs.add(decodeURIComponent(match[1]));
    } catch {
      sitemapSlugs.add(match[1]);
    }
  }

  if (sitemapSlugs.size === 0) {
    fail('dist/sitemap.xml contains no /blog/<slug> URLs; live CMS blog slugs cannot be verified');
  }

  for (const slug of sitemapSlugs) {
    if (!blogPages.some((page) => page.slug === slug)) {
      fail(`Live CMS blog slug from sitemap has no prerendered page: ${slug} (dist/blog/${slug}/index.html)`);
    }
  }
}

// ─── 4. Legacy 301 redirects ─────────────────────────────────────────
const legacyRedirectRules = [
  'RewriteRule ^programmes/build-digital-marketing-skills-with-ai/?$ /programmes [R=301,L]',
  'RewriteRule ^programmesspecialization-in-performance-marketing/?$ /programmes [R=301,L]',
];

for (const relativePath of ['public/.htaccess', 'dist/.htaccess']) {
  const contents = read(relativePath);
  if (contents == null) continue;

  const lines = contents.split(/\r?\n/).map((line) => line.trim());
  for (const rule of legacyRedirectRules) {
    const matches = lines.filter((line) => line === rule).length;
    if (matches !== 1) {
      fail(`${relativePath}: expected exactly one exact rule ${JSON.stringify(rule)}; found ${matches}`);
    }
  }

  const firstLegacyRuleIndex = lines.indexOf(legacyRedirectRules[0]);
  const trailingSlashRuleIndex = lines.findIndex((line) =>
    line === 'RewriteCond %{REQUEST_URI} ^/(.+)/$');
  if (firstLegacyRuleIndex !== -1 && trailingSlashRuleIndex !== -1 && firstLegacyRuleIndex > trailingSlashRuleIndex) {
    fail(`${relativePath}: legacy 301 rules must appear before trailing-slash removal`);
  }
}

if (failures.length > 0) {
  console.error(`\nSEO/analytics guardrail verification FAILED (${failures.length} issue${failures.length === 1 ? '' : 's'}):`);
  for (const failure of failures) {
    console.error(`  - ${failure}`);
  }
  process.exit(1);
}

console.log(
  `SEO/analytics guardrails OK: ${blogPages.length} prerendered blog page(s), ` +
  `${REGISTERED_LANDING_PAGES.length} registered landing page(s), ` +
  `${auditEntries.length} audit schema(s), GTM ${GTM_ID}, Meta Pixel ${META_PIXEL_ID}.`,
);