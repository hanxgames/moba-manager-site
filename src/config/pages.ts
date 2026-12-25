/**
 * Page registry: every page of the site, once.
 *
 * A page exists in a language when src/i18n/<lang>/<ns>.json exists (plus common.json). The registry drives
 * getStaticPaths, canonical + hreflang, the language switch, the sitemap and links between pages, so a page that is
 * not here is invisible to all of them.
 *
 * To add a page: add an entry here, add src/i18n/en/<ns>.json, and create src/pages/[...lang]/<path>.astro using
 * `langStaticPaths('<key>')` (see README.md).
 */

import { champions } from '~/lib/game';

export type Params = Record<string, string>;

export interface PageDef {
  /** Namespace (file name in src/i18n/<lang>/) the page needs. */
  ns: string;
  /** Path after the language prefix, with a trailing slash; "" is the home page. */
  path: string | ((params: Params) => string);
  /** Dynamic pages only: every parameter set to build. */
  entries?: () => Params[];
  /** Key of the parent page for the breadcrumb trail (home is implied). */
  parent?: string;
  /** Leave out of the sitemap (default: included). */
  noSitemap?: boolean;
}

export const PAGES = {
  home: { ns: 'home', path: '' },
  features: { ns: 'features', path: 'features/' },
  champions: { ns: 'champions', path: 'champions/' },
  champion: {
    ns: 'champions',
    path: (p: Params) => `champions/${p.slug}/`,
    entries: () => champions().map((c) => ({ slug: c.slug })),
    parent: 'champions',
  },
  onlineLeague: { ns: 'online-league', path: 'online-league/' },
  guide: { ns: 'guide', path: 'guide/' },
  news: { ns: 'news', path: 'news/' },
  faq: { ns: 'faq', path: 'faq/' },
  compare: { ns: 'genre', path: 'esports-manager-games/' },
  press: { ns: 'press', path: 'press/' },
  /** New Year draw (30 Dec 2026). Temporary page: linked from Discord, not from the site's nav or sitemap. */
  gift: { ns: 'gift', path: 'gift/', noSitemap: true },
} satisfies Record<string, PageDef>;

export type PageKey = keyof typeof PAGES;

export function pageDef(key: PageKey): PageDef {
  return PAGES[key] as PageDef;
}
