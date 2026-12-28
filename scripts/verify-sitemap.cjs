const fs = require('fs');
const path = require('path');
const {
  PAGE_LASTMOD_FILE,
  snapshotIsFresh,
  getTrackedRoutes,
  getRouteHash,
} = require('./update-page-lastmod.cjs');
const { getSitemapLandingPages } = require('./lib/landing-pages.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const SITEMAP_FILE = path.join(REPO_ROOT, 'dist', 'sitemap.xml');
const BASE_URL = 'https://teonox.com';

const routes = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'src', 'routes.json'), 'utf8')).filter((route) => route.sitemap !== false);
const auditSchemas = require('../src/data/schemaAudit.json');
const landingPages = getSitemapLandingPages();

function isRealDate(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function hasAllowedOrigin(loc) {
  try {
    return new URL(loc).origin === BASE_URL;
  } catch {
    return false;
  }
}

function isValidLastmod(value) {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (dateOnly) {
    const [, year, month, day] = dateOnly.map(Number);
    return isRealDate(year, month, day);
  }

  const iso = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!iso) return false;
  const [, year, month, day, hour, minute, second] = iso.map(Number);
  if (!isRealDate(year, month, day)) return false;
  if (hour > 23 || minute > 59 || second > 59) return false;
  return Number.isFinite(Date.parse(value));
}

function readSnapshot() {
  try {
    const parsed = JSON.parse(fs.readFileSync(PAGE_LASTMOD_FILE, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function main() {
  const errors = [];
  const warnings = [];

  let raw;
  try {
    raw = fs.readFileSync(SITEMAP_FILE, 'utf8');
  } catch {
    console.error(`[verify-sitemap] cannot read ${path.relative(REPO_ROOT, SITEMAP_FILE)}`);
    process.exit(1);
  }

  if (!/<urlset(?:\s[^>]*)?>/.test(raw)) errors.push('missing <urlset>');
  if (!/<\/urlset>/.test(raw)) errors.push('missing </urlset>');

  const openUrls = (raw.match(/<url(?:\s[^>]*)?>/g) || []).length;
  const closeUrls = (raw.match(/<\/url>/g) || []).length;
  if (openUrls !== closeUrls) errors.push(`unbalanced <url> blocks: ${openUrls} opening, ${closeUrls} closing`);

  const blocks = raw.match(/<url>[\s\S]*?<\/url>/g) || [];
  const locs = [];
  for (const block of blocks) {
    const locMatch = block.match(/<loc>([^<]*)<\/loc>/);
    if (!locMatch) {
      errors.push('<url> without <loc>');
      continue;
    }
    const loc = locMatch[1];
    locs.push(loc);

    const lastmodMatch = block.match(/<lastmod>([^<]*)<\/lastmod>/);
    if (lastmodMatch) {
      const lastmod = lastmodMatch[1];
      if (!isValidLastmod(lastmod)) {
        errors.push(`invalid <lastmod>: ${lastmod}`);
      } else if (Date.parse(lastmod) > Date.now()) {
        errors.push(`<lastmod> in the future: ${lastmod}`);
      }
    }
  }

  const seen = new Set();
  for (const loc of locs) {
    if (seen.has(loc)) errors.push(`duplicate <loc>: ${loc}`);
    seen.add(loc);
    if (!hasAllowedOrigin(loc)) errors.push(`<loc> origin is not ${BASE_URL}: ${loc}`);
  }

  const staticLocs = [
    ...routes.map((route) => BASE_URL + (route.path === '/' ? '' : route.path)),
    ...landingPages.map((page) => BASE_URL + page.route),
  ];
  for (const loc of staticLocs) {
    if (!seen.has(loc)) errors.push(`missing route from sitemap: ${loc}`);
  }

  const minimumUrls = routes.length + landingPages.length + Object.keys(auditSchemas.blogPosts || {}).length;
  if (locs.length < minimumUrls) errors.push(`too few URLs: ${locs.length}, expected at least ${minimumUrls}`);

  const snapshot = readSnapshot();
  for (const route of getTrackedRoutes()) {
    if (!snapshotIsFresh(snapshot[route], getRouteHash(route))) {
      warnings.push(`stale lastmod snapshot for ${route}: run npm run sitemap:dates`);
    }
  }

  for (const warning of warnings) console.warn(`[verify-sitemap] ${warning}`);
  if (errors.length) {
    for (const error of errors) console.error(`[verify-sitemap] ${error}`);
    process.exit(1);
  }

  console.log(`[verify-sitemap] OK: ${locs.length} URLs, ${routes.length} static routes, ${landingPages.length} landing page(s), ${Object.keys(auditSchemas.blogPosts || {}).length} audit slugs`);
}

main();
