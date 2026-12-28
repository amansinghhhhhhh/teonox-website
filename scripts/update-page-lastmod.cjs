const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const {
  getSitemapLandingPages,
  hashLandingPageSources,
} = require('./lib/landing-pages.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const PAGE_LASTMOD_FILE = path.join(REPO_ROOT, 'src', 'data', 'pageLastmod.json');

// Source files used for each static route. Arrays are hashed in the listed order.
const DEFINED_ROUTE_SOURCE_FILES = {
  '/': 'src/components/Hero.tsx',
  '/about': 'src/components/AboutUsPage.tsx',
  '/programmes': 'src/components/ProgramsPage.tsx',
  '/blog': 'src/components/BlogPage.tsx',
  '/contact': 'src/components/ContactPage.tsx',
  '/admissions': 'src/components/AdmissionsPage.tsx',
  '/careers': 'src/components/CareerOutcomesPage.tsx',
  '/why-teonox': 'src/components/WhyTeonoxPage.tsx',
  '/privacy-policy': 'src/components/PrivacyPolicyPage.tsx',
  '/terms-and-conditions': 'src/components/TermsAndConditionsPage.tsx',
  '/webinar': 'webinar-source/index.html',
  '/programmes/business-digital-marketing-with-ai-6-months-online': [
    'src/pages/programmes/rawHtml.ts',
    'src/pages/programmes/OnlineProgrammePage.tsx',
    'src/components/BatchScheduleOnline.jsx',
    'src/pages/programmes/online-programme.css',
  ],
  '/marketing-uncovered': [
    'designer/marketing-uncovered/marketing-uncovered.html',
    'designer/marketing-uncovered/css/style.css',
    'designer/marketing-uncovered/js/main.js',
  ],
  '/career-unlocked': [
    'src/pages/CareerUnlocked/rawHtml.ts',
    'src/pages/CareerUnlocked/CareerUnlockedPage.tsx',
    'src/pages/CareerUnlocked/career-unlocked.css',
    'src/pages/CareerUnlocked/careerUnlockedScript.js',
  ],
};

// Keep snapshots only for routes that are actually published in the sitemap.
const ROUTES_FILE = path.join(REPO_ROOT, 'src', 'routes.json');
function readSitemapRoutePaths() {
  try {
    const parsed = JSON.parse(fs.readFileSync(ROUTES_FILE, 'utf8'));
    if (!Array.isArray(parsed)) return null;
    return new Set(
      parsed
        .filter((route) => route && route.path && route.sitemap !== false)
        .map((route) => route.path),
    );
  } catch {
    return null;
  }
}

const SITEMAP_ROUTE_PATHS = readSitemapRoutePaths();
const ROUTE_SOURCE_FILES = SITEMAP_ROUTE_PATHS
  ? Object.fromEntries(
      Object.entries(DEFINED_ROUTE_SOURCE_FILES).filter(([route]) => SITEMAP_ROUTE_PATHS.has(route)),
    )
  : DEFINED_ROUTE_SOURCE_FILES;

const asFileList = (files) => (Array.isArray(files) ? files : [files]);

const SITEMAP_LANDING_PAGES = getSitemapLandingPages({ requireSource: false });
const LANDING_PAGES_BY_ROUTE = new Map(SITEMAP_LANDING_PAGES.map((page) => [page.route, page]));

function getTrackedRoutes() {
  return [...new Set([...Object.keys(ROUTE_SOURCE_FILES), ...LANDING_PAGES_BY_ROUTE.keys()])].sort();
}

function getRouteHash(route) {
  const landingPage = LANDING_PAGES_BY_ROUTE.get(route);
  if (landingPage) return hashLandingPageSources(landingPage);
  return hashRouteSources(ROUTE_SOURCE_FILES[route]);
}

function getRouteFirstSourceFile(route) {
  const landingPage = LANDING_PAGES_BY_ROUTE.get(route);
  if (landingPage) return path.relative(REPO_ROOT, landingPage.indexFile).split(path.sep).join('/');
  return asFileList(ROUTE_SOURCE_FILES[route])[0];
}

const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

function isShallow() {
  try {
    return execFileSync('git', ['rev-parse', '--is-shallow-repository'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim() !== 'false';
  } catch {
    return true;
  }
}

function gitFileLastmod(file) {
  if (!file) return null;
  try {
    return execFileSync('git', ['log', '-1', '--format=%cI', '--', file], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim() || null;
  } catch {
    return null;
  }
}

function hashRouteSources(files) {
  const list = asFileList(files);
  if (!list.length || list.some((file) => !file)) return null;

  const hash = crypto.createHash('sha256');
  for (const relativePath of list) {
    const absolutePath = path.resolve(REPO_ROOT, relativePath);
    if (!fs.existsSync(absolutePath)) return null;
    let content;
    try {
      content = fs.readFileSync(absolutePath, 'utf8');
    } catch {
      return null;
    }
    content = content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    hash.update(relativePath + '\n' + content);
  }
  return hash.digest('hex');
}

function readPreviousSnapshot() {
  if (!fs.existsSync(PAGE_LASTMOD_FILE)) return {};
  try {
    const parsed = JSON.parse(fs.readFileSync(PAGE_LASTMOD_FILE, 'utf8'));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
  } catch {
    return {};
  }
  return {};
}

function snapshotIsFresh(entry, hash) {
  return Boolean(entry && typeof entry === 'object' && hash && entry.hash === hash && typeof entry.lastmod === 'string' && entry.lastmod);
}

function updatePageLastmod() {
  const previous = readPreviousSnapshot();
  const shallow = isShallow();
  const snapshot = {};
  const changed = [];

  const trackedRoutes = getTrackedRoutes();
  for (const route of trackedRoutes) {
    const hash = getRouteHash(route);
    const current = previous[route];

    if (hash === null) {
      if (current !== undefined) changed.push(`${route} (source file missing; lastmod omitted)`);
      continue;
    }

    if (snapshotIsFresh(current, hash)) {
      snapshot[route] = current;
      continue;
    }

    if (typeof current === 'string' && current) {
      snapshot[route] = { lastmod: current, hash };
      changed.push(`${route} (legacy format migrated)`);
      continue;
    }

    const lastmod = current === undefined
      ? (shallow ? nowIso() : (gitFileLastmod(getRouteFirstSourceFile(route)) || nowIso()))
      : nowIso();
    snapshot[route] = { lastmod, hash };
    changed.push(`${route} (${current === undefined ? (shallow ? 'seeded from now' : 'seeded from git') : 'source hash changed'})`);
  }

  const trackedRouteSet = new Set(trackedRoutes);
  for (const route of Object.keys(previous).sort()) {
    if (!trackedRouteSet.has(route)) {
      changed.push(`${route} (removed from map)`);
    }
  }

  const sorted = {};
  for (const route of Object.keys(snapshot).sort()) sorted[route] = snapshot[route];
  fs.mkdirSync(path.dirname(PAGE_LASTMOD_FILE), { recursive: true });
  fs.writeFileSync(PAGE_LASTMOD_FILE, JSON.stringify(sorted, null, 2) + '\n', 'utf8');

  if (changed.length) console.log('changed routes: ' + changed.join(', '));
  else console.log('no routes changed');
}

function checkPageLastmod() {
  const previous = readPreviousSnapshot();
  const stale = [];
  const trackedRoutes = getTrackedRoutes();
  for (const route of trackedRoutes) {
    if (!snapshotIsFresh(previous[route], getRouteHash(route))) stale.push(route);
  }

  if (stale.length) {
    console.error('[sitemap:check] stale or missing lastmod snapshot: ' + stale.join(', '));
    return false;
  }

  console.log(`[sitemap:check] OK: ${trackedRoutes.length} route snapshot(s) fresh`);
  return true;
}

if (require.main === module) {
  try {
    if (process.argv.includes('--check')) {
      if (!checkPageLastmod()) process.exit(1);
    } else {
      updatePageLastmod();
    }
  } catch (err) {
    console.error('[sitemap:dates] ' + err.message);
    process.exit(1);
  }
}

module.exports = {
  ROUTE_SOURCE_FILES,
  PAGE_LASTMOD_FILE,
  hashRouteSources,
  snapshotIsFresh,
  getTrackedRoutes,
  getRouteHash,
};
