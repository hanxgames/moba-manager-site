/**
 * Language-aware routing on top of the page registry (src/config/pages.ts).
 *
 *   pageUrl('faq', 'tr')                    -> "/<base>/tr/faq/"   (or the English URL if Turkish has no FAQ yet)
 *   pageUrl('home', 'en')                   -> "/<base>/"
 *   langStaticPaths('home')                 -> getStaticPaths() result for src/pages/[...lang]/index.astro
 *   alternates('faq')                       -> hreflang list for <head> and the sitemap
 */
import { PAGES, pageDef, type PageKey, type Params } from '~/config/pages';
import { absoluteUrl, pagePath, withBase } from '~/lib/url';
import { DEFAULT_LANG, LANG_META, isLang, langsWithNamespace, type Lang } from './index';

export type { PageKey, Params } from '~/config/pages';

/** Languages in which `page` exists, in site order. */
export function pageLangs(page: PageKey): Lang[] {
  return langsWithNamespace(pageDef(page).ns);
}

export function pageExists(page: PageKey, lang: Lang = DEFAULT_LANG): boolean {
  return pageLangs(page).includes(lang);
}

/** Path of `page` in `lang`, relative to the base: "", "tr/", "faq/", "tr/champions/torvak/". */
export function pagePathFor(page: PageKey, lang: Lang, params: Params = {}): string {
  const def = pageDef(page);
  const path = pagePath(typeof def.path === 'function' ? def.path(params) : def.path);
  return lang === DEFAULT_LANG ? path : `${lang}/${path}`;
}

/**
 * URL of `page` in `lang` (root-relative, with the base path). If the page does not exist in `lang` it falls back to
 * English; if it does not exist at all it returns undefined, so links to pages that are not built yet disappear
 * instead of pointing at a 404.
 */
export function pageUrl(page: PageKey, lang: Lang, params: Params = {}): string | undefined {
  const target = pageExists(page, lang) ? lang : pageExists(page, DEFAULT_LANG) ? DEFAULT_LANG : undefined;
  return target ? withBase(pagePathFor(page, target, params)) : undefined;
}

/** Absolute URL of `page` in `lang` (no fallback: the page must exist in that language). */
export function pageAbsoluteUrl(page: PageKey, lang: Lang, params: Params = {}): string {
  return absoluteUrl(pagePathFor(page, lang, params));
}

/** URL of the home page in `lang` plus a #fragment (used for in-page anchors from other pages). */
export function homeAnchor(lang: Lang, id: string): string {
  return `${pageUrl('home', lang) ?? withBase('')}#${id}`;
}

export interface Alternate {
  lang: Lang | 'x-default';
  hreflang: string;
  href: string;
}

/** Every language version of a page plus x-default (English), for hreflang tags and the sitemap. */
export function alternates(page: PageKey, params: Params = {}): Alternate[] {
  const langs = pageLangs(page);
  const list: Alternate[] = langs.map((lang) => ({
    lang,
    hreflang: LANG_META[lang].hreflang,
    href: pageAbsoluteUrl(page, lang, params),
  }));
  if (langs.includes(DEFAULT_LANG)) {
    list.push({ lang: 'x-default', hreflang: 'x-default', href: pageAbsoluteUrl(page, DEFAULT_LANG, params) });
  }
  return list;
}

/** The `[...lang]` route parameter for a language: undefined for English (site root), the code otherwise. */
export function langParam(lang: Lang): string | undefined {
  return lang === DEFAULT_LANG ? undefined : lang;
}

/** Read the language back from the `[...lang]` route parameter. */
export function langFromParam(param: string | undefined): Lang {
  if (param === undefined || param === '') return DEFAULT_LANG;
  if (!isLang(param) || param === DEFAULT_LANG) throw new Error(`Unknown language segment "${param}"`);
  return param;
}

/**
 * getStaticPaths() for a page under src/pages/[...lang]/. One entry per language in which the page exists; for a
 * dynamic page, one per language and parameter set (from the registry's `entries`).
 *
 *   export const getStaticPaths = () => langStaticPaths('home');
 *   // props: { lang, params }
 */
export function langStaticPaths(page: PageKey) {
  const def = pageDef(page);
  const sets = def.entries ? def.entries() : [{}];
  return pageLangs(page).flatMap((lang) =>
    sets.map((params) => ({
      params: { ...params, lang: langParam(lang) },
      props: { lang, params },
    })),
  );
}

/** Every built URL with its alternates, for the sitemap. */
export function allPages(): { page: PageKey; params: Params; lang: Lang; href: string; alternates: Alternate[] }[] {
  return (Object.keys(PAGES) as PageKey[])
    .filter((page) => !pageDef(page).noSitemap)
    .flatMap((page) => {
      const def = pageDef(page);
      const sets = def.entries ? def.entries() : [{}];
      return sets.flatMap((params) => {
        const alts = alternates(page, params);
        return pageLangs(page).map((lang) => ({
          page,
          params,
          lang,
          href: pageAbsoluteUrl(page, lang, params),
          alternates: alts,
        }));
      });
    });
}
