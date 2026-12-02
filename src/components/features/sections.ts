/**
 * The features page, section by section: anchor id, copy key (src/i18n/<lang>/features.json `sections.<key>`) and the
 * pictures. Real in-game screens are used wherever one exists (src/assets/game/screens/<lang>/<scene>.jpg); in-game
 * background art stands in where no screen was captured. The contract screen ("signing") is left out on purpose: it
 * shows wages next to a player, which the store rules keep out of promotional art.
 *
 * Ids are linked from elsewhere: the home page's feature rows point at #draft, #tactics, #matches, #transfers and
 * #online-league. Keep them.
 */
import type { PageKey } from '~/config/pages';
import type { Scene } from '~/lib/game';

export type Media =
  /** In-game screen, per language with English fallback. `alt` names the alt key in the section copy. */
  | { scene: Scene; alt?: 'imageAlt' | 'image2Alt' }
  /** In-game art under src/assets/game. */
  | { art: string; alt?: 'imageAlt' | 'image2Alt' }
  /** A champion's key art (alt built from the champion's name and title). */
  | { champion: string; alt?: 'imageAlt' };

export interface FeatureSection {
  key:
    | 'draft'
    | 'tactics'
    | 'matches'
    | 'career'
    | 'transfers'
    | 'academy'
    | 'board'
    | 'awards'
    | 'scenarios'
    | 'rules'
    | 'practice'
    | 'online'
    | 'cloud'
    | 'pricing';
  id: string;
  /** `row`: picture beside text. `scenarios`: the five scenario cards. `panel`: text only, two panels side by side. */
  layout: 'row' | 'scenarios' | 'panel';
  media?: Media[];
  /** Transparent trophy art laid over the picture (path under src/assets/game). */
  trophy?: string;
  /** Show the three season trophies under the picture. */
  trophies?: boolean;
  /** Page the section's `link` text points to. */
  link?: PageKey;
}

export const FEATURE_SECTIONS: FeatureSection[] = [
  { key: 'draft', id: 'draft', layout: 'row', media: [{ scene: 'draft' }], link: 'champions' },
  { key: 'tactics', id: 'tactics', layout: 'row', media: [{ scene: 'plan' }, { scene: 'drawer', alt: 'image2Alt' }] },
  { key: 'matches', id: 'matches', layout: 'row', media: [{ scene: 'fight' }] },
  { key: 'career', id: 'career', layout: 'row', media: [{ scene: 'trophy' }], trophies: true },
  // The club hub (Transfers menu, deadline-day ticker, budget) stands in for the contract screen.
  { key: 'transfers', id: 'transfers', layout: 'row', media: [{ scene: 'hub' }] },
  { key: 'academy', id: 'academy', layout: 'row', media: [{ art: 'bg/scenario-academy.jpg' }] },
  { key: 'board', id: 'board', layout: 'row', media: [{ scene: 'social' }, { art: 'bg/press-room.jpg', alt: 'image2Alt' }] },
  { key: 'awards', id: 'awards', layout: 'row', media: [{ art: 'bg/awards-stage.jpg' }], trophy: 'trophy/awards.png' },
  { key: 'scenarios', id: 'scenarios', layout: 'scenarios' },
  { key: 'rules', id: 'career-rules', layout: 'row', media: [{ art: 'bg/season-trophy.jpg' }] },
  { key: 'practice', id: 'practice-arena', layout: 'row', media: [{ champion: 'valtiero' }], link: 'champions' },
  { key: 'online', id: 'online-league', layout: 'row', media: [{ art: 'bg/zenith-arena.jpg' }], link: 'onlineLeague' },
  { key: 'cloud', id: 'cloud-save', layout: 'panel' },
  { key: 'pricing', id: 'pricing', layout: 'panel' },
];

/** Scenario cards in the game's order: copy key and art. */
export const SCENARIOS = [
  { key: 'greatEscape', art: 'bg/scenario-great-escape.jpg', seasons: 1, free: true },
  { key: 'rockBottom', art: 'bg/scenario-rock-bottom.jpg', seasons: 4, free: false },
  { key: 'academy', art: 'bg/scenario-academy.jpg', seasons: 3, free: false },
  { key: 'fallenGiant', art: 'bg/scenario-fallen-giant.jpg', seasons: 1, free: false },
  { key: 'crown', art: 'bg/scenario-crown.jpg', seasons: 1, free: false },
] as const;

/** Season trophies shown under the career section's picture. */
export const SEASON_TROPHIES = [
  { key: 'apex', art: 'trophy/apex-league.png' },
  { key: 'continental', art: 'trophy/continental-cup.png' },
  { key: 'zenith', art: 'trophy/zenith-championship.png' },
] as const;
