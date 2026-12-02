/**
 * Every URL the site prints goes through here, so the site works under any `site` + `base` (GitHub project page
 * today, custom domain later) with one trailing-slash style: page URLs end in "/", file URLs do not.
 */

const BASE = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;
const SITE = import.meta.env.SITE;

if (!SITE) throw new Error('`site` must be set in astro.config.mjs: canonical and hreflang URLs need it.');

/** Strip leading slashes so callers can pass "features/" or "/features/". */
function clean(path: string): string {
  return path.replace(/^\/+/, '');
}

/**
 * Root-relative URL under the base path.
 *   withBase('')            -> "/moba-manager-site/"
 *   withBase('tr/faq/')     -> "/moba-manager-site/tr/faq/"
 *   withBase('robots.txt')  -> "/moba-manager-site/robots.txt"
 * A hash or query is kept: withBase('#download') -> "/moba-manager-site/#download".
 */
export function withBase(path = ''): string {
  return `${BASE}${clean(path)}`;
}

/** Absolute URL (origin + base + path), for canonical, hreflang, sitemap, Open Graph and JSON-LD. */
export function absoluteUrl(path = ''): string {
  return new URL(withBase(path), SITE).href;
}

/**
 * Absolute URL for something that already has a root-relative URL, such as `image.src` from astro:assets
 * (which includes the base path already).
 */
export function absoluteFromRoot(rootRelative: string): string {
  return new URL(rootRelative, SITE).href;
}

/** True when `url` is a page path (no file extension): those must end in "/". */
export function isPagePath(path: string): boolean {
  const last = path.split(/[?#]/)[0].split('/').pop() ?? '';
  return !last.includes('.');
}

/** Ensure the trailing slash on a page path ("features" -> "features/"). Empty stays empty (the root). */
export function pagePath(path: string): string {
  const p = clean(path);
  if (!p) return '';
  return p.endsWith('/') ? p : `${p}/`;
}
