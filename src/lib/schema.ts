/**
 * Structured data (JSON-LD), built in one place. Pages pass nodes to the layout; the Head component prints one
 * @graph per page. No aggregateRating and no review: store ratings may not be copied into the site (Google's review
 * snippet rules), and the site has none of its own.
 */
import { getImage } from 'astro:assets';
import { CONTACT, GAME, SOCIAL, STORES, fullName } from '~/config/site';
import { LANGS, LANG_META, type Lang } from '~/i18n';
import { absoluteFromRoot, absoluteUrl } from './url';
import { gameImage, ogImagePath } from './game';

export type JsonLdNode = Record<string, unknown>;

const ids = {
  organization: () => absoluteUrl('#organization'),
  website: () => absoluteUrl('#website'),
  game: () => absoluteUrl('#game'),
};

async function pngUrl(path: string, width: number): Promise<string | undefined> {
  const src = gameImage(path);
  if (!src) return undefined;
  // quality makes sharp write a palette PNG: a fraction of the size, no visible loss at these sizes.
  const img = await getImage({ src, width, format: 'png', quality: 90 });
  return absoluteFromRoot(img.src);
}

/** HanX Games. Printed on every page. */
export async function organizationNode(): Promise<JsonLdNode> {
  const logo = (await pngUrl('brand/hanx-black.svg', 512)) ?? (await pngUrl('brand/icon.png', 512));
  return {
    '@type': 'Organization',
    '@id': ids.organization(),
    name: GAME.developer,
    url: absoluteUrl(''),
    ...(logo && { logo: { '@type': 'ImageObject', url: logo } }),
    email: CONTACT.email,
    sameAs: [STORES.appStore, STORES.googlePlay, SOCIAL.instagram, SOCIAL.tiktok, SOCIAL.reddit, SOCIAL.discord],
  };
}

/** The site itself (home page only). Gives search engines the site name. */
export function websiteNode(lang: Lang): JsonLdNode {
  return {
    '@type': 'WebSite',
    '@id': ids.website(),
    name: GAME.name,
    alternateName: fullName(lang),
    url: absoluteUrl(''),
    inLanguage: LANG_META[lang].hreflang,
    publisher: { '@id': ids.organization() },
  };
}

/** The game (home page). `description` comes from the page's dictionary. */
export async function gameNode(lang: Lang, description: string, genre: string[]): Promise<JsonLdNode> {
  const og = ogImagePath(lang);
  const image = og ? absoluteUrl(og) : await pngUrl('brand/icon.png', 512);
  return {
    '@type': ['VideoGame', 'MobileApplication'],
    '@id': ids.game(),
    // The store name of the page's language; the short name and the English store name tie the entity together.
    name: fullName(lang),
    alternateName: [...new Set([GAME.name, GAME.fullName])].filter((n) => n !== fullName(lang)),
    description,
    url: absoluteUrl(lang === 'en' ? '' : `${lang}/`),
    operatingSystem: 'iOS, Android',
    gamePlatform: ['iOS', 'Android'],
    applicationCategory: 'GameApplication',
    genre,
    inLanguage: LANGS.map((l) => LANG_META[l].hreflang),
    datePublished: GAME.released.android,
    ...(image && { image }),
    offers: {
      '@type': 'Offer',
      price: 0,
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
      category: 'free',
    },
    author: { '@id': ids.organization() },
    publisher: { '@id': ids.organization() },
    sameAs: [STORES.appStore, STORES.googlePlay],
  };
}

export interface Crumb {
  name: string;
  /** Absolute URL. */
  url: string;
}

/** Breadcrumb trail (every page except home). The last item is the current page. */
export function breadcrumbNode(crumbs: Crumb[]): JsonLdNode {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: c.url,
    })),
  };
}

/** Serialize a graph for a <script type="application/ld+json">, safe against "</script>" in strings. */
export function serializeGraph(nodes: JsonLdNode[]): string {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(/</g, '\\u003c');
}
