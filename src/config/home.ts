/**
 * Which game art each home section shows. Copy lives in src/i18n/<lang>/home.json; this file only picks pictures.
 * Champions are referenced by slug (src/data/game/champions.json), screens by scene (src/assets/game/screens/<lang>/).
 */
import type { Scene } from '~/lib/game';

export interface FeatureRow {
  /** Key under features.rows in home.json. */
  key: 'draft' | 'tactics' | 'broadcast' | 'transfers' | 'online';
  /** Section id (anchor target, also used by the nav until the dedicated page exists). */
  id: string;
  /** In-game screen shown in the gold frame... */
  scene?: Scene;
  /** ...or, where no screen exists, a piece of in-game background art (path under src/assets/game). */
  art?: string;
  /** Fragment on the features page this row links to. */
  more: string;
}

export const HOME = {
  /** Champion cut-out breaking the phone frame in the hero. */
  heroCutout: 'fenrik',
  /** Screens cycling in the hero phone, in order. The first one is the LCP image. */
  heroScreens: ['fight', 'draft', 'hub', 'plan'] as Scene[],
  /** Portraits in the hero's "Your pick" card. */
  heroPicks: ['fenrik', 'cardina', 'rivet'],

  featureRows: [
    { key: 'draft', id: 'draft', scene: 'draft', more: 'draft' },
    { key: 'tactics', id: 'tactics', scene: 'drawer', more: 'tactics' },
    { key: 'broadcast', id: 'broadcast', scene: 'fight', more: 'matches' },
    // The contract screen shows wages next to a player, which the store rules keep out of promo art; the club hub
    // (budget, morale, Transfers menu) stands in for the transfer market.
    { key: 'transfers', id: 'transfers', scene: 'hub', more: 'transfers' },
    // No Online League capture exists among the extracted scenes yet; in-game arena art stands in.
    { key: 'online', id: 'online-league', art: 'bg/zenith-arena.jpg', more: 'online-league' },
  ] satisfies FeatureRow[],

  /** Portraits in the draft row's cards: three banned champions and one counter pick. */
  draftBans: ['ophira', 'kirra', 'corvane'],
  draftCounter: 'valtiero',

  /** Eight varied champions for the home grid: every role, seven classes. */
  featuredChampions: ['torvak', 'cardina', 'nyxa', 'cervina', 'vega', 'zarina', 'lumen', 'aegra'],

  /** Trophy art beside the career path's last step (path under src/assets/game). */
  careerTrophy: 'trophy/zenith-championship.png',
} as const;
