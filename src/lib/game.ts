/**
 * Read access to the data lane's output: src/data/game/*.json and src/assets/game/** (see the shared contract).
 * Nothing here writes there. Lookups return undefined when a file is missing, and `need*` variants fail the build
 * with a message that names the missing file.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { ImageMetadata } from 'astro';
import sharp from 'sharp';
import { COUNTS } from '~/config/site';
import { DEFAULT_LANG, type Lang } from '~/i18n';

/* ---------- data ---------- */

export type Localized = Partial<Record<Lang, string>> & { en: string };

export interface Champion {
  id: string;
  slug: string;
  name: string;
  order: number;
  role: string;
  roles: string[];
  class: string;
  curve: string;
  color: string;
  melee: boolean;
  title: Localized;
  identity: Localized;
  passive: { name: Localized; desc: Localized };
  abilities: { key: string; ult: boolean; cooldown: number; name: Localized; desc: Localized }[];
  hasModel: boolean;
}

export interface ChampionData {
  generated: string;
  labels: {
    roles: Record<string, Localized>;
    classes: Record<string, Localized>;
    curves: Record<string, Localized>;
  };
  champions: Champion[];
}

export interface Release {
  id: string;
  date: string;
  android: string;
  ios: string;
  notes: Partial<Record<Lang, string[]>>;
}

const dataFiles = import.meta.glob<unknown>('/src/data/game/*.json', { eager: true, import: 'default' });

function dataFile<T>(name: string): T | undefined {
  return dataFiles[`/src/data/game/${name}`] as T | undefined;
}

export const championData = dataFile<ChampionData>('champions.json');
export const releaseData = dataFile<{ releases: Release[] }>('releases.json');

if (championData && championData.champions.length !== COUNTS.champions) {
  console.warn(
    `[site] champions.json has ${championData.champions.length} champions, src/config/site.ts says ${COUNTS.champions}. Update COUNTS.`,
  );
}

/** Champions in game order. Empty until the data lane has written champions.json. */
export function champions(): Champion[] {
  return championData ? [...championData.champions].sort((a, b) => a.order - b.order) : [];
}

export function championBySlug(slug: string): Champion | undefined {
  return championData?.champions.find((c) => c.slug === slug);
}

/** A localized field in `lang`, falling back to English. */
export function loc(field: Localized | undefined, lang: Lang): string {
  if (!field) return '';
  return field[lang] ?? field.en;
}

/** Label for a role / class / curve key in `lang` ("top" -> "Top"). */
export function label(kind: keyof ChampionData['labels'], key: string, lang: Lang): string {
  return loc(championData?.labels[kind]?.[key], lang) || key;
}

/* ---------- images ---------- */

const images = import.meta.glob<ImageMetadata>('/src/assets/game/**/*.{png,jpg,jpeg,webp,avif,svg}', {
  eager: true,
  import: 'default',
});

/** Image by path under src/assets/game, e.g. gameImage('brand/icon.png'). */
export function gameImage(path: string): ImageMetadata | undefined {
  return images[`/src/assets/game/${path}`];
}

/** Like gameImage, but a missing file fails the build with a clear message. */
export function needGameImage(path: string): ImageMetadata {
  const img = gameImage(path);
  if (!img) throw new Error(`Missing image src/assets/game/${path} (written by the data lane: tools/extract_game.py).`);
  return img;
}

export type Scene = 'fight' | 'draft' | 'hub' | 'plan' | 'social' | 'signing' | 'trophy' | 'drawer';

/** In-game screen for `lang`, falling back to the English capture. */
export function screen(scene: Scene, lang: Lang): ImageMetadata | undefined {
  return gameImage(`screens/${lang}/${scene}.jpg`) ?? gameImage(`screens/${DEFAULT_LANG}/${scene}.jpg`);
}

/** The six frames of one match (seq/01..06) for `lang`, falling back to English. */
export function matchSequence(lang: Lang): ImageMetadata[] {
  const pick = (l: Lang) =>
    ['01', '02', '03', '04', '05', '06'].map((n) => gameImage(`screens/${l}/seq/${n}.jpg`)).filter(Boolean) as ImageMetadata[];
  const own = pick(lang);
  return own.length === 6 ? own : pick(DEFAULT_LANG);
}

export type Store = 'app-store' | 'google-play';

/** Official store badge for `lang`, falling back to English. `path` is relative to src/assets/game. */
export function storeBadge(store: Store, lang: Lang): { img: ImageMetadata; path: string } | undefined {
  const exts = store === 'app-store' ? ['svg', 'png'] : ['png', 'svg'];
  for (const l of [lang, DEFAULT_LANG]) {
    for (const ext of exts) {
      const path = `badges/${store}-${l}.${ext}`;
      const img = gameImage(path);
      if (img) return { img, path };
    }
  }
  return undefined;
}

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const boxes = new Map<string, Promise<Box>>();

/**
 * The visible (non-transparent) area of an image under src/assets/game, in image pixels. Official badge PNGs carry
 * different amounts of transparent padding per language; cropping to this box makes every badge the same height.
 */
export function visibleBox(path: string, natural: { width: number; height: number }): Promise<Box> {
  if (path.endsWith('.svg')) return Promise.resolve({ left: 0, top: 0, ...natural });
  let box = boxes.get(path);
  if (!box) {
    box = sharp(join(process.cwd(), 'src', 'assets', 'game', path))
      .trim({ threshold: 1 })
      .toBuffer({ resolveWithObject: true })
      .then(({ info }) => ({
        left: -(info.trimOffsetLeft ?? 0),
        top: -(info.trimOffsetTop ?? 0),
        width: info.width,
        height: info.height,
      }));
    boxes.set(path, box);
  }
  return box;
}

export function championPortrait(slug: string): ImageMetadata | undefined {
  return gameImage(`champions/${slug}/portrait.webp`);
}

export function championArt(slug: string): ImageMetadata | undefined {
  return gameImage(`champions/${slug}/art.jpg`);
}

export function cutout(name: string): ImageMetadata | undefined {
  return gameImage(`cut/${name}.webp`);
}

export function sky(name: 'dawn' | 'sunset' | 'twilight' | 'night'): ImageMetadata | undefined {
  return gameImage(`bg/${name}.webp`);
}

/**
 * Share image path for `lang` (relative to the base): public/og/<lang>.jpg, or the English one. Checked on disk at
 * build time because files in public/ cannot be imported.
 */
export function ogImagePath(lang: Lang): string | undefined {
  for (const l of [lang, DEFAULT_LANG]) {
    if (existsSync(join(process.cwd(), 'public', 'og', `${l}.jpg`))) return `og/${l}.jpg`;
  }
  return undefined;
}
