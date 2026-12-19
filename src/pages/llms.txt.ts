/**
 * llms.txt (https://llmstxt.org): a plain Markdown map of the site for AI assistants and agents. Google Search ignores
 * it and few AI crawlers read it today, so it is cheap optionality, not a ranking lever. Built from the same sources as
 * the pages (site constants, the page registry, the English copy and the champion data), so it never drifts from them.
 */
import type { APIRoute } from 'astro';
import { COUNTS, CONTACT, GAME, SOCIAL, STORES } from '~/config/site';
import { LANGS, LANG_META, fmt, strings } from '~/i18n';
import { pageAbsoluteUrl, pageExists, type PageKey } from '~/i18n/routes';
import { champions, label, loc } from '~/lib/game';

/** Pages listed under "Pages", in reading order. Each needs an English `meta.title` and `meta.description`. */
const LISTED: { page: PageKey; ns: string }[] = [
  { page: 'features', ns: 'features' },
  { page: 'champions', ns: 'champions' },
  { page: 'onlineLeague', ns: 'online-league' },
  { page: 'guide', ns: 'guide' },
  { page: 'faq', ns: 'faq' },
  { page: 'news', ns: 'news' },
  { page: 'compare', ns: 'genre' },
  { page: 'press', ns: 'press' },
];

export const GET: APIRoute = () => {
  const home = strings('en', 'home') as { meta: { description: string; gameDescription: string } };
  const lines: string[] = [];
  const push = (...l: string[]) => lines.push(...l);

  push(`# ${GAME.fullName}`, '');
  push(`> ${fmt(home.meta.gameDescription)}`, '');
  push(
    `${GAME.name} is made by ${GAME.developer}. It is free to play on iPhone, iPad and Android. ` +
      `Note: it is not the browser game or the Windows game that use a similar name; this site and the App Store ` +
      `and Google Play listings below are the official ones.`,
    '',
  );

  push('## Key facts', '');
  push(
    `- Developer: ${GAME.developer}`,
    `- Platforms: iOS (App Store) and Android (Google Play)`,
    `- Price: free to play`,
    `- Released: Android ${GAME.released.android}, iOS ${GAME.released.ios}`,
    `- Current version: Android ${GAME.liveVersion.android}, iOS ${GAME.liveVersion.ios} (${GAME.liveVersion.date})`,
    `- Champions: ${COUNTS.champions} (${COUNTS.championsPerRole} per role, ${COUNTS.roles} roles)`,
    `- World: ${COUNTS.clubs} clubs in ${COUNTS.regions} regions, ${COUNTS.seasonsPerYear} seasons per year`,
    `- Modes: career, Online League against other managers, scenarios`,
    `- Languages: ${LANGS.map((l) => LANG_META[l].native).join(', ')}`,
    `- App Store: ${STORES.appStore}`,
    `- Google Play: ${STORES.googlePlay}`,
    `- Contact: ${CONTACT.email}`,
    `- Community: Reddit ${SOCIAL.reddit}, Discord ${SOCIAL.discord}`,
    '',
  );

  push('## Pages', '');
  push(`- [Home](${pageAbsoluteUrl('home', 'en')}): ${home.meta.description}`);
  for (const { page, ns } of LISTED) {
    if (!pageExists(page, 'en')) continue;
    const meta = (strings('en', ns) as { meta: { title: string; description: string } }).meta;
    push(`- [${fmt(meta.title)}](${pageAbsoluteUrl(page, 'en')}): ${fmt(meta.description)}`);
  }
  push('');

  push('## Champions', '');
  for (const c of champions()) {
    push(`- [${c.name}](${pageAbsoluteUrl('champion', 'en', { slug: c.slug })}): ${loc(c.title, 'en')}, ${label('roles', c.role, 'en')}`);
  }
  push('');

  push('## Other languages', '');
  for (const l of LANGS) if (l !== 'en') push(`- [${LANG_META[l].native}](${pageAbsoluteUrl('home', l)})`);
  push('');

  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
