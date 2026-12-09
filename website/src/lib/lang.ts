// Shared by server and client: no fs here.
export const LANGS = [
  { code: "en", label: "English", htmlLang: "en" },
  { code: "hinglish", label: "Hinglish", htmlLang: "hi-Latn" },
  { code: "hi", label: "हिंदी", htmlLang: "hi" },
] as const;

export type Lang = (typeof LANGS)[number]["code"];
export const DEFAULT_LANG: Lang = "en";

export const isLang = (v: unknown): v is Lang => LANGS.some((l) => l.code === v);

/** `README.hi.md` → { base: "README", lang: "hi" }; files without a suffix are English. */
export function parseLang(fileName: string): { base: string; lang: Lang } {
  const m = /^(.*?)(?:\.(hinglish|hi))?\.md$/i.exec(fileName);
  if (!m) return { base: fileName, lang: DEFAULT_LANG };
  return { base: m[1], lang: (m[2]?.toLowerCase() as Lang) ?? DEFAULT_LANG };
}

type Translatable = { lang: Lang; translations: Partial<Record<Lang, string>> };

/** A page shows in a language if it's written in it, or it's English with no version in that language. */
export const inLang = (item: Translatable, lang: Lang) =>
  item.lang === lang || (item.lang === DEFAULT_LANG && !item.translations[lang]);
