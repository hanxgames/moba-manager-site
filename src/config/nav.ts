/**
 * Navigation: header items and footer columns, in one place.
 *
 * Each item names a page from the registry (src/config/pages.ts) and a label key in common.json (`nav.*`).
 * While a page is not built yet, an item with `anchor` points at that section of the home page instead, and an item
 * without one is left out. So the nav is always valid, and fills in by itself as later pages are added.
 */
import type { PageKey } from './pages';

export interface NavItem {
  page: PageKey;
  /** Key under `nav` in src/i18n/<lang>/common.json. */
  label: string;
  /** Home-page section id used until the page exists. */
  anchor?: string;
}

export const HEADER_NAV: NavItem[] = [
  { page: 'features', label: 'features', anchor: 'features' },
  { page: 'champions', label: 'champions', anchor: 'champions' },
  { page: 'onlineLeague', label: 'onlineLeague', anchor: 'online-league' },
  { page: 'guide', label: 'guide' },
  { page: 'news', label: 'news' },
  { page: 'faq', label: 'faq', anchor: 'faq' },
];

/** A fixed link that is not a site page: label key under `footer` in common.json, URL from src/config/site.ts. */
export interface FixedLink {
  fixed: 'contact' | 'privacy';
}

export interface FooterColumn {
  /** Key under `footer` in common.json. */
  title: string;
  items: (NavItem | FixedLink)[];
}

export const FOOTER_COLUMNS: FooterColumn[] = [
  {
    title: 'game',
    items: [
      { page: 'features', label: 'features', anchor: 'features' },
      { page: 'champions', label: 'champions', anchor: 'champions' },
      { page: 'onlineLeague', label: 'onlineLeague', anchor: 'online-league' },
    ],
  },
  {
    title: 'learn',
    items: [
      { page: 'guide', label: 'guide' },
      { page: 'faq', label: 'faq', anchor: 'faq' },
      { page: 'news', label: 'news' },
      { page: 'compare', label: 'compare' },
    ],
  },
  {
    title: 'studio',
    items: [{ page: 'press', label: 'press' }, { fixed: 'contact' }, { fixed: 'privacy' }],
  },
];
