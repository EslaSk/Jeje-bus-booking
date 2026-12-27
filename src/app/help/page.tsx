import type { Metadata } from "next";
import Link from "next/link";
import { BagIcon } from "@/components/icons";
import { ContactOptions } from "@/components/support/contact-options";
import { MESSAGES } from "@/lib/auth/paths";
import { T } from "@/components/i18n/t";

export const metadata: Metadata = {
  title: "Help and contact",
  description: "Answers to common questions about Jeje bookings, payments, refunds, and lost property, and how to reach customer care.",
};

const FAQ: { q: string; a: React.ReactNode }[] = [
  {
    q: "How do I board?",
    a: "Arrive at the terminal 30 minutes before departure. Show the QR code on your boarding pass (on your phone or printed) and the ID you registered with: your NIN slip, or your passport if you are not Nigerian. Each seat has its own pass.",
  },
  {
    q: "Can I cancel? How much do I get back?",
    a: (
      <>
        Yes, from <Link href="/account" className="text-accent underline-offset-4 hover:underline">your account</Link>, up to departure. You get 100% back
        if you cancel 24 hours or more before, 80% up to 2 hours before, and 50% after that. You can cancel some seats and keep the rest.
      </>
    ),
  },
  {
    q: "Is my payment real?",
    a: "No. Jeje is a portfolio demo: card, bank transfer, OPay, and crypto checkouts are simulated, and no money is taken. Never enter real card details.",
  },
  {
    q: "How do loyalty discounts work?",
    a: "Every paid trip earns points (1 point per ₦100). After 5 trips you reach Silver (10% off), then Gold (15%) and Platinum (20%) as you earn points in your loyalty year. Loyalty and promo codes together never take more than 20% off.",
  },
  {
    q: "My trip is delayed. Where do I check?",
    a: "Updates from the terminal show on your boarding pass page and in your account, and we email you when a departure is delayed.",
  },
  {
    q: "Can I change my seat or trip?",
    a: "Cancel the seats you don't need (the refund rules above apply) and book the new ones. For anything else, send us a message.",
  },
  {
    q: "What can I bring?",
    a: "One bag in the hold and a small bag on your lap or under the seat. Ask at the terminal before bringing anything large, fragile, or alive. Never carry anything dangerous or illegal.",
  },
];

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

      <section aria-labelledby="faq-title" className="space-y-3">
        <h2 id="faq-title" className="font-display text-xl font-semibold">
          Common questions
        </h2>
        <div className="space-y-2">
          {FAQ.map((f) => (
            <details key={f.q} className="card group p-0 open:border-accent/30">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 font-medium [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="text-mist-500 transition-transform group-open:rotate-45" aria-hidden="true">
                  +
                </span>
              </summary>
              <div className="px-5 pb-5 text-sm leading-relaxed text-mist-300">{f.a}</div>
            </details>
          ))}
        </div>
      </section>
    </main>
  );
}
