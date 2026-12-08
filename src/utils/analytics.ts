/** Push a plain object into the GTM dataLayer (no-op outside the browser). */
export function pushDataLayer(payload: Record<string, unknown>) {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(payload);
}

/** Fire a GTM custom event for an SPA route change (initial load is handled by the GTM config tag). */
export function trackPageView(pathname: string, title?: string) {
  pushDataLayer({
    event: 'spa_page_view',
    page_path: pathname,
    page_title: title || document.title,
  });
}

/** Fire a GTM custom event for a lead form submission. */
export function trackLead(formName: string) {
  pushDataLayer({
    event: 'generate_lead',
    form_name: formName,
  });
}
