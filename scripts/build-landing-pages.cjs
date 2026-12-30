#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const landingPages = require('./lib/landing-pages.cjs');

function getOutputDirectory(page) {
  return path.join(landingPages.DIST_DIR, ...page.route.split('/').filter(Boolean));
}

async function main() {
  const pages = landingPages.getPublishedLandingPages();

  if (pages.length === 0) {
    console.log('[landing-pages] No published entries in landing-pages/registry.json; nothing to build.');
    return;
  }

  const { build } = await import('vite');
  const pluginModule = await import(
    pathToFileURL(path.join(__dirname, 'landing-pages-vite-plugin.mjs')).href
  );

  for (const page of pages) {
    const outDir = getOutputDirectory(page);

    console.log(`[landing-pages] Building ${page.route} from ${page.relativeSourceDir} ...`);

    await build({
      configFile: false,
      root: page.sourceDir,
      base: `${page.route}/`,
      publicDir: false,
      envDir: landingPages.ROOT,
      appType: 'mpa',
      plugins: [pluginModule.landingPageBuildPlugin(page.slug)],
      build: {
        outDir,
        emptyOutDir: true,
        assetsDir: 'assets',
        assetsInlineLimit: 0,
        target: 'es2022',
        sourcemap: false,
        rollupOptions: {
          input: page.indexFile,
        },
      },
    });

    const outputHtml = path.join(outDir, 'index.html');
    if (!fs.existsSync(outputHtml)) {
      throw new Error(`[landing-pages] Expected ${outputHtml} after building ${page.route}`);
    }
    console.log(`[landing-pages] Built ${page.route} -> ${path.relative(landingPages.ROOT, outputHtml)}`);
  }

  console.log(`[landing-pages] Built ${pages.length} published landing page(s).`);
}

main().catch((error) => {
  console.error('[landing-pages] Build failed:', error);
  process.exit(1);
});
