/**
 * Press kit downloads.
 *
 * The page shows a thumbnail of each file through the image pipeline (from src/assets/game) and links to a full-size
 * copy under public/press/, which is served as is. The copies were taken from src/assets/game; when the data lane
 * regenerates the art, copy them again (the build warns when a copy no longer matches its source):
 *
 *   cp src/assets/game/<src> public/press/<file>      for every entry below
 */
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { ImageMetadata } from 'astro';
import { gameImage } from '~/lib/game';
import { withBase } from '~/lib/url';

export interface PressFile {
  /** Copy key (labels and alt text live in press.json). */
  key: string;
  /** Source under src/assets/game. */
  src: string;
  /** File name under public/press/. */
  file: string;
}

export const PRESS_LOGOS: PressFile[] = [
  { key: 'wordmark', src: 'brand/wordmark.png', file: 'moba-manager-logo.png' },
  { key: 'icon', src: 'brand/icon.png', file: 'moba-manager-app-icon.png' },
  { key: 'hanxWhite', src: 'brand/hanx-white.svg', file: 'hanx-games-logo-white.svg' },
  { key: 'hanxBlack', src: 'brand/hanx-black.svg', file: 'hanx-games-logo-black.svg' },
];

/**
 * Eight English screens. The contract-signing screen is left out on purpose: it shows a wage next to a player, which
 * the store rules keep out of promotional art. One match frame from the slideshow set (1280x720) takes its place.
 */
export const PRESS_SCREENS: PressFile[] = [
  { key: 'fight', src: 'screens/en/fight.jpg', file: 'moba-manager-screenshot-1-match.jpg' },
  { key: 'drawer', src: 'screens/en/drawer.jpg', file: 'moba-manager-screenshot-2-manager-decisions.jpg' },
  { key: 'draft', src: 'screens/en/draft.jpg', file: 'moba-manager-screenshot-3-draft.jpg' },
  { key: 'plan', src: 'screens/en/plan.jpg', file: 'moba-manager-screenshot-4-game-plan.jpg' },
  { key: 'hub', src: 'screens/en/hub.jpg', file: 'moba-manager-screenshot-5-club-hub.jpg' },
  { key: 'social', src: 'screens/en/social.jpg', file: 'moba-manager-screenshot-6-social.jpg' },
  { key: 'trophy', src: 'screens/en/trophy.jpg', file: 'moba-manager-screenshot-7-trophy.jpg' },
  { key: 'moment', src: 'screens/en/seq/05.jpg', file: 'moba-manager-screenshot-8-key-moment.jpg' },
];

/** Four champion key arts, one each from top, jungle, mid and the bot lane. `key` is the champion slug. */
export const PRESS_ART: PressFile[] = ['torvak', 'nyxa', 'vega', 'zarina'].map((slug) => ({
  key: slug,
  src: `champions/${slug}/art.jpg`,
  file: `moba-manager-key-art-${slug}.jpg`,
}));

export interface ResolvedPressFile extends PressFile {
  thumb: ImageMetadata;
  href: string;
  bytes: number;
  type: string;
  width: number;
  height: number;
}

const root = process.cwd();
const warned = new Set<string>();

/** Thumbnail, link and file facts for one entry. A missing source or copy fails the build. */
export function resolvePressFile(entry: PressFile): ResolvedPressFile {
  const thumb = gameImage(entry.src);
  if (!thumb) throw new Error(`Press kit: missing src/assets/game/${entry.src}.`);
  const copy = join(root, 'public', 'press', entry.file);
  if (!existsSync(copy)) {
    throw new Error(`Press kit: missing public/press/${entry.file}. Copy it from src/assets/game/${entry.src}.`);
  }
  const bytes = statSync(copy).size;
  const source = join(root, 'src', 'assets', 'game', entry.src);
  if (existsSync(source) && statSync(source).size !== bytes && !warned.has(entry.file)) {
    warned.add(entry.file);
    console.warn(`[press] public/press/${entry.file} differs from src/assets/game/${entry.src}; copy it again.`);
  }
  const ext = entry.file.split('.').pop()!.toLowerCase();
  return {
    ...entry,
    thumb,
    href: withBase(`press/${entry.file}`),
    bytes,
    type: ext === 'jpg' ? 'JPG' : ext.toUpperCase(),
    width: thumb.width,
    height: thumb.height,
  };
}

/** "881 KB" / "1.4 MB". */
export function fileSize(bytes: number, intl: string): string {
  const nf = (n: number, digits: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: digits }).format(n);
  return bytes >= 1024 * 1024 ? `${nf(bytes / (1024 * 1024), 1)} MB` : `${nf(Math.round(bytes / 1024), 0)} KB`;
}
