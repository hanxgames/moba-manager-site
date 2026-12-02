/**
 * Typed access to this lane's namespaces (champions, features, online-league) without touching the shared
 * `Namespaces` map in src/i18n/index.ts. English is the shape; every translation keeps the same keys.
 */
import { DEFAULT_LANG, strings, type Lang } from '~/i18n';
import { pageAbsoluteUrl, pageExists, type PageKey, type Params } from '~/i18n/routes';
import type enChampions from '~/i18n/en/champions.json';
import type enFeatures from '~/i18n/en/features.json';
import type enOnline from '~/i18n/en/online-league.json';

export type ChampionsCopy = typeof enChampions;
export type FeaturesCopy = typeof enFeatures;
export type OnlineCopy = typeof enOnline;

export const championsCopy = (lang: Lang) => strings(lang, 'champions') as unknown as ChampionsCopy;
export const featuresCopy = (lang: Lang) => strings(lang, 'features') as unknown as FeaturesCopy;
export const onlineCopy = (lang: Lang) => strings(lang, 'online-league') as unknown as OnlineCopy;

/**
 * Absolute URL of `page` in `lang` for breadcrumbs, falling back to English when that language does not have the page
 * yet (a translated champions.json can arrive before a translated home.json), so no crumb points at a 404.
 */
export function crumbUrl(page: PageKey, lang: Lang, params: Params = {}): string {
  return pageAbsoluteUrl(page, pageExists(page, lang) ? lang : DEFAULT_LANG, params);
}
