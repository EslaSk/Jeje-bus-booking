import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteVehicle, saveVehicle } from "@/app/operator/actions";
import { DeleteButton } from "@/components/operator/delete-button";
import { PageHeader } from "@/components/operator/ui";
import { VehicleForm } from "@/components/operator/vehicle-form";
import { requireOperator } from "@/lib/operator/auth";
import { countTripsUsing, getVehicle, listVehicleTypes } from "@/lib/operator/data";

export const metadata: Metadata = { title: "Edit vehicle" };

export default function EditVehiclePage(props: PageProps<"/operator/vehicles/[id]">) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<div className="skeleton h-96" />}>
        <EditVehicle params={props.params} />
      </Suspense>
    </div>
  );
}

async function EditVehicle({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireOperator(`/operator/vehicles/${id}`);
  const vehicle = await getVehicle(id);
  if (!vehicle) notFound();
  const [types, trips] = await Promise.all([listVehicleTypes(), countTripsUsing("vehicle_id", vehicle.id)]);

  return (
    <>
      <PageHeader
        title={vehicle.name}
        description={`${vehicle.vehicleType.name} · ${vehicle.plateNumber} · ${trips} trip${trips === 1 ? "" : "s"}`}
        back={{ href: "/operator/vehicles", label: "Vehicles" }}
      />
      <div className="card p-5 sm:p-6">
        <VehicleForm action={saveVehicle.bind(null, vehicle.id)} vehicleTypes={types} vehicle={vehicle} tripCount={trips} />
      </div>
      <section aria-labelledby="danger" className="card space-y-3 border-danger/20 p-5">
        <h2 id="danger" className="font-display text-base font-semibold">
          Delete vehicle
        </h2>
        <DeleteButton
          action={deleteVehicle.bind(null, vehicle.id)}
          label="Delete vehicle"
          warning="The vehicle is removed from the fleet."
          blockedReason={trips > 0 ? `This vehicle is on ${trips} trip${trips === 1 ? "" : "s"}. Move or delete those trips first.` : undefined}
        />
      </section>
    </>
  );
}
