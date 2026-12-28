# Standalone landing pages

This document covers the Phase 0 framework for designer-supplied landing pages (LPs) under `landing-pages/`.

The existing `/webinar`, `/marketing-uncovered`, and `/career-unlocked` pages still use their legacy implementations. Do not migrate, remove, or rewrite those until a separate migration phase is approved.

## Folder layout

```text
landing-pages/
  registry.json
  _shared/
    runtime/
      tracking.js
    template/
      shell.html
  _template/
    index.html
    styles.css
    main.js
  performance-marketing-workshop/   # example for the upcoming pilot
    index.html
    styles.css
    main.js
    assets/
```

- `registry.json` is the only route registration point for new LPs.
- Each page folder is self-contained except for intentional imports from `_shared/`.
- Folders beginning with `_` are framework/template folders and are never treated as pages.
- Page CSS and JS are compiled into the page's route-specific build output. They are not loaded by React or by other LPs.
- Keep page media under that page's `assets/` folder and reference it relatively. Do not reference files in another LP's folder or in the main app's `src/assets/`.

## Source HTML rules

Start from `landing-pages/_template/` or copy `_shared/template/shell.html`.

The page's `index.html` must contain these two markers exactly once:

```html
<!-- landing-page:head -->
<!-- landing-page:body-start -->
```

The builder replaces them with:

- title, description, robots, canonical, favicon, Open Graph, and Twitter tags
- the canonical TEONOX organization JSON-LD from the root `index.html`
- GTM (`GTM-NXCPRP3J`) in the head and body noscript
- Meta Pixel (`2960469077709298`) in the head and body noscript

Do **not** put any of the following in a page source file:

- `<title>`, meta description, canonical, or organization schema
- GTM or Meta Pixel loader/init/noscript snippets
- hardcoded GA4 / `gtag` snippets
- duplicate `fbq()` initialization

The build and guardrail checks reject these instead of silently producing duplicate tags.

Use page-local links and scripts:

```html
<link rel="stylesheet" href="./styles.css" />
<script type="module" src="./main.js"></script>
```

Use relative paths for local media in HTML and CSS so Vite can resolve and hash them. Use lowercase, kebab-case filenames without spaces. External dependencies should be minimized and approved before publishing.

## Registry entry

`landing-pages/registry.json` starts as:

```json
{
  "pages": {}
}
```

Each key is the source folder name. An entry looks like:

```json
{
  "pages": {
    "performance-marketing-workshop": {
      "status": "published",
      "route": "/performance-marketing-workshop",
      "title": "Performance Marketing Workshop | TEONOX",
      "description": "A concise, accurate description of the workshop page.",
      "indexable": false,
      "priority": "0.5",
      "changefreq": "monthly"
    }
  }
}
```

Rules:

- `status`: `draft` or `published`. Only published pages are served, built, or checked as built pages. Omit unfinished work or keep it `draft`.
- `route`: a single clean path with no trailing slash. For the standard structure it is `/<folder-name>`.
- `indexable`: **defaults to `false`**. New ad/campaign LPs stay `indexable: false` unless someone explicitly confirms they should be indexed in a search engine. This emits `noindex, follow` and excludes the page from the sitemap and lastmod snapshot.
- `title`, `description`: required for published pages, and are the source for both the document metadata and sitemap metadata where applicable.
- `ogImage`: optional. Defaults to `https://teonox.com/og-default.webp`. If supplied, use a site-root path or `https://` URL, not a pre-build local asset path.
- `priority`, `changefreq`: optional sitemap values, used only when `indexable: true`.
- Routes and folder names use lowercase letters, numbers, and single hyphens. Reserved paths such as `/blog`, `/programmes`, `/assets`, and `/api`, and collisions with `src/routes.json`, are rejected.

## Tracking helpers

Use `landing-pages/_shared/runtime/tracking.js` for page-specific events:

```js
import { pushDataLayer, trackMetaEvent } from '../_shared/runtime/tracking.js';

pushDataLayer('lp_cta_click', { lp: 'performance-marketing-workshop' });
```

The builder owns page-load GTM and Meta Pixel installation, including the single initial `PageView`. Do not call `pushDataLayer` or `trackMetaEvent` on page load to repeat a page view.

Each conversion event must have one owner. If GTM already fires a Meta conversion for an event, do not also call `trackMetaEvent()` for that same event.

## Development, build, and serving

- `npm run dev` — the Vite dev plugin maps a published LP's clean route to its source `index.html`, injects metadata/tracking, and serves it at the final route. A trailing slash redirects to the canonical non-slash route. Restart or refresh after editing `registry.json`; validation errors identify the bad entry.
- `npm run build` / `npm run build:static` — the main Vite build runs first, then `scripts/build-landing-pages.cjs` builds each published LP into its own `dist/<route>/` directory with hashed assets. Blog prerendering, sitemap generation, Webinar legacy build, server bundling, and guardrails follow.
- `npm run landing-pages:build` — builds only published registry LPs. It is normally invoked as part of the full build after the main Vite build.
- `server.ts` serves registry-backed LP documents in production through one generic handler and redirects `/route/` to `/route`. Legacy LP handlers remain untouched. In development the Vite plugin handles the route.
- Hostinger's existing physical-directory rule serves `dist/<route>/index.html`; no `.htaccess` rule is required for a new LP.
- Existing sitemap/lastmod/guardrail scripts read the registry:
  - published + `indexable: true`: included in `sitemap.xml` and `src/data/pageLastmod.json`
  - published + `indexable: false`: built and served, checked by guardrails, excluded from the sitemap and lastmod snapshot
  - `draft`: ignored by all publish/build steps

## Onboarding checklist for `/performance-marketing-workshop`

This pilot is intentionally separate from the existing programme page at `/programmes/performance-marketing`. Do not reuse that route, canonical, or metadata, and do not link the pages as duplicates.

1. **Confirm the brief before writing files.**
   - Public route: `/performance-marketing-workshop`.
   - Confirm the page is for a distinct workshop/campaign intent from `/programmes/performance-marketing`.
   - Unless the requester explicitly confirms organic indexing, set `indexable: false`.
   - Get approved title, description, and optional OG image.
   - Confirm the form destination, required fields, source value, success state/thank-you URL, and conversion event ownership before connecting a form.

2. **Create the page folder from the template.**

   Copy `landing-pages/_template/` to `landing-pages/performance-marketing-workshop/` and replace the placeholder content with the designer delivery.

   Keep this structure:

   ```text
   landing-pages/performance-marketing-workshop/
     index.html
     styles.css
     main.js
     assets/
   ```

   Do not put `index.html` directly in `public/`; do not create `public/performance-marketing-workshop/`.

3. **Normalize the delivery.**
   - Keep the two shell markers in `index.html`.
   - Move images, video, fonts, and other files into `assets/`, renaming spaces/capitals to lowercase kebab-case.
   - Rewrite references to relative paths.
   - Remove the designer's full-document SEO tags, GTM, Meta Pixel, GA4, external copies of those snippets, and any ZIP/source archive.
   - Put page CSS in `styles.css` and page behavior in `main.js` as a module. Inline event-handler attributes such as `onclick="..."` need conversion to event listeners.
   - If the design imports shared helpers, import them from `../_shared/runtime/`.

4. **Add the registry entry.**

   Start with the default ad-LP stance:

   ```json
   "performance-marketing-workshop": {
     "status": "published",
     "route": "/performance-marketing-workshop",
     "title": "Performance Marketing Workshop | TEONOX",
     "description": "Approved description for the performance marketing workshop.",
     "indexable": false,
     "priority": "0.5",
     "changefreq": "monthly"
   }
   ```

   Use `status: "draft"` while the build is not ready to be exposed. Do not edit `src/routes.json`, `server.ts`, `public/.htaccess`, or the legacy LP files for this page.

5. **Preview and test in development.**
   - Run `npm run dev`.
   - Open `http://localhost:3000/performance-marketing-workshop` (the dev server serves the same route the production app will use).
   - Verify all assets load, interactions work, mobile layout is sound, forms submit to the approved destination, and links to `/programmes/performance-marketing` point to the separate programme page intentionally.
   - Confirm exactly one initial Meta `PageView` and one GTM container load in the network/debug tools. Do not fire duplicate page views from `main.js`.

6. **Build and verify.**
   - Run `npm run lint`.
   - Run `npm run build`; this runs the landing-page builder, sitemap checks, and guardrails.
   - Confirm the output exists at `dist/performance-marketing-workshop/index.html` and its CSS/JS/media live under `dist/performance-marketing-workshop/assets/`.
   - Confirm `dist/performance-marketing-workshop/index.html` has one canonical to `https://teonox.com/performance-marketing-workshop`, one GTM head/body pair, one Meta Pixel init/PageView/body noscript pair, the organization schema, and no duplicate SEO tags.
   - With default `indexable: false`, confirm `/performance-marketing-workshop` is absent from `dist/sitemap.xml` and has no `src/data/pageLastmod.json` entry.
   - If indexing is later explicitly approved, change `indexable` to `true`, run `npm run sitemap:dates`, then regenerate/verify the sitemap with the normal build. Review the diff before committing.

7. **Only after local review and approval**, commit and push using the project's normal review process. Do not push automatically.

## Out of scope for Phase 0

- Migrating `/webinar`, `/marketing-uncovered`, or `/career-unlocked`
- Changing their routes, generated output, tracking, or SEO metadata
- Moving assets from `public/online-programme/`
- Adding a shared form backend implementation (confirm the backend contract for the pilot before wiring its form)
- Editing `index.html`, `public/sitemap.xml`, or `src/data/pageLastmod.json` while the registry is empty
