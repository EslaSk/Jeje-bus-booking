import type { Metadata } from "next";
import { Suspense } from "react";
import { saveVehicle } from "@/app/operator/actions";
import { PageHeader } from "@/components/operator/ui";
import { VehicleForm } from "@/components/operator/vehicle-form";
import { requireOperator } from "@/lib/operator/auth";
import { listVehicleTypes } from "@/lib/operator/data";

export const metadata: Metadata = { title: "Add vehicle" };

export default function NewVehiclePage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Add a vehicle" back={{ href: "/operator/vehicles", label: "Vehicles" }} />
      <div className="card p-5 sm:p-6">
        <Suspense fallback={<div className="skeleton h-64" />}>
          <NewVehicle />
        </Suspense>
      </div>
    </div>
  );
}

async function NewVehicle() {
  await requireOperator("/operator/vehicles/new");
  return <VehicleForm action={saveVehicle.bind(null, null)} vehicleTypes={await listVehicleTypes()} />;
}
