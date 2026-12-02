import type { NavItem } from '~/config/nav';
import { strings, type Lang } from '~/i18n';
import { homeAnchor, pageExists, pageUrl } from '~/i18n/routes';

export interface ResolvedLink {
  href: string;
  label: string;
  page: NavItem['page'];
}

/** Turn nav config items into links for `lang`: real page if built, home-page anchor if not, or dropped. */
export function resolveNav(items: NavItem[], lang: Lang): ResolvedLink[] {
  const labels = strings(lang, 'common').nav as Record<string, string>;
  return items.flatMap((item) => {
    const label = labels[item.label] ?? item.label;
    if (pageExists(item.page)) {
      const href = pageUrl(item.page, lang);
      return href ? [{ href, label, page: item.page }] : [];
    }
    return item.anchor ? [{ href: homeAnchor(lang, item.anchor), label, page: item.page }] : [];
  });
}
