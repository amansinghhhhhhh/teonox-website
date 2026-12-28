import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const landingPages = require('./lib/landing-pages.cjs');

function resolveRequestPath(rawUrl) {
  try {
    const parsed = new URL(rawUrl || '/', 'http://localhost');
    return {
      pathname: decodeURIComponent(parsed.pathname),
      search: parsed.search,
    };
  } catch {
    return null;
  }
}

function findPageForTransform(filename, urlPath) {
  const pages = landingPages.getPublishedLandingPages();
  const absoluteFilename = filename ? path.resolve(filename) : null;

  return (
    pages.find((page) => absoluteFilename && absoluteFilename === path.resolve(page.indexFile)) ||
    pages.find((page) => {
      if (!urlPath) return false;
      const cleanUrlPath = urlPath.split('?')[0].replace(/^\/+/, '');
      return path.resolve(landingPages.ROOT, cleanUrlPath) === path.resolve(page.indexFile);
    }) ||
    null
  );
}

function landingPageTransformHandler(html, context) {
  const urlPath = context && typeof context.path === 'string' ? context.path : null;
  const page = findPageForTransform(context && context.filename, urlPath);
  if (!page) return html;
  return landingPages.injectLandingPageHtml(html, page);
}

/**
 * Dev-only plugin:
 * - rewrites clean LP routes to their source index.html
 * - injects the shared metadata/tracking shell through Vite's HTML pipeline
 */
export function landingPagesDevPlugin() {
  return {
    name: 'teonox-landing-pages-dev',
    apply: 'serve',
    enforce: 'pre',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url || (req.method !== 'GET' && req.method !== 'HEAD')) return next();
        const parsed = resolveRequestPath(req.url);
        if (!parsed) return next();

        const pages = landingPages.getPublishedLandingPages();
        const page = pages.find(
          (item) => parsed.pathname === item.route || parsed.pathname === `${item.route}/`,
        );
        if (!page) return next();

        if (parsed.pathname === `${page.route}/`) {
          res.statusCode = 301;
          res.setHeader('Location', `${page.route}${parsed.search}`);
          res.end();
          return;
        }

        req.url = `/${page.relativeSourceDir}/index.html${parsed.search}`;
        next();
      });
    },
    transformIndexHtml: {
      order: 'post',
      handler: landingPageTransformHandler,
    },
  };
}

/**
 * Build-only plugin used by scripts/build-landing-pages.cjs for one page at a time.
 */
export function landingPageBuildPlugin(slug) {
  const page = landingPages.getLandingPageBySlug(slug, { publishedOnly: true });
  return {
    name: `teonox-landing-page-build:${slug}`,
    apply: 'build',
    enforce: 'pre',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        return landingPages.injectLandingPageHtml(html, page);
      },
    },
  };
}

export default landingPagesDevPlugin;
