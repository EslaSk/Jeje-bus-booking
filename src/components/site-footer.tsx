import Link from "next/link";
import { Suspense } from "react";
import { LanguageSwitcher } from "./i18n/language-switcher";
import { T } from "./i18n/t";

const LINK = "text-mist-100/85 underline-offset-4 hover:text-accent-bright hover:underline";

export function SiteFooter() {
  return (
    <footer className="no-print rainbow-rule mt-16 bg-navy-footer">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-mist-300 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p>
            <T k="footer.tagline" />{" "}
            <Link href="/help" className={LINK}>
              <T k="footer.help" />
            </Link>
            {" · "}
            <Link href="/terms" className={LINK}>
              Terms
            </Link>
            {" · "}
            <Link href="/privacy" className={LINK}>
              Privacy
            </Link>
            {" · "}
            <Link href="/about" className={LINK}>
              About
            </Link>
            {" · "}
            <Link href="/faq" className={LINK}>
              FAQ
            </Link>
            {" · "}
            <Link href="/reviews" className={LINK}>
              Reviews
            </Link>
            {" · "}
            <Link href="/charter" className={LINK}>
              <T k="footer.hireBus" />
            </Link>
            {" · "}
            <Link href="/prestige" className={LINK}>
              Prestige
            </Link>
            {" · "}
            <Link href="/business" className={LINK}>
              Jeje Business
            </Link>
            {" · "}
            <Link href="/express/track" className={LINK}>
              <T k="footer.track" />
            </Link>
          </p>
          <Suspense fallback={<span className="h-9" aria-hidden="true" />}>
            <LanguageSwitcher />
          </Suspense>
        </div>
        <p>
          <T k="footer.demo" />
        </p>
      </div>
    </footer>
  );
}
