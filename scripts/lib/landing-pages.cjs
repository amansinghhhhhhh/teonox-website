'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const BASE_URL = 'https://teonox.com';
const SITE_NAME = 'TEONOX';
const DEFAULT_OG_IMAGE = `${BASE_URL}/og-default.webp`;
const GTM_ID = 'GTM-NXCPRP3J';
const META_PIXEL_ID = '2960469077709298';

const HEAD_MARKER = '<!-- landing-page:head -->';
const BODY_START_MARKER = '<!-- landing-page:body-start -->';
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ROUTE_PATTERN = /^\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CHANGEFREQS = new Set(['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never']);
const RESERVED_ROUTES = new Set([
  '/',
  '/api',
  '/assets',
  '/blog',
  '/programmes',
  '/landing-pages',
  '/__health',
  '/sitemap.xml',
  '/sitemap.html',
]);
const RESERVED_SEGMENTS = new Set(['api', 'assets', 'blog', 'programmes', 'landing-pages']);

const ORGANIZATION_PATTERN =
  /<script\b(?=[^>]*\btype=["']application\/ld\+json["'])(?=[^>]*\bdata-schema-id=["']organization["'])[^>]*>((?:(?!<\/script>)[\s\S])*?)<\/script>/;

function findProjectRoot(startDir) {
  let current = path.resolve(startDir);
  for (let depth = 0; depth < 8; depth += 1) {
    const hasPackage = fs.existsSync(path.join(current, 'package.json'));
    const hasRegistry = fs.existsSync(path.join(current, 'landing-pages', 'registry.json'));
    if (hasPackage && hasRegistry) return current;
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return process.cwd();
}

const ROOT = findProjectRoot(__dirname);
const REGISTRY_FILE = path.join(ROOT, 'landing-pages', 'registry.json');
const LANDING_PAGES_DIR = path.join(ROOT, 'landing-pages');
const SHARED_DIR = path.join(LANDING_PAGES_DIR, '_shared');
const DIST_DIR = path.join(ROOT, 'dist');
const ROUTES_FILE = path.join(ROOT, 'src', 'routes.json');

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toPosix(value) {
  return value.split(path.sep).join('/');
}

function readRegistryDocument() {
  if (!fs.existsSync(REGISTRY_FILE)) {
    throw new Error(`Landing page registry not found: ${toPosix(path.relative(ROOT, REGISTRY_FILE))}`);
  }

  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(REGISTRY_FILE, 'utf8'));
  } catch (error) {
    throw new Error(`Landing page registry is invalid JSON: ${error.message}`);
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Landing page registry must be a JSON object with a "pages" property');
  }
  if (!parsed.pages || typeof parsed.pages !== 'object' || Array.isArray(parsed.pages)) {
    throw new Error('Landing page registry must contain a "pages" object');
  }
  return parsed;
}

function readSpaRoutes() {
  if (!fs.existsSync(ROUTES_FILE)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(ROUTES_FILE, 'utf8'));
    return Array.isArray(parsed)
      ? parsed.map((route) => route && route.path).filter((route) => typeof route === 'string')
      : [];
  } catch {
    return [];
  }
}

function normalizeNonEmptyString(value, label, slug) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Landing page "${slug}" requires a non-empty ${label}`);
  }
  return value.trim();
}

function normalizeLandingPage(slug, raw, options = {}) {
  if (typeof slug !== 'string' || !SLUG_PATTERN.test(slug)) {
    throw new Error(
      `Invalid landing page key "${slug}". Use lowercase letters, numbers, and single hyphens only.`,
    );
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`Landing page "${slug}" must be an object`);
  }

  const status = raw.status === undefined ? 'draft' : raw.status;
  if (status !== 'draft' && status !== 'published') {
    throw new Error(`Landing page "${slug}" has invalid status "${status}" (expected draft or published)`);
  }

  const route = raw.route === undefined ? `/${slug}` : raw.route;
  if (typeof route !== 'string' || !ROUTE_PATTERN.test(route)) {
    throw new Error(
      `Landing page "${slug}" has invalid route "${route}". Use a single path segment such as "/${slug}" with no trailing slash.`,
    );
  }

  if (RESERVED_ROUTES.has(route)) {
    throw new Error(`Landing page "${slug}" uses reserved route "${route}"`);
  }
  const routeSegment = route.slice(1);
  if (RESERVED_SEGMENTS.has(routeSegment)) {
    throw new Error(`Landing page "${slug}" uses reserved route segment "${routeSegment}"`);
  }

  let indexable = false;
  if (raw.indexable !== undefined) {
    if (typeof raw.indexable !== 'boolean') {
      throw new Error(`Landing page "${slug}" has non-boolean "indexable"`);
    }
    indexable = raw.indexable;
  }

  const sourceDir = path.join(LANDING_PAGES_DIR, slug);
  const indexFile = path.join(sourceDir, 'index.html');
  const relativeSourceDir = toPosix(path.relative(ROOT, sourceDir));

  const page = {
    slug,
    status,
    indexable,
    route,
    sourceDir,
    indexFile,
    relativeSourceDir,
    publicUrl: BASE_URL + route,
    robots: indexable ? 'index, follow' : 'noindex, follow',
    title: typeof raw.title === 'string' ? raw.title.trim() : '',
    description: typeof raw.description === 'string' ? raw.description.trim() : '',
    priority: raw.priority === undefined ? '0.5' : String(raw.priority),
    changefreq: raw.changefreq === undefined ? 'monthly' : raw.changefreq,
    ogImage: raw.ogImage,
    raw,
  };

  if (status === 'published') {
    page.title = normalizeNonEmptyString(raw.title, 'title', slug);
    page.description = normalizeNonEmptyString(raw.description, 'description', slug);

    if (!/^(?:0(?:\.\d+)?|1(?:\.0+)?)$/.test(page.priority)) {
      throw new Error(`Landing page "${slug}" has invalid priority "${page.priority}"`);
    }
    if (!CHANGEFREQS.has(page.changefreq)) {
      throw new Error(`Landing page "${slug}" has invalid changefreq "${page.changefreq}"`);
    }

    if (page.ogImage === undefined) {
      page.ogImage = DEFAULT_OG_IMAGE;
    } else if (typeof page.ogImage === 'string' && page.ogImage.startsWith('/')) {
      page.ogImage = BASE_URL + page.ogImage;
    } else if (typeof page.ogImage !== 'string' || !/^https:\/\//.test(page.ogImage)) {
      throw new Error(
        `Landing page "${slug}" ogImage must be a site-root-relative path or an https URL`,
      );
    }

    if (options.requireSource !== false && !fs.existsSync(indexFile)) {
      throw new Error(
        `Published landing page "${slug}" is missing ${toPosix(path.relative(ROOT, indexFile))}`,
      );
    }
  }

  return page;
}

function getLandingPages(options = {}) {
  const registry = readRegistryDocument();
  const pages = Object.entries(registry.pages).map(([slug, raw]) =>
    normalizeLandingPage(slug, raw, options),
  );

  const routes = new Map();
  for (const page of pages) {
    if (routes.has(page.route)) {
      throw new Error(
        `Landing pages "${routes.get(page.route).slug}" and "${page.slug}" both use route "${page.route}"`,
      );
    }
    routes.set(page.route, page);
  }

  const publishedRoutes = new Set(pages.filter((page) => page.status === 'published').map((page) => page.route));
  for (const spaRoute of readSpaRoutes()) {
    const normalized = spaRoute.length > 1 ? spaRoute.replace(/\/+$/, '') : spaRoute;
    if (publishedRoutes.has(normalized)) {
      throw new Error(`Landing page route "${normalized}" collides with a route in src/routes.json`);
    }
  }

  return pages.sort((a, b) => a.route.localeCompare(b.route));
}

function getPublishedLandingPages(options = {}) {
  return getLandingPages(options).filter((page) => page.status === 'published');
}

function getSitemapLandingPages(options = {}) {
  return getPublishedLandingPages(options).filter((page) => page.indexable);
}

function getLandingPageBySlug(slug, options = {}) {
  const page = getLandingPages(options).find((item) => item.slug === slug);
  if (!page) {
    throw new Error(`Landing page "${slug}" is not present in landing-pages/registry.json`);
  }
  if (options.publishedOnly && page.status !== 'published') {
    throw new Error(`Landing page "${slug}" is not published`);
  }
  return page;
}

function findLandingPageByRoute(route, options = {}) {
  const clean = route.length > 1 ? route.replace(/\/+$/, '') : route;
  const pages = options.publishedOnly === false ? getLandingPages(options) : getPublishedLandingPages(options);
  return pages.find((page) => page.route === clean) || null;
}

function readCanonicalOrganizationScript() {
  const indexPath = path.join(ROOT, 'index.html');
  const source = fs.readFileSync(indexPath, 'utf8');
  const match = source.match(ORGANIZATION_PATTERN);
  if (!match) {
    throw new Error('Canonical organization JSON-LD block not found in index.html');
  }
  const json = match[0]
    .replace(/^<script\b[^>]*>/, '')
    .replace(/<\/script>$/, '');
  JSON.parse(json);
  return match[0];
}

function countOccurrences(text, needle) {
  let count = 0;
  let from = 0;
  while ((needle && (from = text.indexOf(needle, from)) !== -1)) {
    count += 1;
    from += needle.length;
  }
  return count;
}

function assertCleanLandingPageSource(html, page) {
  const label = `landing-pages/${page.slug}/index.html`;
  const errors = [];

  if (countOccurrences(html, HEAD_MARKER) !== 1) {
    errors.push(`expected exactly one ${HEAD_MARKER} marker`);
  }
  if (countOccurrences(html, BODY_START_MARKER) !== 1) {
    errors.push(`expected exactly one ${BODY_START_MARKER} marker`);
  }

  const forbidden = [
    ['<title> tag', /<title\b/i],
    ['meta description tag', /<meta\b[^>]*\bname\s*=\s*["']description["']/i],
    ['canonical link', /<link\b[^>]*\brel\s*=\s*["']canonical["']/i],
    ['organization schema block', /data-schema-id\s*=\s*["']organization["']/i],
    ['GTM container ID', new RegExp(GTM_ID)],
    ['GTM loader', /googletagmanager\.com\/gtm\.js/i],
    ['GTM noscript', /googletagmanager\.com\/ns\.html/i],
    ['Meta Pixel ID', new RegExp(META_PIXEL_ID)],
    ['Meta Pixel loader', /connect\.facebook\.net\/en_US\/fbevents\.js/i],
    ['Meta Pixel init', /fbq\s*\(\s*['"]init['"]/i],
    ['Meta Pixel noscript', /facebook\.com\/tr\?id=/i],
    ['GA4 loader', /googletagmanager\.com\/gtag\/js/i],
  ];

  for (const [labelText, pattern] of forbidden) {
    if (pattern.test(html)) {
      errors.push(`contains a designer-supplied ${labelText}; it is generated by the landing-page builder`);
    }
  }

  if (errors.length) {
    throw new Error(`Invalid landing page source ${label}: ${errors.join('; ')}`);
  }
}

function buildMetaTags(page) {
  const title = escapeHtml(page.title);
  const description = escapeHtml(page.description);
  const canonical = escapeHtml(page.publicUrl);
  const image = escapeHtml(page.ogImage);
  const robots = escapeHtml(page.robots);

  return [
    `    <title>${title}</title>`,
    `    <meta name="description" content="${description}" />`,
    `    <meta name="robots" content="${robots}" />`,
    `    <link rel="canonical" href="${canonical}" />`,
    '    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />',
    `    <meta property="og:title" content="${title}" />`,
    `    <meta property="og:description" content="${description}" />`,
    `    <meta property="og:image" content="${image}" />`,
    `    <meta property="og:url" content="${canonical}" />`,
    '    <meta property="og:type" content="website" />',
    `    <meta property="og:site_name" content="${SITE_NAME}" />`,
    '    <meta name="twitter:card" content="summary_large_image" />',
    `    <meta name="twitter:title" content="${title}" />`,
    `    <meta name="twitter:description" content="${description}" />`,
    `    <meta name="twitter:image" content="${image}" />`,
    `    <meta name="twitter:url" content="${canonical}" />`,
  ].join('\n');
}

function buildTrackingHead() {
  return `    <!-- Google Tag Manager -->
    <script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
    new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
    j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
    'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
    })(window,document,'script','dataLayer','${GTM_ID}');</script>
    <!-- End Google Tag Manager -->
    <!-- Meta Pixel Code -->
    <script>
    !function(f,b,e,v,n,t,s)
    {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};
    if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
    n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];
    s.parentNode.insertBefore(t,s)}(window, document,'script',
    'https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', '${META_PIXEL_ID}');
    fbq('track', 'PageView');
    </script>
    <!-- End Meta Pixel Code -->`;
}

function buildTrackingBodyStart() {
  return `    <!-- Google Tag Manager (noscript) -->
    <noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${GTM_ID}"
    height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
    <!-- End Google Tag Manager (noscript) -->
    <!-- Meta Pixel Code -->
    <noscript><img height="1" width="1" style="display:none"
    src="https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1"
    /></noscript>
    <!-- End Meta Pixel Code -->`;
}

function injectLandingPageHtml(html, page) {
  assertCleanLandingPageSource(html, page);
  const organizationScript = readCanonicalOrganizationScript();

  const headInjection = [
    buildMetaTags(page),
    `    ${organizationScript}`,
    buildTrackingHead(),
  ].join('\n');

  return html
    .replace(HEAD_MARKER, headInjection)
    .replace(BODY_START_MARKER, buildTrackingBodyStart());
}

function listFilesRecursive(directory) {
  if (!fs.existsSync(directory)) return [];
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...listFilesRecursive(fullPath));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files.sort((a, b) => a.localeCompare(b));
}

function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, stableValue(value[key])]),
    );
  }
  return value;
}

const TEXT_HASH_EXTENSIONS = new Set([
  '.css',
  '.html',
  '.js',
  '.json',
  '.md',
  '.mjs',
  '.svg',
  '.txt',
  '.xml',
]);

function hashFileContent(file) {
  const extension = path.extname(file).toLowerCase();
  if (!TEXT_HASH_EXTENSIONS.has(extension)) return fs.readFileSync(file);
  const normalized = fs
    .readFileSync(file, 'utf8')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n');
  return Buffer.from(normalized, 'utf8');
}

function hashLandingPageSources(page) {
  const hash = crypto.createHash('sha256');
  hash.update('registry\n');
  hash.update(JSON.stringify(stableValue(page.raw)));
  hash.update('\n');

  for (const [label, directory] of [
    ['page', page.sourceDir],
    ['shared', SHARED_DIR],
  ]) {
    for (const file of listFilesRecursive(directory)) {
      const relative = toPosix(path.relative(ROOT, file));
      hash.update(`${label}:${relative}\n`);
      hash.update(hashFileContent(file));
      hash.update('\n');
    }
  }

  return hash.digest('hex');
}

module.exports = {
  BASE_URL,
  SITE_NAME,
  DEFAULT_OG_IMAGE,
  GTM_ID,
  META_PIXEL_ID,
  HEAD_MARKER,
  BODY_START_MARKER,
  ROOT,
  REGISTRY_FILE,
  LANDING_PAGES_DIR,
  SHARED_DIR,
  DIST_DIR,
  escapeHtml,
  readRegistryDocument,
  getLandingPages,
  getPublishedLandingPages,
  getSitemapLandingPages,
  getLandingPageBySlug,
  findLandingPageByRoute,
  readCanonicalOrganizationScript,
  assertCleanLandingPageSource,
  injectLandingPageHtml,
  hashLandingPageSources,
};
