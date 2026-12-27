import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { StatusPill } from "@/components/support/thread-view";
import { EmptyState, ListSkeleton, PageHeader } from "@/components/operator/ui";
import { requireOperator } from "@/lib/operator/auth";
import { formatNigerianPhone } from "@/lib/passenger";
import { listInbox } from "@/lib/support/data";
import { TOPIC_LABELS, type SupportStatus } from "@/lib/support/messages";
import { formatShortDate, formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "Inbox" };

const FILTERS: { value: SupportStatus | "all"; label: string }[] = [
  { value: "open", label: "Needs a reply" },
  { value: "answered", label: "Answered" },
  { value: "closed", label: "Closed" },
  { value: "all", label: "All" },
];

const OPERATOR_STATUS: Record<SupportStatus, string> = { open: "Needs a reply", answered: "Answered", closed: "Closed" };

export default function InboxPage(props: PageProps<"/operator/inbox">) {
  return (
    <div className="space-y-6">
      <PageHeader title="Inbox" description="Passenger messages and lost property reports. Replies are emailed to the passenger." />
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Inbox searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Inbox({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireOperator("/operator/inbox");
  const params = await searchParams;
  const filter = FILTERS.find((f) => f.value === params.status)?.value ?? "open";
  const threads = await listInbox(filter === "all" ? null : filter);

  return (
    <>
      <nav aria-label="Filter" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.value}
            href={`/operator/inbox?status=${f.value}`}
            aria-current={f.value === filter ? "page" : undefined}
            className={`rounded-full border px-3 py-1 text-sm ${f.value === filter ? "border-accent/60 bg-accent/10 text-accent" : "border-white/10 text-mist-400 hover:text-mist-200"}`}
          >
            {f.label}
          </Link>
        ))}
      </nav>
      {threads.length === 0 ? (
        <EmptyState title="Nothing here">{filter === "open" ? "Every message has a reply." : "No conversations in this list."}</EmptyState>
      ) : (
        <ul className="space-y-2.5" data-testid="inbox-list">
          {threads.map((t) => (
            <li key={t.id}>
              <Link href={`/operator/inbox/${t.id}`} className="card flex items-center justify-between gap-3 p-4 transition-colors hover:border-accent/40">
                <div className="min-w-0">
                  <p className="truncate font-medium">{t.subject}</p>
                  <p className="text-xs text-mist-400">
                    {t.passengerName} · {formatNigerianPhone(t.passengerPhone)} · {TOPIC_LABELS[t.topic]}
                    {t.bookingReference ? ` · ${t.bookingReference}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <StatusPill status={t.status} label={OPERATOR_STATUS[t.status]} />
                  <span className="text-xs text-mist-500">
                    {formatTime(t.lastMessageAt)} {formatShortDate(t.lastMessageAt)} · {t.messageCount} msg
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
