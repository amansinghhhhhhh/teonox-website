export interface FaqSourceItem {
  q: string;
  a: string;
}

export interface FaqPageNodeOptions {
  id?: string;
  aboutId?: string;
  isPartOfId?: string;
}

/**
 * Builds a single schema.org FAQPage node.
 *
 * Kept free of `@context` so it can be embedded directly in an existing
 * `@graph` (homepage) or wrapped by the standalone FAQSchema component.
 */
export function buildFaqPageNode(faqs: FaqSourceItem[], options: FaqPageNodeOptions = {}) {
  return {
    '@type': 'FAQPage',
    ...(options.id ? { '@id': options.id } : {}),
    ...(options.aboutId ? { about: { '@id': options.aboutId } } : {}),
    ...(options.isPartOfId ? { isPartOf: { '@id': options.isPartOfId } } : {}),
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.a,
      },
    })),
  };
}
