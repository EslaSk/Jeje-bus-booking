import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { StatusPill } from "@/components/support/thread-view";
import { requirePassenger } from "@/lib/auth/passenger";
import { ACCOUNT, MESSAGES } from "@/lib/auth/paths";
import { listMyThreads } from "@/lib/support/data";
import { hasUnreadReply, STATUS_LABELS, TOPIC_LABELS } from "@/lib/support/messages";
import { formatShortDate } from "@/lib/time";

export const metadata: Metadata = { title: "Messages", robots: { index: false } };

export default function MessagesPage() {
  return (
    <main id="main" className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href={ACCOUNT} className="text-sm text-mist-400 hover:text-accent">
            ← My account
          </Link>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">Messages</h1>
          <p className="mt-1 text-sm text-mist-400">Write to Jeje customer care. We reply here and by email.</p>
        </div>
        <Link href={`${MESSAGES}/new`} className="btn-primary px-4 py-2 text-sm">
          New message
        </Link>
      </div>
      <Suspense fallback={<div className="skeleton h-48" />}>
        <Threads />
      </Suspense>
      <p className="text-sm text-mist-400">
        Need help faster? See <Link href="/help" className="text-accent underline-offset-4 hover:underline">Help and contact</Link> for phone and WhatsApp.
      </p>
    </main>
  );
}

async function Threads() {
  await requirePassenger(MESSAGES);
  const threads = await listMyThreads();
  if (!threads.length) {
    return (
      <div className="card p-6 text-sm text-mist-300">
        No messages yet. Questions about a trip, a refund, or something you left on the bus? Send us a message.
      </div>
    );
  }
  return (
    <ul className="space-y-2.5" data-testid="thread-list">
      {threads.map((t) => {
        const unread = hasUnreadReply(t);
        return (
          <li key={t.id}>
            <Link href={`${MESSAGES}/${t.id}`} className="card flex items-center justify-between gap-3 p-4 transition-colors hover:border-accent/40">
              <div className="min-w-0">
                <p className="truncate font-medium">
                  {unread && <span className="mr-2 inline-block size-2 rounded-full bg-accent align-middle" aria-label="New reply" />}
                  {t.subject}
                </p>
                <p className="text-xs text-mist-400">
                  {TOPIC_LABELS[t.topic]}
                  {t.bookingReference ? ` · ${t.bookingReference}` : ""} · {formatShortDate(t.lastMessageAt)}
                </p>
              </div>
              <StatusPill status={t.status} label={STATUS_LABELS[t.status]} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
