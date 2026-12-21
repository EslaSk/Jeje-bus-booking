import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState, ListSkeleton, Notice, PageHeader } from "@/components/operator/ui";
import { requireOperator } from "@/lib/operator/auth";
import { listRoutes } from "@/lib/operator/data";

export const metadata: Metadata = { title: "Routes" };

export default function RoutesPage(props: PageProps<"/operator/routes">) {
  return (
    <div className="space-y-6">
      <PageHeader title="Routes" description="City pairs and the terminals passengers leave from and arrive at." action={{ href: "/operator/routes/new", label: "Add route" }} />
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <Routes searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Routes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireOperator("/operator/routes");
  const [routes, params] = await Promise.all([listRoutes(), searchParams]);
  const saved = typeof params.saved === "string" ? params.saved : undefined;

  return (
    <>
      {saved && <Notice>Route saved.</Notice>}
      {params.deleted === "1" && <Notice>Route deleted.</Notice>}
      {routes.length ? (
        <ul className="grid gap-2.5 md:grid-cols-2" aria-label="Routes">
          {routes.map((r) => (
            <li key={r.id}>
              <Link
                href={`/operator/routes/${r.id}`}
                className={`card flex items-center justify-between gap-4 p-4 transition-colors hover:border-accent/40 ${r.id === saved ? "border-accent/60" : ""}`}
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    {r.origin} → {r.destination}
                  </p>
                  <p className="truncate text-xs text-mist-400">
                    {r.originTerminal} → {r.destinationTerminal}
                  </p>
                </div>
                <p className="shrink-0 text-sm text-mist-300 tabular-nums">{r.distanceKm.toLocaleString("en-NG")} km</p>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No routes yet">Add your first city pair to start scheduling trips.</EmptyState>
      )}
    </>
  );
}
