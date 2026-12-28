import type { Metadata } from "next";
import Link from "next/link";
import { LegalDocument } from "@/components/legal/legal-document";
import { PRIVACY, TERMS_EFFECTIVE } from "@/lib/legal";

export const metadata: Metadata = { title: "Privacy Policy", description: "What personal data Jeje collects, why, who it is shared with, and your rights under the NDPA 2023." };

export default function Page() {
  return (
    <main id="main" className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
      <header className="space-y-2">
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Privacy Policy</h1>
        <p className="text-sm text-mist-400">
          Effective {TERMS_EFFECTIVE}. See also our{" "}
          <Link href="/terms" className="text-accent underline-offset-4 hover:underline">
            Terms and Conditions
          </Link>
          .
        </p>
      </header>
      <nav aria-label="Sections" className="card p-4">
        <ol className="grid gap-1 text-sm sm:grid-cols-2">
          {PRIVACY.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="text-mist-300 underline-offset-4 hover:text-accent hover:underline">
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <LegalDocument sections={PRIVACY} />
    </main>
  );
}
