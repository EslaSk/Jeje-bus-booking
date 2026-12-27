import { cookies, headers } from "next/headers";
import { cache } from "react";
import { LOCALE_COOKIE, pickLocale, translate, type Locale, type MessageKey } from "./locales";

/** The visitor's language for this request. Reads cookies, so call it inside a Suspense boundary. */
export const getLocale = cache(async (): Promise<Locale> => {
  const [jar, h] = await Promise.all([cookies(), headers()]);
  return pickLocale(jar.get(LOCALE_COOKIE)?.value, h.get("accept-language"));
});

/** A translator bound to this request's language. */
export async function getT(): Promise<{ locale: Locale; t: (key: MessageKey) => string }> {
  const locale = await getLocale();
  return { locale, t: (key) => translate(locale, key) };
}
