import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { replyAsOperator, setInboxStatus } from "@/app/operator/support-actions";
import { PageHeader } from "@/components/operator/ui";
import { ReplyForm } from "@/components/support/support-forms";
import { StatusPill, ThreadMessages } from "@/components/support/thread-view";
import { requireOperator } from "@/lib/operator/auth";
import { formatNigerianPhone } from "@/lib/passenger";
import { getThread, listInbox } from "@/lib/support/data";
import { TOPIC_LABELS } from "@/lib/support/messages";
import { isUuid } from "@/lib/trips";

export const metadata: Metadata = { title: "Conversation" };

export default function InboxThreadPage(props: PageProps<"/operator/inbox/[id]">) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<div className="skeleton h-96" />}>
        <InboxThread params={props.params} />
      </Suspense>
    </div>
  );
}

async function InboxThread({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireOperator(`/operator/inbox/${id}`);
  if (!isUuid(id)) notFound();
  const [data, inbox] = await Promise.all([getThread(id), listInbox(null)]);
  if (!data) notFound();
  const { thread, messages } = data;
  const who = inbox.find((t) => t.id === id);

  return (
    <>
      <PageHeader
        title={thread.subject}
        description={`${who ? `${who.passengerName} · ${formatNigerianPhone(who.passengerPhone)} · ` : ""}${TOPIC_LABELS[thread.topic]}${thread.bookingReference ? ` · ${thread.bookingReference}` : ""}`}
        back={{ href: "/operator/inbox", label: "Inbox" }}
      />
      <div className="flex flex-wrap items-center gap-3">
        <StatusPill status={thread.status} label={thread.status === "open" ? "Needs a reply" : thread.status === "answered" ? "Answered" : "Closed"} />
        <form action={setInboxStatus.bind(null, thread.id, thread.status === "closed" ? "open" : "closed")}>
          <button type="submit" className="btn-ghost px-3 py-1.5 text-sm">
            {thread.status === "closed" ? "Reopen" : "Close conversation"}
          </button>
        </form>
      </div>
      <ThreadMessages messages={messages} perspective="operator" />
      <section className="card p-5" aria-label="Reply">
        <ReplyForm action={replyAsOperator.bind(null, thread.id)} label="Reply to the passenger" button="Send reply" />
      </section>
    </>
  );
}
