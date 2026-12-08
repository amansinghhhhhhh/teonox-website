#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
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

const auditSource = read('src/data/schemaAudit.json');
let audit = null;
if (auditSource != null) {
  try {
    audit = JSON.parse(auditSource);
  } catch (error) {
    fail(`src/data/schemaAudit.json is invalid JSON: ${error.message}`);
  }
}

if (audit && audit.homepage) {
  if (audit.homepage.organization) {
    fail('src/data/schemaAudit.json: homepage.organization must be replaced by homepage.organizationRef');
  }
  if (!audit.homepage.organizationRef || audit.homepage.organizationRef['@id'] !== 'https://teonox.com/#organization') {
    fail('src/data/schemaAudit.json: homepage.organizationRef must reference https://teonox.com/#organization');
  }
}

for (const sourcePath of ['src/App.tsx', 'src/components/ContactPage.tsx']) {
  const source = read(sourcePath);
  if (source == null) continue;
  if (/auditSchemas\.homepage\.organization(?!Ref)/.test(source)) {
    fail(`${sourcePath}: must reference homepage.organizationRef, not re-emit homepage.organization`);
  }
  if (!/auditSchemas\.homepage\.organizationRef/.test(source)) {
    fail(`${sourcePath}: missing auditSchemas.homepage.organizationRef reference`);
  }
}

// ─── 2c. FAQPage single-node guardrails ─────────────────────────────
// Home and careers FAQs are client-rendered, so these are source-level
// checks: exactly one builder call per route, no second FAQPage emitter,
// and every route references the canonical organization entity by @id.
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

if (faqSchemaSource != null) {
  for (const [label, needle] of [
    ['FAQPage builder usage', 'buildFaqPageNode'],
    ['FAQ @id prop', 'id?: string'],
    ['FAQ organization reference prop', 'aboutId?: string'],
    ['FAQ webpage reference prop', 'isPartOfId?: string'],
  ]) {
    if (!faqSchemaSource.includes(needle)) fail(`src/components/schema/FAQSchema.tsx: missing ${label}`);
  }
}

expectSourceMatchCount('src/data/faqData.ts', homeFaqDataSource, /^\s*q:\s*['"]/gm, 20, 'home FAQ count');
expectSourceMatchCount('src/data/careerFaqs.ts', careerFaqDataSource, /^\s*q:\s*['"]/gm, 6, 'careers FAQ count');

const auditEntries = audit && audit.blogPosts && typeof audit.blogPosts === 'object'
  ? Object.entries(audit.blogPosts)
  : [];
if (auditEntries.length !== 7) {
  fail(`src/data/schemaAudit.json must define exactly 7 blogPosts; found ${auditEntries.length}`);
}

for (const [slug, expectedSchema] of auditEntries) {
  const relativePath = `dist/blog/${slug}/index.html`;
  const page = blogPages.find((entry) => entry.slug === slug);
  if (!page) {
    fail(`Audit blog page was not generated: ${relativePath}`);
    continue;
  }

  const blocks = extractJsonLdBlocks(page.html);
  const injectedBlocks = blocks.filter((block) =>
    block.attrs.includes(`data-schema-id="blog:${slug}"`));
  if (injectedBlocks.length !== 1) {
    fail(`${relativePath}: expected exactly one JSON-LD block with data-schema-id="blog:${slug}"; found ${injectedBlocks.length}`);
    continue;
  }

  let actualSchema;
  try {
    actualSchema = JSON.parse(injectedBlocks[0].json);
  } catch (error) {
    fail(`${relativePath}: BlogPosting JSON-LD is invalid JSON: ${error.message}`);
    continue;
  }

  if (actualSchema['@type'] !== 'BlogPosting') {
    fail(`${relativePath}: injected schema @type is ${JSON.stringify(actualSchema['@type'])}; expected "BlogPosting"`);
  }

  try {
    assert.deepStrictEqual(actualSchema, expectedSchema);
  } catch {
    fail(`${relativePath}: BlogPosting JSON-LD does not match src/data/schemaAudit.json for slug "${slug}"`);
  }

  const blogPostingBlocks = blocks.filter((block) => {
    try {
      return JSON.parse(block.json)['@type'] === 'BlogPosting';
    } catch {
      return false;
    }
  });
  if (blogPostingBlocks.length !== 1) {
    fail(`${relativePath}: expected exactly one BlogPosting JSON-LD block; found ${blogPostingBlocks.length}`);
  }
}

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
    /for \(const slug of allSlugs\)[\s\S]*?writePage\(distDir,\s*'\/blog\/'\s*\+\s*slug,\s*pageHtml\)/,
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
  `${auditEntries.length} audit schema(s), GTM ${GTM_ID}, Meta Pixel ${META_PIXEL_ID}.`,
);
