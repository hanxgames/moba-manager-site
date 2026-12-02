/**
 * FAQPage structured data for the FAQ page. Google no longer shows FAQ rich results, but the markup still states
 * plainly which questions the page answers. Answers are the visible text, with link syntax removed.
 */
import { LANG_META, type Lang } from '~/i18n';
import type { JsonLdNode } from '~/lib/schema';

export function faqPageNode(items: { q: string; a: string }[], url: string, lang: Lang): JsonLdNode {
  return {
    '@type': 'FAQPage',
    '@id': `${url}#faqpage`,
    url,
    inLanguage: LANG_META[lang].hreflang,
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };
}
