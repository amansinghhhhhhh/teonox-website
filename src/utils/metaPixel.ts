const PIXEL_ID = '2960469077709298';
const LOADER_URL = 'https://connect.facebook.net/en_US/fbevents.js';
const LOADER_ELEMENT_ID = 'meta-pixel-script';

// The static snippet in index.html fires the initial PageView on hard loads.
// Seeding this with the current path prevents a redundant SPA call for that
// same path from double-firing; genuine route changes always use a new path.
let lastTrackedPath: string | null =
  typeof window === 'undefined' ? null : `${window.location.pathname}${window.location.search}`;

function ensureFbq(): MetaPixelFbq | undefined {
  if (typeof window === 'undefined' || typeof document === 'undefined') return undefined;

  if (typeof window.fbq === 'function') {
    return window.fbq;
  }

  // Defensive fallback: if the static head snippet was blocked or removed,
  // recreate the same queueing stub and loader exactly once.
  const fbq = function (...args: unknown[]) {
    if (typeof fbq.callMethod === 'function') {
      fbq.callMethod(...args);
      return;
    }
    fbq.queue = fbq.queue || [];
    fbq.queue.push(args);
  } as MetaPixelFbq;

  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = '2.0';
  fbq.queue = [];

  window.fbq = fbq;
  if (!window._fbq) window._fbq = fbq;

  if (!document.getElementById(LOADER_ELEMENT_ID)) {
    const script = document.createElement('script');
    script.id = LOADER_ELEMENT_ID;
    script.async = true;
    script.src = LOADER_URL;
    (document.head || document.documentElement).appendChild(script);
  }

  fbq('init', PIXEL_ID);
  return fbq;
}

/** Fire a Meta Pixel PageView for an SPA route change (initial load is handled by index.html). */
export function trackMetaPageView(path?: string): void {
  if (typeof window === 'undefined') return;

  const currentPath = path ?? `${window.location.pathname}${window.location.search}`;
  if (currentPath === lastTrackedPath) return;
  lastTrackedPath = currentPath;

  const fbq = ensureFbq();
  if (!fbq) return;

  try {
    fbq('track', 'PageView');
  } catch {
    // Never let an analytics failure break navigation.
  }
}
