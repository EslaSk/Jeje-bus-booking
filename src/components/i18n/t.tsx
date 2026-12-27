import { Suspense } from "react";
import { DEFAULT_LOCALE, htmlLang, translate, type MessageKey } from "@/lib/i18n/locales";
import { getLocale } from "@/lib/i18n/server";

/**
 * Translated text for server components. Streams in the visitor's language,
 * with English in the meantime, so pages stay prerendered. Text in another
 * language carries its own `lang` for screen readers.
 */
export function T({ k }: { k: MessageKey }) {
  return (
    <Suspense fallback={translate(DEFAULT_LOCALE, k)}>
      <Translated k={k} />
    </Suspense>
  );
}

async function Translated({ k }: { k: MessageKey }) {
  const locale = await getLocale();
  const text = translate(locale, k);
  return locale === DEFAULT_LOCALE ? text : <span lang={htmlLang(locale)}>{text}</span>;
}
