import type { Metadata } from "next";
import Link from "next/link";
import { BagIcon } from "@/components/icons";
import { ContactOptions } from "@/components/support/contact-options";
import { MESSAGES } from "@/lib/auth/paths";
import { T } from "@/components/i18n/t";
import { FaqEntry } from "@/components/faq/faq-browser";
import { TOP_FAQ } from "@/lib/faq";

export const metadata: Metadata = {
  title: "Help and contact",
  description: "Answers to common questions about Jeje bookings, payments, refunds, and lost property, and how to reach customer care.",
};

export default function HelpPage() {
  return (
    <main id="main" className="mx-auto max-w-5xl space-y-10 px-4 py-8 sm:px-6 sm:py-12">
      <header className="max-w-2xl space-y-2">
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          <T k="help.title" />
        </h1>
        <p className="text-mist-300">Questions about a trip, a refund, or something you left behind? Here is how to reach us.</p>
      </header>

      <section aria-labelledby="contact-title" className="space-y-3">
        <h2 id="contact-title" className="font-display text-xl font-semibold">
          Talk to customer care
        </h2>
        <ContactOptions />
      </section>

      <section aria-labelledby="lost-title" className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-held/10 text-held">
            <BagIcon className="size-6" />
          </span>
          <div className="space-y-1">
            <h2 id="lost-title" className="font-display text-lg font-semibold">
              Lost and found
            </h2>
            <p className="text-sm text-mist-300">
              Left something on a bus? Tell us the trip, your seat, and what the item looks like. Crews hand found items to the arrival terminal, and
              we keep them for 30 days.
            </p>
          </div>
        </div>
        <Link href={`${MESSAGES}/new?topic=lost_item`} className="btn-primary shrink-0 px-4 py-2 text-sm">
          Report lost property
        </Link>
      </section>

      <section aria-labelledby="faq-title" className="band-light space-y-3 py-10">
        <h2 id="faq-title" className="font-display text-xl font-semibold">
          Common questions
        </h2>
        <div className="space-y-2">
          {TOP_FAQ.map((f) => (
            <FaqEntry key={f.id} item={f} />
          ))}
        </div>
        <Link href="/faq" className="inline-block text-sm text-accent underline-offset-4 hover:underline" data-testid="all-faq">
          See all questions →
        </Link>
      </section>
    </main>
  );
}
