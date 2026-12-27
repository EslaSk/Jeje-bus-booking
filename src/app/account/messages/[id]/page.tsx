import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { closeThread, replyToThread } from "@/app/account/support-actions";
import { ReplyForm } from "@/components/support/support-forms";
import { StatusPill, ThreadMessages } from "@/components/support/thread-view";
import { requirePassenger } from "@/lib/auth/passenger";
import { MESSAGES } from "@/lib/auth/paths";
import { getThread, markThreadSeen } from "@/lib/support/data";
import { STATUS_LABELS, TOPIC_LABELS } from "@/lib/support/messages";
import { isUuid } from "@/lib/trips";

export const metadata: Metadata = { title: "Conversation", robots: { index: false } };

export default function ThreadPage(props: PageProps<"/account/messages/[id]">) {
  return (
    <main id="main" className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      <Link href={MESSAGES} className="text-sm text-mist-400 hover:text-accent">
        ← Messages
      </Link>
      <Suspense fallback={<div className="skeleton h-96" />}>
        <Thread params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function Thread({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  await requirePassenger(`${MESSAGES}/${id}`);
  if (!isUuid(id)) notFound();
  const [data, query] = await Promise.all([getThread(id), searchParams]);
  if (!data) notFound();
  const { thread, messages } = data;
  await markThreadSeen(id);

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-2xl font-semibold tracking-tight">{thread.subject}</h1>
          <StatusPill status={thread.status} label={STATUS_LABELS[thread.status]} />
        </div>
        <p className="text-sm text-mist-400">
          {TOPIC_LABELS[thread.topic]}
          {thread.bookingReference && (
            <>
              {" · "}
              <Link href={`/bookings/${thread.bookingReference}`} className="text-accent underline-offset-4 hover:underline">
                {thread.bookingReference}
              </Link>
            </>
          )}
        </p>
      </header>
      {query.sent === "1" && (
        <p role="status" className="rounded-2xl border border-accent/30 bg-accent/10 px-4 py-3 text-sm text-mist-100">
          Message sent. We usually reply within a few hours, every day 6:00 to 22:00.
        </p>
      )}
      <ThreadMessages messages={messages} perspective="passenger" />
      <section className="card space-y-3 p-5" aria-label="Reply">
        {thread.status === "closed" && <p className="text-sm text-mist-400">This conversation is closed. Writing again reopens it.</p>}
        <ReplyForm action={replyToThread.bind(null, thread.id)} />
        {thread.status !== "closed" && (
          <form action={closeThread.bind(null, thread.id)}>
            <button type="submit" className="text-sm text-mist-400 underline-offset-4 hover:text-accent hover:underline">
              My question is answered, close this conversation
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
