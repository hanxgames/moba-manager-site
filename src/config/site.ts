/**
 * Site constants: the one place for facts that copy, links and structured data share.
 *
 * Copy never repeats these values. JSON strings refer to them with placeholders ({champions}, {clubs}, ...; see
 * `copyVars` below and `fmt()` in src/i18n/index.ts), and components read the URLs from here.
 */

export const GAME = {
  /** Short name, used after the first mention on a page. */
  name: 'Moba Manager',
  /** Full English store name, used on the first mention of a page. */
  fullName: 'Moba Manager: Esports Coach',
  developer: 'HanX Games',
  /** Apple numeric app id (App Store, smart app banner). */
  appleAppId: '6823991266',
  /** Google Play package name. It is the id of an older app record, so it does not match the game's name. */
  androidPackage: 'com.hantro.blockblastmaster',
  /** First release per platform (ISO dates). */
  released: {
    android: '2026-10-20',
    ios: '2026-11-04',
  },
  /** Live versions and the day of the newest one; refresh together with src/data/game/releases.json. */
  liveVersion: {
    android: '2.1.2',
    ios: '1.1.2',
    date: '2026-12-03',
  },
} as const;

/**
 * The game's store name per site language (the exact App Store / Google Play titles). Copy uses {gameFull}; it is
 * filled with the name of the page's language, so a Turkish page says what the Turkish store page says.
 */
export const FULL_NAMES: Record<string, string> = {
  en: GAME.fullName,
  tr: 'Moba Manager: Espor Menajeri',
  id: 'Moba Manager: Manajer Esports',
  pt: 'Moba Manager: Coach de Esports',
  es: 'Moba Manager: Coach de Esports',
  vi: 'Moba Manager: Quản Lý Esports',
  de: 'Moba Manager: Esport-Coach',
  fr: 'Moba Manager : Coach Esport',
};

/** Full store name in `lang`; English when a language has none. */
export function fullName(lang: string): string {
  return FULL_NAMES[lang] ?? GAME.fullName;
}

/** Counts quoted in copy. Champion count is checked against src/data/game/champions.json at build time. */
export const COUNTS = {
  champions: 40,
  championsPerRole: 8,
  flexChampions: 13,
  roles: 5,
  clubs: 40,
  regions: 5,
  seasonsPerYear: 4,
  languages: 8,
  bansDefault: 3,
  bansOption: 5,
  viewingModes: 4,
  scenarios: 5,
} as const;

const PLAY_BASE = `https://play.google.com/store/apps/details?id=${GAME.androidPackage}`;
const APP_STORE_BASE = `https://apps.apple.com/app/id${GAME.appleAppId}`;

export const STORES = {
  /** Clean URLs, for structured data and anywhere a canonical store address is wanted. */
  appStore: APP_STORE_BASE,
  googlePlay: PLAY_BASE,
} as const;

/**
 * Google Play link that tells the Play Console the install came from this site.
 * `placement` (header, hero, download, ...) becomes utm_content so placements can be compared.
 */
export function googlePlayUrl(placement?: string): string {
  const referrer = new URLSearchParams({ utm_source: 'website', utm_medium: 'site' });
  if (placement) referrer.set('utm_content', placement);
  return `${PLAY_BASE}&referrer=${encodeURIComponent(referrer.toString())}`;
}

/** App Store link. Apple campaign links need a provider token we do not have, so this stays the clean URL. */
export function appStoreUrl(_placement?: string): string {
  return APP_STORE_BASE;
}

export const SOCIAL = {
  instagram: 'https://www.instagram.com/hanxgames/',
  tiktok: 'https://www.tiktok.com/@hanx.games',
  /** Indonesian TikTok account; shown instead of the main one on Indonesian pages. */
  tiktokId: 'https://www.tiktok.com/@mobamanager.id',
  reddit: 'https://www.reddit.com/r/MobaManager/',
  /** HanX Games Community server; permanent invite (no expiry), the same one the game's Community buttons open. */
  discord: 'https://discord.gg/hanxgames',
} as const;

export const CONTACT = {
  email: 'hanxdestek@gmail.com',
  privacy: 'https://hanxgames.github.io/moba-manager-privacy/',
} as const;

export const MEDIA = {
  /**
   * YouTube video id of the gameplay trailer. Empty: the "Watch a match" section shows the match slideshow only.
   * Set it (the 11-character id, not the URL) and the section becomes a click-to-load YouTube player.
   */
  trailerYouTubeId: '',
} as const;

/** New Year draw page (/gift/). The draw itself runs on a small server; the page only reads its public list. */
export const GIFT = {
  /** Discord channel that carries the announcement. */
  channel: 'moba-manager-news',
  /**
   * Invite made for that channel (never expires): members land on the announcement, others join first and land there.
   * Check a new one with https://discord.com/api/v10/invites/<code>: channel id 1583162569298804935.
   */
  channelInvite: 'https://discord.gg/94tByybdny',
  drawAt: '2026-12-30T18:00:00Z',
  /** The links to the page (floating chest, news box) disappear by themselves after this moment. */
  promoUntil: '2027-01-04T18:00:00Z',
} as const;

/** Brand colours used outside CSS (manifest, theme-color). Keep in sync with src/styles/global.css. */
export const BRAND = {
  themeColor: '#0b1433',
  backgroundColor: '#070b1f',
} as const;

/** Values every copy string may use as {placeholders}. */
export const copyVars: Record<string, string | number> = {
  game: GAME.name,
  gameFull: GAME.fullName,
  developer: GAME.developer,
  ...COUNTS,
};
