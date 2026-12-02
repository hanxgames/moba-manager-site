/**
 * The eight site languages. English is the default and lives at the site root; the others live under /<code>/.
 * Order here is the order of every language list on the site.
 */
export const LANGS = ['en', 'tr', 'id', 'pt', 'es', 'vi', 'de', 'fr'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'en';

interface LangMeta {
  /** Value for hreflang and <html lang>. */
  hreflang: string;
  /** Open Graph locale. */
  ogLocale: string;
  /** Name of the language in itself, for the language switch. */
  native: string;
  /** Locale passed to Intl formatters (dates, numbers). */
  intl: string;
}

export const LANG_META: Record<Lang, LangMeta> = {
  en: { hreflang: 'en', ogLocale: 'en_US', native: 'English', intl: 'en-US' },
  tr: { hreflang: 'tr', ogLocale: 'tr_TR', native: 'Türkçe', intl: 'tr-TR' },
  id: { hreflang: 'id', ogLocale: 'id_ID', native: 'Bahasa Indonesia', intl: 'id-ID' },
  pt: { hreflang: 'pt-BR', ogLocale: 'pt_BR', native: 'Português (Brasil)', intl: 'pt-BR' },
  es: { hreflang: 'es', ogLocale: 'es_LA', native: 'Español', intl: 'es-419' },
  vi: { hreflang: 'vi', ogLocale: 'vi_VN', native: 'Tiếng Việt', intl: 'vi-VN' },
  de: { hreflang: 'de', ogLocale: 'de_DE', native: 'Deutsch', intl: 'de-DE' },
  fr: { hreflang: 'fr', ogLocale: 'fr_FR', native: 'Français', intl: 'fr-FR' },
};

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && (LANGS as readonly string[]).includes(value);
}
