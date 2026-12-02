// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import pruneAssets from './integrations/prune-assets.mjs';
const PRUNE = process.env.NO_PRUNE ? [] : [pruneAssets()];

/*
 * Where the site lives.
 *
 * SITE_URL  origin only, no path. Default: the site's own domain.
 * BASE_PATH path the site is served under. "/" on its own domain; "/<repo>" to test a GitHub project-page build.
 *
 * The site is published at https://mobamanager.tr (apex; www redirects to it). The origin is fixed here rather than
 * read from GitHub Pages at build time, because Pages reports an http:// address for a custom domain until HTTPS is
 * enforced, and canonical URLs must never flip between the two.
 * Every internal URL is built by `src/lib/url.ts` from these two values; nothing else may hard-code a host or a path.
 */
const site = (process.env.SITE_URL || 'https://mobamanager.tr').replace(/\/+$/, '');
const rawBase = process.env.BASE_PATH ?? '/';
const base = `/${rawBase.replace(/^\/+|\/+$/g, '')}`.replace(/^\/$/, '') + '/';

/** Font subsets: Latin, Latin Extended (Turkish and others) and Vietnamese. */
const subsets = /** @type {[string, ...string[]]} */ (['latin', 'latin-ext', 'vietnamese']);

export default defineConfig({
  site,
  base,
  output: 'static',
  trailingSlash: 'always',
  build: {
    format: 'directory',
    assets: '_astro',
    inlineStylesheets: 'auto',
  },
  // Keep the pre-Astro-7 whitespace rule: one space between inline elements survives.
  compressHTML: true,
  integrations: PRUNE,
  devToolbar: { enabled: false },
  prefetch: false,
  image: {
    // Remote images are never used; every picture comes from src/assets/game.
    domains: [],
    // The only SVGs are our own brand files (HanX logo, store badges); the logo is rasterized for structured data.
    dangerouslyProcessSVG: true,
    service: {
      entrypoint: 'astro/assets/services/sharp',
      config: {
        jpeg: { mozjpeg: true },
        png: { compressionLevel: 9, effort: 8 },
        webp: { effort: 5 },
        avif: { effort: 4 },
      },
    },
  },
  fonts: [
    {
      // The game's headline face. Only the heavy italics are used.
      provider: fontProviders.npm({ remote: false }),
      name: 'Barlow Condensed',
      cssVariable: '--font-display',
      weights: [800, 900],
      styles: ['italic'],
      subsets,
      fallbacks: ['Arial Narrow', 'sans-serif'],
      options: { package: '@fontsource/barlow-condensed' },
    },
    {
      provider: fontProviders.npm({ remote: false }),
      name: 'Barlow',
      cssVariable: '--font-text',
      weights: [400, 600, 700],
      styles: ['normal'],
      subsets,
      fallbacks: ['Arial', 'sans-serif'],
      options: { package: '@fontsource/barlow' },
    },
  ],
});
