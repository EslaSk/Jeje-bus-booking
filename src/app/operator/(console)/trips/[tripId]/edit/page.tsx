import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { saveTrip } from "@/app/operator/actions";
import { TripForm } from "@/components/operator/trip-form";
import { PageHeader } from "@/components/operator/ui";
import { requireOperator } from "@/lib/operator/auth";
import { getOperatorTrip, getTripDriver, listDrivers, listRoutes, listVehicles } from "@/lib/operator/data";
import { utcToLagosInputs } from "@/lib/time";

export const metadata: Metadata = { title: "Edit trip" };

export default function EditTripPage(props: PageProps<"/operator/trips/[tripId]/edit">) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<div className="skeleton h-96" />}>
        <EditTrip params={props.params} />
      </Suspense>
    </div>
  );
}

async function EditTrip({ params }: { params: Promise<{ tripId: string }> }) {
  const { tripId } = await params;
  await requireOperator(`/operator/trips/${tripId}/edit`);
  const [trip, routes, vehicles, drivers, driver] = await Promise.all([
    getOperatorTrip(tripId),
    listRoutes(),
    listVehicles(),
    listDrivers(),
    getTripDriver(tripId),
  ]);
  if (!trip) notFound();
  const { date, time } = utcToLagosInputs(trip.departureAt);
  const back = `/operator/trips/${trip.tripId}`;

  return (
    <>
      <PageHeader title="Edit trip" description={`${trip.origin} → ${trip.destination}. Times are Lagos time (WAT).`} back={{ href: back, label: "Trip" }} />
      <div className="card p-5 sm:p-6">
        <TripForm
          action={saveTrip.bind(null, trip.tripId)}
          routes={routes}
          vehicles={vehicles}
          drivers={drivers.filter((d) => d.active || d.id === driver?.id)}
          initial={{ routeId: trip.routeId, vehicleId: trip.vehicleId, driverId: driver?.id, date, time, pricePerSeatNgn: trip.pricePerSeatNgn }}
          editing
          backHref={back}
          bookedSeats={trip.seatsSold + trip.seatsHeld}
        />
      </div>
    </>
  );
}
