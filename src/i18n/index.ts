/**
 * Strings.
 *
 * Copy lives in src/i18n/<lang>/<namespace>.json. A language "has" a namespace when that file exists; pages are only
 * generated for languages that have the page's namespace plus `common` (see src/i18n/routes.ts).
 *
 *   const t = strings(lang, 'home');        // the strings of namespace "home" in `lang`
 *   fmt(t.hero.sentence, { name: 'x' })     // fill {placeholders}; site constants are always available
 */
import { copyVars, fullName } from '~/config/site';
import { LANGS, LANG_META, isLang, type Lang } from './languages';
import type enCommon from './en/common.json';
import type enHome from './en/home.json';

export { LANGS, DEFAULT_LANG, LANG_META, isLang, type Lang } from './languages';

/**
 * Typed namespaces. English is the source of truth for the shape; a later lane adding `faq.json` adds
 * `faq: typeof import('./en/faq.json')` here. Unlisted namespaces still load, untyped.
 */
export interface Namespaces {
  common: typeof enCommon;
  home: typeof enHome;
  guide: typeof import('./en/guide.json');
  faq: typeof import('./en/faq.json');
  genre: typeof import('./en/genre.json');
  press: typeof import('./en/press.json');
  news: typeof import('./en/news.json');
  gift: typeof import('./en/gift.json');
}

type Dict = Record<string, unknown>;

const modules = import.meta.glob<Dict>('./*/*.json', { eager: true, import: 'default' });

/** Fill {gameFull} with the store name of the file's own language, everywhere in a dictionary. */
function withFullName<T>(value: T, name: string): T {
  if (typeof value === 'string') return value.replaceAll('{gameFull}', name) as T;
  if (Array.isArray(value)) return value.map((v) => withFullName(v, name)) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, withFullName(v, name)])) as T;
  }
  return value;
}

const table = new Map<string, Dict>();
for (const [file, data] of Object.entries(modules)) {
  const match = /^\.\/([^/]+)\/([^/]+)\.json$/.exec(file);
  if (!match) continue;
  const [, lang, ns] = match;
  if (!isLang(lang)) throw new Error(`src/i18n/${lang}/ is not one of the site languages (${LANGS.join(', ')}).`);
  table.set(`${lang}/${ns}`, withFullName(data, fullName(lang)));
}

/** Does `lang` have the file src/i18n/<lang>/<ns>.json? */
export function hasNamespace(lang: Lang, ns: string): boolean {
  return table.has(`${lang}/${ns}`);
}

/** Languages that have `ns` and `common`, in site order. */
export function langsWithNamespace(ns: string): Lang[] {
  return LANGS.filter((l) => hasNamespace(l, 'common') && hasNamespace(l, ns));
}

/** The strings of namespace `ns` in language `lang`. Throws if the file does not exist. */
export function strings<N extends keyof Namespaces>(lang: Lang, ns: N): Namespaces[N];
export function strings(lang: Lang, ns: string): Dict;
export function strings(lang: Lang, ns: string): unknown {
  const dict = table.get(`${lang}/${ns}`);
  if (!dict) throw new Error(`Missing strings: src/i18n/${lang}/${ns}.json`);
  return dict;
}

/**
 * Fill {placeholders}. Values come from `vars`, then from the site constants (`copyVars` in src/config/site.ts:
 * {game}, {gameFull}, {developer}, {champions}, {clubs}, ...). An unknown placeholder fails the build, so a typo in a
 * translation cannot ship as literal braces.
 */
export function fmt(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => {
    const value = key in vars ? vars[key] : copyVars[key];
    if (value === undefined) throw new Error(`Unknown placeholder ${whole} in "${template}"`);
    return String(value);
  });
}

/** Format an ISO date (YYYY-MM-DD) for `lang`, e.g. "October 20, 2026". */
export function formatDate(iso: string, lang: Lang, options: Intl.DateTimeFormatOptions = { dateStyle: 'long' }): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(LANG_META[lang].intl, { timeZone: 'UTC', ...options }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

/** Format a number for `lang`. */
export function formatNumber(value: number, lang: Lang): string {
  return new Intl.NumberFormat(LANG_META[lang].intl).format(value);
}
