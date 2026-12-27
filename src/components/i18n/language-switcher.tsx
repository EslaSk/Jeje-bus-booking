import { setLanguage } from "@/app/language-actions";
import { htmlLang, LOCALES, translate } from "@/lib/i18n/locales";
import { getLocale } from "@/lib/i18n/server";
import { AutoSubmitSelect, HtmlLang } from "./language-client";

/** A plain form, so it works before JavaScript; with JavaScript, choosing a language applies it at once. */
export async function LanguageSwitcher() {
  const locale = await getLocale();
  const t = (k: Parameters<typeof translate>[1]) => translate(locale, k);
  return (
    <form action={setLanguage} className="flex flex-wrap items-center gap-2" data-testid="language-switcher">
      <HtmlLang lang={htmlLang(locale)} />
      <label htmlFor="site-language" className="text-mist-400">
        {t("lang.label")}
      </label>
      <AutoSubmitSelect id="site-language" name="lang" defaultValue={locale} className="field w-auto py-1.5 text-sm">
        {LOCALES.map((l) => (
          <option key={l.code} value={l.code} lang={l.htmlLang}>
            {l.name}
          </option>
        ))}
      </AutoSubmitSelect>
      <noscript>
        <button type="submit" className="btn-ghost px-3 py-1.5 text-sm">
          {t("lang.change")}
        </button>
      </noscript>
      {locale !== "en" && <span className="text-xs text-mist-500">{t("lang.partial")}</span>}
    </form>
  );
}
