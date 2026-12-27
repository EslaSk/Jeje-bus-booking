import { en, type MessageKey, type Messages } from "./messages/en";
import { ha } from "./messages/ha";
import { ig } from "./messages/ig";
import { pcm } from "./messages/pcm";
import { yo } from "./messages/yo";

/**
 * The languages Jeje speaks. English is the default and the fallback; the
 * others are drafts until a native speaker has reviewed them.
 */
export const LOCALES = [
  { code: "en", name: "English", htmlLang: "en-NG" },
  { code: "pcm", name: "Naijá (Pidgin)", htmlLang: "pcm" },
  { code: "yo", name: "Yorùbá", htmlLang: "yo" },
  { code: "ha", name: "Hausa", htmlLang: "ha" },
  { code: "ig", name: "Igbo", htmlLang: "ig" },
] as const;

export type Locale = (typeof LOCALES)[number]["code"];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "jeje-lang";

export const MESSAGES: Record<Locale, Messages> = { en, pcm, yo, ha, ig };

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && LOCALES.some((l) => l.code === value);
}

export function htmlLang(locale: Locale): string {
  return LOCALES.find((l) => l.code === locale)!.htmlLang;
}

/**
 * The visitor's language: their saved choice, else the first Nigerian language
 * their browser asks for, else English.
 */
export function pickLocale(cookieValue: string | undefined, acceptLanguage: string | null | undefined): Locale {
  if (isLocale(cookieValue)) return cookieValue;
  const wanted = (acceptLanguage ?? "")
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().toLowerCase().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { base: tag.split("-")[0], q: q ? Number(q.slice(2)) : 1 };
    })
    .filter((w) => w.base && !Number.isNaN(w.q) && w.q > 0)
    .sort((a, b) => b.q - a.q);
  for (const w of wanted) {
    if (w.base === "en") return "en";
    if (isLocale(w.base)) return w.base;
  }
  return DEFAULT_LOCALE;
}

/** A message in the given language, with {name} placeholders filled in. Falls back to English. */
export function translate(locale: Locale, key: MessageKey, vars: Record<string, string | number> = {}): string {
  const template = MESSAGES[locale]?.[key] || en[key];
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export type { MessageKey, Messages };
