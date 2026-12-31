import type { Metadata } from "next";
import Link from "next/link";
import { FaqBrowser } from "@/components/faq/faq-browser";
import { faqJsonLd } from "@/lib/faq";

export const metadata: Metadata = {
  title: "Frequently asked questions",
  description: "Answers about booking seats, boarding, refunds, loyalty, Jeje Express parcels, charter and Prestige hire, and company travel.",
};

export default function FaqPage() {
  // JSON.stringify output with "<" escaped, so the answers can never close the script tag.
  const ld = JSON.stringify(faqJsonLd()).replace(/</g, "\\u003c");
  return (
    <main id="main" className="band-light mx-auto max-w-3xl space-y-8 px-4 py-10 sm:px-6 sm:py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />
      <header className="space-y-2">
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Frequently asked questions</h1>
        <p className="text-mist-300">
          Quick answers about travelling with Jeje. Can&apos;t find yours?{" "}
          <Link href="/help" className="text-accent underline-offset-4 hover:underline">
            Talk to customer care
          </Link>
          .
        </p>
      </header>
      <FaqBrowser />
    </main>
  );
}
