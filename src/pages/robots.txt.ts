/**
 * robots.txt: everything is open to every crawler (search and AI assistants included), plus the sitemap URL.
 * Note: crawlers only read robots.txt at the host root, so it takes effect once the site is on its own domain.
 */
import type { APIRoute } from 'astro';
import { absoluteUrl } from '~/lib/url';

export const GET: APIRoute = () =>
  new Response(`User-agent: *\nAllow: /\n\nSitemap: ${absoluteUrl('sitemap.xml')}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
