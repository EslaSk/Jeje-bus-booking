import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState, ListSkeleton, Notice, PageHeader } from "@/components/operator/ui";
import { requireOperator } from "@/lib/operator/auth";
import { listDrivers } from "@/lib/operator/data";
import { formatNigerianPhone } from "@/lib/passenger";

export const metadata: Metadata = { title: "Drivers" };

export default function DriversPage(props: PageProps<"/operator/drivers">) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Drivers"
        description="Who drives each trip. Trip saves check their driving and rest time against the rules in Settings."
        action={{ href: "/operator/drivers/new", label: "Add driver" }}
      />
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Drivers searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Drivers({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireOperator("/operator/drivers");
  const [drivers, params] = await Promise.all([listDrivers(), searchParams]);
  const saved = typeof params.saved === "string" ? params.saved : undefined;

  return (
    <>
      {saved && <Notice>Driver saved.</Notice>}
      {params.deleted === "1" && <Notice>Driver deleted. Their trips now have no driver.</Notice>}
      {drivers.length === 0 && <EmptyState title="No drivers yet">Add drivers, then pick one on each trip.</EmptyState>}
      {drivers.length > 0 && (
        <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3" data-testid="driver-list">
          {drivers.map((d) => (
            <li key={d.id}>
              <Link
                href={`/operator/drivers/${d.id}`}
                className={`card flex items-center justify-between gap-3 p-4 transition-colors hover:border-accent/40 ${d.id === saved ? "border-accent/60" : ""}`}
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{d.fullName}</p>
                  <p className="text-xs text-mist-400">
                    {formatNigerianPhone(d.phone)} · {d.yearsDriving} yrs
                  </p>
                </div>
                {!d.active && <span className="rounded-full border border-white/10 px-2 py-0.5 text-xs text-mist-400">Off duty</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
