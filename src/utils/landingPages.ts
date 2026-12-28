import registry from '../../landing-pages/registry.json';

type RegistryEntry = {
  status?: string;
  route?: string;
};

const pages = ((registry as { pages?: Record<string, RegistryEntry> }).pages || {});

const publishedRoutes = new Set(
  Object.entries(pages)
    .filter(([, entry]) => entry && entry.status === 'published')
    .map(([slug, entry]) => entry.route || `/${slug}`),
);

/** True when a clean internal path belongs to a standalone, registry-built LP. */
export function isPublishedLandingPageRoute(pathname: string): boolean {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return publishedRoutes.has(normalized);
}
