import type { Metadata } from "next";
import { Suspense } from "react";
import { saveTrip } from "@/app/operator/actions";
import { TripForm } from "@/components/operator/trip-form";
import { EmptyState, PageHeader } from "@/components/operator/ui";
import { requireOperator } from "@/lib/operator/auth";
import { listDrivers, listRoutes, listVehicles } from "@/lib/operator/data";
import { isDateString } from "@/lib/time";

export const metadata: Metadata = { title: "Add trip" };

export default function NewTripPage(props: PageProps<"/operator/trips/new">) {
  return (
    <div className="space-y-6">
      <PageHeader title="Add a trip" description="Times are Lagos time (WAT)." back={{ href: "/operator/trips", label: "Trips" }} />
      <div className="card p-5 sm:p-6">
        <Suspense fallback={<div className="skeleton h-72" />}>
          <NewTrip searchParams={props.searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function NewTrip({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireOperator("/operator/trips/new");
  const params = await searchParams;
  const [routes, vehicles, drivers] = await Promise.all([listRoutes(), listVehicles(), listDrivers()]);
  if (!routes.length || !vehicles.length) {
    return <EmptyState title="Add a route and a vehicle first">A trip needs both.</EmptyState>;
  }
  const date = typeof params.date === "string" && isDateString(params.date) ? params.date : undefined;
  const routeId = typeof params.route === "string" ? params.route : undefined;
  const backHref = date ? `/operator/trips?date=${date}` : "/operator/trips";

  return <TripForm action={saveTrip.bind(null, null)} routes={routes} vehicles={vehicles} drivers={drivers.filter((d) => d.active)} initial={{ date, routeId }} backHref={backHref} />;
}
