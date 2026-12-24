import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState, ListSkeleton, Notice, PageHeader } from "@/components/operator/ui";
import { requireOperator } from "@/lib/operator/auth";
import { listPromos } from "@/lib/operator/data";
import { promoStatus, type PromoStatus } from "@/lib/promo";
import { formatShortDate } from "@/lib/time";

export const metadata: Metadata = { title: "Promo codes" };

const STATUS: Record<PromoStatus, { label: string; className: string }> = {
  live: { label: "Live", className: "border-accent/40 bg-accent/10 text-accent" },
  scheduled: { label: "Scheduled", className: "border-white/15 text-mist-200" },
  ended: { label: "Ended", className: "border-white/10 text-mist-500" },
  "used-up": { label: "Used up", className: "border-white/10 text-mist-500" },
  off: { label: "Off", className: "border-white/10 text-mist-500" },
};

export default function PromosPage(props: PageProps<"/operator/promos">) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Promo codes"
        description="Festive and campaign discounts. They add to a passenger's loyalty discount, never above 20% in total, and each passenger can use a code once."
        action={{ href: "/operator/promos/new", label: "Add promo code" }}
      />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <Promos searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Promos({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireOperator("/operator/promos");
  const [promos, params] = await Promise.all([listPromos(), searchParams]);
  await io();
  const now = new Date();
  const saved = typeof params.saved === "string" ? params.saved : undefined;

  return (
    <>
      {saved && <Notice>Promo code saved.</Notice>}
      {params.deleted === "1" && <Notice>Promo code deleted.</Notice>}
      {promos.length ? (
        <ul className="grid gap-2.5 md:grid-cols-2" aria-label="Promo codes">
          {promos.map((p) => {
            const status = STATUS[promoStatus(p, now)];
            return (
              <li key={p.id}>
                <Link
                  href={`/operator/promos/${p.id}`}
                  className={`card flex items-center justify-between gap-4 p-4 transition-colors hover:border-accent/40 ${p.id === saved ? "border-accent/60" : ""}`}
                >
                  <div className="min-w-0">
                    <p className="flex items-center gap-2">
                      <span className="font-mono font-semibold tracking-wide">{p.code}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-xs ${status.className}`}>{status.label}</span>
                    </p>
                    <p className="truncate text-xs text-mist-400">{p.description}</p>
                    <p className="text-xs text-mist-500">
                      {formatShortDate(p.startsAt)} – {formatShortDate(new Date(Date.parse(p.endsAt) - 1))}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-display text-xl font-semibold text-accent">{p.percent}%</p>
                    <p className="text-xs text-mist-400 tabular-nums">
                      {p.uses.toLocaleString("en-NG")}
                      {p.maxUses !== null ? ` / ${p.maxUses.toLocaleString("en-NG")}` : ""} used
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title="No promo codes yet">Add one for Christmas, Sallah, Easter, or any campaign.</EmptyState>
      )}
    </>
  );
}
