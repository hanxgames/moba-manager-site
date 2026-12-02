/**
 * sitemap.xml, generated from the page registry (src/config/pages.ts): every built page in every language, each
 * with its hreflang alternates and x-default. Same source as the <head> tags, so the two always agree.
 */
import type { APIRoute } from 'astro';
import { allPages } from '~/i18n/routes';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const GET: APIRoute = () => {
  const urls = allPages()
    .map(({ href, alternates }) => {
      const links = alternates.length > 1
        ? alternates
            .map((a) => `    <xhtml:link rel="alternate" hreflang="${esc(a.hreflang)}" href="${esc(a.href)}"/>`)
            .join('\n')
        : '';
      return `  <url>\n    <loc>${esc(href)}</loc>${links ? `\n${links}` : ''}\n  </url>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
