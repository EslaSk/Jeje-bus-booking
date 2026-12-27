import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { startThread } from "@/app/account/support-actions";
import { NewThreadForm } from "@/components/support/support-forms";
import { requirePassenger } from "@/lib/auth/passenger";
import { MESSAGES } from "@/lib/auth/paths";
import { listAccountBookings } from "@/lib/bookings";
import { normalizeReferenceCode } from "@/lib/codes";
import { SUPPORT_TOPICS, type SupportTopic } from "@/lib/support/messages";
import { formatShortDate } from "@/lib/time";

export const metadata: Metadata = { title: "New message", robots: { index: false } };

export default function NewMessagePage(props: PageProps<"/account/messages/new">) {
  return (
    <main id="main" className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      <div>
        <Link href={MESSAGES} className="text-sm text-mist-400 hover:text-accent">
          ← Messages
        </Link>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">Write to customer care</h1>
      </div>
      <div className="card p-5 sm:p-6">
        <Suspense fallback={<div className="skeleton h-80" />}>
          <NewMessage searchParams={props.searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function NewMessage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const profile = await requirePassenger(`${MESSAGES}/new`);
  const [params, bookings] = await Promise.all([searchParams, listAccountBookings(profile.userId)]);
  const topic = typeof params.topic === "string" && (SUPPORT_TOPICS as readonly string[]).includes(params.topic) ? (params.topic as SupportTopic) : undefined;
  const booking = typeof params.booking === "string" ? (normalizeReferenceCode(params.booking) ?? undefined) : undefined;
  return (
    <NewThreadForm
      action={startThread}
      initial={{ topic, bookingReference: booking }}
      bookings={bookings.slice(0, 30).map((b) => ({
        reference: b.reference,
        label: `${b.reference} · ${b.origin} → ${b.destination}, ${formatShortDate(b.departureAt)}`,
      }))}
    />
  );
}
