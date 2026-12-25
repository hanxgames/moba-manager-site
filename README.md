# Moba Manager site

Official site of **Moba Manager: Esports Coach** (HanX Games). Static [Astro](https://astro.build) 7 site, TypeScript,
plain CSS, no UI or CSS framework. Deployed to GitHub Pages by `.github/workflows/deploy.yml`.

## Run and build

Needs Node 24 (see `.nvmrc`; Astro 7 needs ≥ 22.23).

```sh
npm install
npm run dev        # http://localhost:4321/
npm run build      # writes dist/
npm run preview    # serves dist/
npm run check      # type check (astro check)
```

By default the site builds for `https://mobamanager.tr/`. Override with environment variables:

```sh
SITE_URL=https://example.com BASE_PATH=/ npm run build
```

`SITE_URL` is the origin only; `BASE_PATH` is the path the site lives under (`/` for its own domain). The deploy
workflow sets both from GitHub Pages, so you never edit them by hand.

## Where things live

| Path | What |
|---|---|
| `src/config/site.ts` | Facts shared by copy, links and structured data: store URLs (`googlePlayUrl()` adds the `utm_source=website` referrer), app ids, socials, contact, release dates, counts (40 champions, 40 clubs, …), the YouTube trailer id. Copy never repeats these; it uses `{placeholders}`. |
| `src/config/pages.ts` | **Page registry**: every page, its namespace and path. Drives routes, canonical, hreflang, the language switch, links and the sitemap. |
| `src/config/nav.ts` | Header nav and footer columns. Items point at registry pages; until a page exists they fall back to a home-page section or are hidden. |
| `src/config/home.ts` | Which screenshots, cut-outs and champions each home section shows. |
| `src/i18n/<lang>/<namespace>.json` | Copy. Only `en` is written by hand; other languages are translations of the same files. |
| `src/i18n/index.ts` | `strings(lang, ns)`, `fmt()`, `formatDate()`. |
| `src/i18n/routes.ts` | `pageUrl(page, lang)`, `langStaticPaths(page)`, `alternates(page)`. |
| `src/lib/url.ts` | `withBase()`, `absoluteUrl()`: every internal URL goes through these. |
| `src/lib/game.ts` | Read access to the generated game data and art (`champions()`, `screen()`, `storeBadge()`, …). |
| `src/lib/schema.ts` | JSON-LD: Organization (every page), WebSite + VideoGame/MobileApplication (home), BreadcrumbList. |
| `src/components/seo/Head.astro` | Title, description, canonical, hreflang + x-default, Open Graph / Twitter, icons, manifest, smart app banner, fonts, JSON-LD. |
| `src/layouts/BaseLayout.astro` | Page shell: head, skip link, header, main, download block (`#download`), footer. |
| `src/components/layout/`, `ui/`, `home/` | Header/footer, shared pieces (store badges, PLAY FREE, playbook lines, icons), home sections. |
| `src/styles/global.css` | Design tokens and base rules, plus the shared skins (`.panel`, `.display`, `.btn-gold`, `.container`). |
| `src/scripts/site.ts`, `motion.ts` | Site JS (PLAY FREE routing, menus) and home motion (parallax, reveals, counters, career scroll). |
| `src/pages/robots.txt.ts`, `sitemap.xml.ts`, `manifest.webmanifest.ts`, `404.astro` | Crawl files and the 404 page. |
| `integrations/prune-assets.mjs` | Deletes images from `dist/_astro` that no page references (see below). |

**Generated, do not edit by hand** (written by `tools/extract_game.py`, see `tools/README.md`): `src/data/game/**`,
`src/assets/game/**`, `public/models/**`, `public/og/**`, `public/app-ads.txt`.

## Languages

Eight languages: `en` (at `/`), `tr`, `id`, `pt` (hreflang `pt-BR`), `es`, `vi`, `de`, `fr` (at `/<code>/`), same English
slugs everywhere. **A page is built for a language only when that language has the page's namespace file and
`common.json`.** Nothing untranslated is published, and hreflang, the language switch and the sitemap list only the
languages that exist for that page.

### Add a language version

1. Copy `src/i18n/en/common.json` and the namespace files of the pages you translate to `src/i18n/<code>/`.
2. Translate the values. Keep every `{placeholder}` as is (`{game}`, `{champions}`, …; an unknown placeholder fails
   the build). Keep the keys and array lengths.
3. `npm run build`. The new pages appear with hreflang, in the sitemap and in the language switch.

The language list itself (codes, hreflang, native names, date locale) is `src/i18n/languages.ts`. Champion names,
titles and abilities come in all eight languages from `src/data/game/champions.json`; read them with `loc(field, lang)`.

### Add a page

1. Register it in `src/config/pages.ts`, e.g. `faq: { ns: 'faq', path: 'faq/' }` (most are already there).
2. Write `src/i18n/en/<ns>.json`, and add its type to `Namespaces` in `src/i18n/index.ts` for typed access.
3. Create `src/pages/[...lang]/<path>.astro`:

   ```astro
   ---
   import BaseLayout from '~/layouts/BaseLayout.astro';
   import { strings, type Lang } from '~/i18n';
   import { langStaticPaths, pageAbsoluteUrl } from '~/i18n/routes';

   export const getStaticPaths = () => langStaticPaths('faq');
   const { lang } = Astro.props as { lang: Lang };
   const t = strings(lang, 'faq');
   const c = strings(lang, 'common');
   const breadcrumbs = [
     { name: c.breadcrumb.home, url: pageAbsoluteUrl('home', lang) },
     { name: t.meta.heading, url: pageAbsoluteUrl('faq', lang) },
   ];
   ---
   <BaseLayout lang={lang} page="faq" title={t.meta.title} description={t.meta.description} breadcrumbs={breadcrumbs}>
     <h1>…</h1>
   </BaseLayout>
   ```

   Every page has exactly one `<h1>`, a unique title and description, and breadcrumbs (all but home).
4. Dynamic pages (one per champion) give the registry entry a path function and `entries`:
   `champion: { ns: 'champions', path: (p) => \`champions/${p.slug}/\`, entries: () => champions().map((c) => ({ slug: c.slug })) }`
   and use `src/pages/[...lang]/champions/[slug].astro`.
5. Links between pages always use `pageUrl(page, lang)`: it falls back to English when the page is not translated
   yet and returns `undefined` when the page does not exist, so nothing links to a 404. Nav entries in
   `src/config/nav.ts` switch from their home-page anchor to the real page by themselves.

## Game data and art

`tools/extract_game.py` reads the game repo and regenerates everything under `src/data/game`, `src/assets/game`,
`public/models` and `public/og`:

```sh
python tools/extract_game.py --game ../mobanew
```

Then rebuild. If the champion count changes, update `COUNTS` in `src/config/site.ts` (the build warns when they differ).

Images are looked up by path at build time, so every file under `src/assets/game` is in the module graph and Astro
copies all originals into `dist/_astro`. `integrations/prune-assets.mjs` removes the ones no page references after
the build (about 50 MB). Set `NO_PRUNE=1` to skip it when debugging.

## Deploy

The site is published at **https://mobamanager.tr** from the public repository `hanxgames/moba-manager-site`.
Push to `main` (or run the workflow by hand): `.github/workflows/deploy.yml` builds for `https://mobamanager.tr/` and
publishes `dist/` to GitHub Pages. Repository Settings → Pages: source "GitHub Actions", custom domain
`mobamanager.tr`, "Enforce HTTPS" on.

The origin is fixed in `astro.config.mjs` and in the workflow (not read from GitHub at build time), so canonical
URLs, hreflang, the sitemap and structured data always say `https://mobamanager.tr/...`. To test a build under a
sub-path, set `SITE_URL` and `BASE_PATH` yourself; every URL goes through `src/lib/url.ts`.

## Domain and DNS

`mobamanager.tr` (registrar: Bilhost). Records GitHub Pages needs:

| Type | Host | Value |
|---|---|---|
| A | `@` | `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` |
| AAAA (optional) | `@` | `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153` |
| CNAME | `www` | `hanxgames.github.io` |

No other A / AAAA / CNAME record may exist for `@` or `www` (parking records block the certificate). The apex is the
canonical host; GitHub redirects `www` to it. A `public/CNAME` file is not needed with Actions deployments.

`public/app-ads.txt` is a copy of the studio site's file: AdMob reads it from the host named in each store listing's
website field, so it must stay here if that field ever points at this domain.

## Search engines

Three files in `public/` prove ownership and must stay there:

- `google4b71788bd7c4a0a6.html`: Google Search Console, property `https://mobamanager.tr/` (HanX Games Google
  account). Deleting it un-verifies the property.
- `BingSiteAuth.xml`: Bing Webmaster Tools, site `https://mobamanager.tr/` (signed in with the same Google account).
- `849170c2a866895d7eb867e1c9db8603.txt`: the IndexNow key. After a deploy with new or changed pages, run
  `node scripts/indexnow.mjs` (whole sitemap) or `node scripts/indexnow.mjs /news/ /tr/news/` (some paths) so Bing
  and the other IndexNow engines fetch them without waiting for a crawl.

The sitemap is `https://mobamanager.tr/sitemap.xml` (also named in `robots.txt`); it is submitted in Search Console
and in Bing Webmaster Tools.

## New Year draw (/gift/)

A temporary page for the draw on 30 December 2026: 10 players win Moba Manager Pro. `src/pages/[...lang]/gift.astro`, copy in
`gift.json`, script `src/scripts/gift.js`, styles `src/styles/gift.css`, art `src/assets/gift`, share image `public/og/gift.jpg`.
The page only reads a public list (names, countdown, winners) from the draw server, every 60 s; do not poll faster. The
server and its notes live in the game's private repository. The page is not in the nav or the sitemap.

Test states, only on localhost: `?demo=1`, `kura` (draw after 10 s), `bitti`, `uzun`, `uzunbitti`, `bos`, `yakinda`, `bekle`,
`kopuk`, `kesinti`, `kisi&n=5`.

## Translating

English (`src/i18n/en/*.json`) is the source. Each other language mirrors it file by file.

- `node scripts/check-i18n.mjs [lang ...]` compares a language with English: missing or extra keys, array lengths,
  `{placeholders}`, `[text](key)` link keys and `**bold**` markers. Run it after every translation change.
- `python scripts/term-lookup.py "<English or Turkish term>" <lang>` prints how the game itself says a term in that
  language (it reads the game repo's `data/i18n`, default `../mobanew`). Site copy uses the game's own words.
- `{gameFull}` is filled with the store name of the page's language (`FULL_NAMES` in `src/config/site.ts`), so each
  language says what its App Store / Google Play page says. `{game}` is always "Moba Manager".
- Meta descriptions longer than about 158 characters are cut at a word boundary by the head component.

## Rights

© 2026 HanX Games. All rights reserved. This repository is public only because it is served by GitHub Pages. The
code, texts, artwork, screenshots and 3D models of Moba Manager are not licensed for reuse; press and creators may
use the files on the press kit page to cover the game.
