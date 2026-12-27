"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { CheckIcon } from "@/components/icons";

/**
 * Shown the moment a payment is confirmed: the reference and each ticket,
 * then it moves on to the confirmation page. Rendered by the checkout and by
 * the payment page itself (when the server re-renders it after payment).
 */
export function PaymentSuccess({
  reference,
  seats = [],
  items,
  href,
  note = "Opening your tickets…",
  delayMs = 1600,
}: {
  reference: string;
  seats?: { seatNumber: string; ticketNumber: string }[];
  /** Instead of seats (e.g. a parcel): label and code chips. */
  items?: { label: string; code: string }[];
  href?: string;
  note?: string;
  delayMs?: number;
}) {
  const router = useRouter();
  const target = href ?? `/bookings/${reference}`;
  const chips = items ?? seats.map((s) => ({ label: `Seat ${s.seatNumber}`, code: s.ticketNumber }));

  useEffect(() => {
    const id = window.setTimeout(() => router.push(target), delayMs);
    return () => window.clearTimeout(id);
  }, [delayMs, target, router]);

  return (
    <section className="card p-6 text-center sm:p-8" role="status" aria-live="polite" data-testid="payment-success">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-accent/15 text-accent shadow-glow-sm motion-safe:animate-fade-in">
        <CheckIcon className="size-7" />
      </span>
      <h2 className="mt-4 font-display text-2xl font-semibold">Payment successful</h2>
      <p className="mt-2 text-mist-300">
        {items ? "Parcel code" : "Booking reference"} <span className="font-mono font-semibold text-mist-100">{reference}</span>
      </p>
      <ul className="mt-4 flex flex-wrap justify-center gap-2" aria-label="Your tickets">
        {chips.map((s) => (
          <li key={s.code} className="rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-sm">
            <span className="font-semibold text-accent">{s.label}</span> <span className="font-mono text-mist-300">{s.code}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-mist-400">{note}</p>
      <Link href={target} className="btn-primary mt-4">
        {items ? "View details" : "View your tickets"}
      </Link>
    </section>
  );
}
