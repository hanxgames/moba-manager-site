/**
 * Inline links in copy.
 *
 * Long copy in src/i18n/<lang>/*.json may carry links as `[visible text](key)`, Markdown style, so translators keep
 * the key and translate the text, and `**bold**` for a term at the start of a list item ("**Focus**: ..."). Keys:
 *
 *   page:<registry key>[#fragment]   a site page (falls back to English; plain text if the page is not built yet)
 *   #fragment                        an anchor on the same page
 *   appStore | googlePlay            store pages (Play link carries the site referrer)
 *   email                            mailto: the contact address
 *   privacy | deleteAccount          the privacy policy, or its "delete your account" section
 *   instagram | tiktok | reddit | discord   social accounts (TikTok switches to the Indonesian account on /id/)
 *
 * {placeholders} are filled first with fmt() (site constants plus {email}); an unknown link key fails the build, so
 * a typo in a translation cannot ship as a dead link.
 */
import { PAGES, type PageKey } from '~/config/pages';
import { CONTACT, SOCIAL, appStoreUrl, googlePlayUrl } from '~/config/site';
import { fmt, type Lang } from '~/i18n';
import { pageUrl } from '~/i18n/routes';

export type Vars = Record<string, string | number>;

export interface Part {
  text: string;
  href?: string;
  external?: boolean;
  strong?: boolean;
}

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;
const BOLD = /\*\*(.+?)\*\*/g;

/** Split plain text into normal and **bold** parts. */
function boldParts(text: string): Part[] {
  const parts: Part[] = [];
  let last = 0;
  for (const match of text.matchAll(BOLD)) {
    const at = match.index ?? 0;
    if (at > last) parts.push({ text: text.slice(last, at) });
    parts.push({ text: match[1], strong: true });
    last = at + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

/** Values every content string may use besides the site constants. */
const contentVars: Vars = { email: CONTACT.email };

function fill(template: string, vars: Vars): string {
  return fmt(template, { ...contentVars, ...vars });
}

/**
 * Where a link key points. Returns undefined when the target is a page that is not built yet (the text is then
 * printed without a link). Throws on an unknown key.
 */
export function resolveLink(key: string, lang: Lang, placement = 'content'): { href: string; external: boolean } | undefined {
  if (key.startsWith('#')) return { href: key, external: false };
  if (key.startsWith('page:')) {
    const [page, fragment] = key.slice(5).split('#');
    if (!(page in PAGES)) throw new Error(`Unknown page "${page}" in link key "${key}".`);
    const url = pageUrl(page as PageKey, lang);
    return url ? { href: fragment ? `${url}#${fragment}` : url, external: false } : undefined;
  }
  switch (key) {
    case 'appStore':
      return { href: appStoreUrl(placement), external: true };
    case 'googlePlay':
      return { href: googlePlayUrl(placement), external: true };
    case 'email':
      return { href: `mailto:${CONTACT.email}`, external: true };
    case 'privacy':
      return { href: CONTACT.privacy, external: true };
    case 'deleteAccount':
      return { href: `${CONTACT.privacy}#delete-account`, external: true };
    case 'instagram':
      return { href: SOCIAL.instagram, external: true };
    case 'tiktok':
      return { href: lang === 'id' ? SOCIAL.tiktokId : SOCIAL.tiktok, external: true };
    case 'reddit':
      return { href: SOCIAL.reddit, external: true };
    case 'discord':
      return { href: SOCIAL.discord, external: true };
    default:
      throw new Error(`Unknown link key "${key}". See src/components/content/rich.ts for the list.`);
  }
}

/** Split a copy string into text and link parts, ready to render. */
export function richParts(template: string, lang: Lang, vars: Vars = {}, placement?: string): Part[] {
  const text = fill(template, vars);
  const parts: Part[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    const [whole, label, key] = match;
    const at = match.index ?? 0;
    if (at > last) parts.push(...boldParts(text.slice(last, at)));
    const link = resolveLink(key, lang, placement);
    parts.push(link ? { text: label, href: link.href, external: link.external } : { text: label });
    last = at + whole.length;
  }
  if (last < text.length) parts.push(...boldParts(text.slice(last)));
  return parts;
}

/** The same string as plain text (link and bold syntax removed), for meta tags and JSON-LD. */
export function plainText(template: string, vars: Vars = {}): string {
  return fill(template, vars).replace(LINK, '$1').replace(BOLD, '$1');
}
