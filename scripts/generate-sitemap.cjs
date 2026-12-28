const fs = require('fs');
const path = require('path');
const { PAGE_LASTMOD_FILE, getRouteHash } = require('./update-page-lastmod.cjs');
const { getSitemapLandingPages, hashLandingPageSources } = require('./lib/landing-pages.cjs');
const BASE_URL = 'https://teonox.com';
const CMS_BASE = 'https://cms.teonox.com/wp-json/wp/v2';

const routesData = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'routes.json'), 'utf8'));
const STATIC_PAGES = routesData
  .filter((r) => r.sitemap !== false)
  .map((r) => ({ path: r.path, priority: r.priority, changefreq: r.changefreq }));
const auditSchemas = require('../src/data/schemaAudit.json');

const toIsoZ = (value) => {
  if (!value) return null;
  const s = String(value);
  return s.endsWith('Z') ? s : s.replace(' ', 'T') + 'Z';
};

const EXISTING_SITEMAP_FILE = path.resolve(__dirname, '..', 'public', 'sitemap.xml');
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchAllJsonArrays(buildUrl, sourceLabel) {
  const all = [];
  let totalPages = null;

  for (let page = 1; page <= 50; page += 1) {
    let body = null;
    let headers = null;

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const res = await fetch(buildUrl(page));
        if (!res.ok) throw new Error('HTTP ' + res.status);
        headers = res.headers;
        const parsed = await res.json();
        if (!Array.isArray(parsed)) throw new Error('non-array body');
        body = parsed;
        break;
      } catch {
        if (attempt < 3) await delay(attempt === 1 ? 2000 : 4000);
      }
    }

    if (body === null) return null;
    all.push(...body);

    if (totalPages === null && headers && typeof headers.get === 'function') {
      const headerPages = Number.parseInt(headers.get('X-WP-TotalPages'), 10);
      if (Number.isFinite(headerPages) && headerPages > 0) totalPages = headerPages;
    }

    if (totalPages !== null) {
      if (page >= totalPages) return all;
      if (page >= 50) {
        console.warn(`[Sitemap] WARNING: CMS pagination ceiling 50 reached for ${sourceLabel} (${totalPages} pages reported); using committed sitemap fallback.`);
        return null;
      }
    } else {
      if (body.length < 100) return all;
      if (page >= 20) {
        console.warn(`[Sitemap] WARNING: CMS pagination ceiling 20 reached for ${sourceLabel} without X-WP-TotalPages; using committed sitemap fallback.`);
        return null;
      }
    }
  }

  return all;
}

function readExistingSitemapEntries() {
  try {
    const raw = fs.readFileSync(EXISTING_SITEMAP_FILE, 'utf8');
    const entries = [];
    for (const block of raw.match(/<url>[\s\S]*?<\/url>/g) || []) {
      const locMatch = block.match(/<loc>([^<]*)<\/loc>/);
      if (!locMatch) continue;
      const lastmodMatch = block.match(/<lastmod>([^<]*)<\/lastmod>/);
      entries.push({ loc: locMatch[1], lastmod: lastmodMatch ? lastmodMatch[1] : null });
    }
    return entries;
  } catch {
    return [];
  }
}

let snapshot = {};
if (fs.existsSync(PAGE_LASTMOD_FILE)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(PAGE_LASTMOD_FILE, 'utf8'));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) snapshot = parsed;
  } catch {
    snapshot = {};
  }
}

async function fetchLiveBlogSlugs() {
  const posts = await fetchAllJsonArrays((page) => CMS_BASE + '/posts?_fields=slug,modified_gmt&per_page=100&page=' + page + '&_cb=' + Date.now(), 'blog');
  if (posts === null) return null;
  const bySlug = new Map();
  for (const p of posts) {
    const slug = String(p.slug || '');
    if (slug && !bySlug.has(slug)) {
      bySlug.set(slug, { slug, lastmod: toIsoZ(p.modified_gmt) });
    }
  }
  return [...bySlug.values()];
}

async function fetchLiveProgramSlugs() {
  const programs = await fetchAllJsonArrays((page) => CMS_BASE + '/program?_fields=slug,modified_gmt&per_page=100&page=' + page + '&_cb=' + Date.now(), 'programs');
  if (programs === null) return null;
  const bySlug = new Map();
  for (const p of programs) {
    const slug = String(p.slug || '');
    if (slug && !bySlug.has(slug)) {
      bySlug.set(slug, { slug, lastmod: toIsoZ(p.modified_gmt) });
    }
  }
  return [...bySlug.values()];
}

function buildSitemapUrl(loc, lastmod, changefreq, priority) {
  const lastmodXml = lastmod ? '\n    <lastmod>' + lastmod + '</lastmod>' : '';
  return '  <url>\n    <loc>' + loc + '</loc>' + lastmodXml + '\n    <changefreq>' + changefreq + '</changefreq>\n    <priority>' + priority + '</priority>\n  </url>';
}

async function main() {
  const distDir = path.resolve(__dirname, '..', 'dist');
  if (!fs.existsSync(distDir)) fs.mkdirSync(distDir, { recursive: true });

  // Live CMS slugs + the 7 audit slugs that prerender always generates. The
  // merge keeps the sitemap valid during a CMS outage (e.g. Hostinger 503) and
  // mirrors the same audit/live union used by scripts/prerender.cjs.
  const existingEntries = readExistingSitemapEntries();

  const liveBlogs = await fetchLiveBlogSlugs();
  let blogsForMerge;
  if (liveBlogs === null) {
    const prefix = BASE_URL + '/blog/';
    blogsForMerge = existingEntries
      .filter((entry) => entry.loc.startsWith(prefix))
      .map((entry) => ({ slug: entry.loc.slice(prefix.length), lastmod: entry.lastmod }))
      .filter((post) => post.slug);
    if (blogsForMerge.length) {
      console.log(`CMS fetch failed for blog after 3 attempts: reused ${blogsForMerge.length} URLs from existing sitemap.`);
    } else {
      console.log('CMS fetch failed for blog after 3 attempts: no existing URLs to reuse; keeping current behavior.');
    }
  } else {
    blogsForMerge = liveBlogs;
  }
  const blogMap = new Map();
  for (const post of blogsForMerge) {
    if (!blogMap.has(post.slug)) blogMap.set(post.slug, post);
  }
  for (const slug of Object.keys(auditSchemas.blogPosts || {})) {
    if (!blogMap.has(slug)) blogMap.set(slug, { slug, lastmod: null });
  }
  const blogs = [...blogMap.values()];

  const livePrograms = await fetchLiveProgramSlugs();
  let programs;
  if (livePrograms === null) {
    const prefix = BASE_URL + '/programmes/';
    const staticProgramLocs = new Set(
      STATIC_PAGES.filter((p) => p.path.startsWith('/programmes/')).map((p) => BASE_URL + p.path)
    );
    programs = existingEntries
      .filter((entry) => entry.loc.startsWith(prefix) && !staticProgramLocs.has(entry.loc))
      .map((entry) => ({ slug: entry.loc.slice(prefix.length), lastmod: entry.lastmod }))
      .filter((prog) => prog.slug);
    if (programs.length) {
      console.log(`CMS fetch failed for programs after 3 attempts: reused ${programs.length} URLs from existing sitemap.`);
    } else {
      console.log('CMS fetch failed for programs after 3 attempts: no existing URLs to reuse; keeping current behavior.');
    }
  } else {
    programs = livePrograms;
  }
  
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
  
  let fromSnapshot = 0;
  let stale = 0;
  for (const page of STATIC_PAGES) {
    const entry = snapshot[page.path];
    const hash = getRouteHash(page.path);
    let lastmod = null;
    if (entry && typeof entry === 'object' && hash && entry.hash === hash && typeof entry.lastmod === 'string' && entry.lastmod) {
      lastmod = entry.lastmod;
      fromSnapshot += 1;
    } else {
      stale += 1;
      console.log(`stale lastmod snapshot for ${page.path}: run npm run sitemap:dates`);
    }
    xml += buildSitemapUrl(BASE_URL + (page.path === '/' ? '' : page.path), lastmod, page.changefreq, page.priority) + "\n";
  }

  // Registry-backed landing pages (only published + indexable entries).
  for (const landingPage of getSitemapLandingPages()) {
    const entry = snapshot[landingPage.route];
    const hash = hashLandingPageSources(landingPage);
    let lastmod = null;
    if (entry && typeof entry === 'object' && hash && entry.hash === hash && typeof entry.lastmod === 'string' && entry.lastmod) {
      lastmod = entry.lastmod;
      fromSnapshot += 1;
    } else {
      stale += 1;
      console.log(`stale lastmod snapshot for ${landingPage.route}: run npm run sitemap:dates`);
    }
    xml += buildSitemapUrl(BASE_URL + landingPage.route, lastmod, landingPage.changefreq, landingPage.priority) + "\n";
  }
  
  const programMap = new Map();
  for (const prog of programs) {
    if (!programMap.has(prog.slug)) programMap.set(prog.slug, prog);
  }

  const staticProgramPaths = STATIC_PAGES.filter(p => p.path.startsWith('/programmes/')).map(p => p.path);
  for (const prog of programMap.values()) {
    const fullPath = '/programmes/' + prog.slug;
    if (!staticProgramPaths.includes(fullPath)) {
      xml += buildSitemapUrl(BASE_URL + fullPath, prog.lastmod, 'weekly', '0.9') + "\n";
    }
  }
  
  for (const post of blogs) {
    xml += buildSitemapUrl(BASE_URL + '/blog/' + post.slug, post.lastmod, 'weekly', '0.8') + "\n";
  }
  
  xml += '</urlset>';
  
  fs.writeFileSync(path.join(distDir, 'sitemap.xml'), xml, 'utf-8');
  fs.writeFileSync(path.resolve(__dirname, '..', 'public', 'sitemap.xml'), xml, 'utf-8');
  console.log(`static lastmod: ${fromSnapshot} from snapshot, ${stale} stale`);
}

main().catch((err) => {
  console.error('[Sitemap] Generation failed:', err);
  process.exit(1);
});
