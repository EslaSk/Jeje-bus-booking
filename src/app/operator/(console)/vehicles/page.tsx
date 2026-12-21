import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ToiletIcon } from "@/components/icons";
import { EmptyState, ListSkeleton, Notice, PageHeader } from "@/components/operator/ui";
import { VehicleGlyph } from "@/components/vehicle-glyph";
import { requireOperator } from "@/lib/operator/auth";
import { listVehicles, listVehicleTypes } from "@/lib/operator/data";

export const metadata: Metadata = { title: "Vehicles" };

export default function VehiclesPage(props: PageProps<"/operator/vehicles">) {
  return (
    <div className="space-y-6">
      <PageHeader title="Vehicles" description="The fleet. Each vehicle's type sets the seat map passengers see." action={{ href: "/operator/vehicles/new", label: "Add vehicle" }} />
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <Vehicles searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Vehicles({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireOperator("/operator/vehicles");
  const [vehicles, types, params] = await Promise.all([listVehicles(), listVehicleTypes(), searchParams]);
  const saved = typeof params.saved === "string" ? params.saved : undefined;

  return (
    <>
      {saved && <Notice>Vehicle saved.</Notice>}
      {params.deleted === "1" && <Notice>Vehicle deleted.</Notice>}
      {vehicles.length === 0 && <EmptyState title="No vehicles yet">Add a vehicle before scheduling trips.</EmptyState>}
      {types.map((type) => {
        const ofType = vehicles.filter((v) => v.vehicleType.id === type.id);
        if (!ofType.length) return null;
        return (
          <section key={type.id} aria-labelledby={`type-${type.slug}`} className="space-y-3">
            <h2 id={`type-${type.slug}`} className="flex items-center gap-2 font-display text-lg font-semibold">
              <VehicleGlyph slug={type.slug} className="h-4 w-8 text-accent" />
              {type.name}
              <span className="text-sm font-normal text-mist-400">
                · {type.seatCount} seats · {ofType.length} vehicle{ofType.length === 1 ? "" : "s"}
              </span>
            </h2>
            <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {ofType.map((v) => (
                <li key={v.id}>
                  <Link
                    href={`/operator/vehicles/${v.id}`}
                    className={`card flex items-center justify-between gap-3 p-4 transition-colors hover:border-accent/40 ${v.id === saved ? "border-accent/60" : ""}`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{v.name}</p>
                      <p className="font-mono text-xs text-mist-400">{v.plateNumber}</p>
                    </div>
                    {v.hasToilet && (
                      <span className="flex items-center gap-1 text-xs text-mist-400">
                        <ToiletIcon className="size-4" /> Toilet
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
