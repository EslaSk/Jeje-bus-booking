import type { Metadata } from "next";
import { Suspense } from "react";
import { saveDriver } from "@/app/operator/actions";
import { DriverForm } from "@/components/operator/driver-form";
import { PageHeader } from "@/components/operator/ui";
import { requireOperator } from "@/lib/operator/auth";

export const metadata: Metadata = { title: "Add driver" };

export default function NewDriverPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Add a driver" back={{ href: "/operator/drivers", label: "Drivers" }} />
      <div className="card p-5 sm:p-6">
        <Suspense fallback={<div className="skeleton h-64" />}>
          <NewDriver />
        </Suspense>
      </div>
    </div>
  );
}

async function NewDriver() {
  await requireOperator("/operator/drivers/new");
  return <DriverForm action={saveDriver.bind(null, null)} />;
}
