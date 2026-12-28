/**
 * Landing-page tracking helpers.
 *
 * GTM and Meta Pixel are installed by the landing-page builder. Do not copy
 * their loader snippets into page source or call fbq() / gtag() directly from
 * page code. Use these helpers so event names and payloads stay consistent.
 *
 * Ownership rule: each conversion event must be sent through one channel only.
 * If GTM already owns a Meta conversion tag, do not also send the same event
 * through trackMetaEvent().
 */

/** Push an event into the GTM dataLayer. */
export function pushDataLayer(eventName, parameters = {}) {
  if (!eventName) return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({
    event: eventName,
    ...parameters,
  });
}

/**
 * Send a Meta Pixel custom/standard event after the builder-installed base
 * pixel has loaded. Only use for events that are not already fired by GTM.
 */
export function trackMetaEvent(eventName, parameters = {}) {
  if (!eventName || typeof window.fbq !== 'function') return;
  window.fbq('track', eventName, parameters);
}
