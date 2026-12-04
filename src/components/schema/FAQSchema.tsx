import { Helmet } from 'react-helmet-async';
import { buildFaqPageNode } from '../../utils/faqSchema';

export interface FAQEntry {
  question: string;
  answer: string;
}

interface FAQSchemaProps {
  faqs: FAQEntry[];
  id?: string;
  aboutId?: string;
  isPartOfId?: string;
}

export function FAQSchema({ faqs, id, aboutId, isPartOfId }: FAQSchemaProps) {
  const schema = {
    '@context': 'https://schema.org',
    ...buildFaqPageNode(
      faqs.map((faq) => ({ q: faq.question, a: faq.answer })),
      { id, aboutId, isPartOfId },
    ),
  };

  return (
    <Helmet>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
      />
    </Helmet>
  );
}
