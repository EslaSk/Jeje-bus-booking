import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteDriver, saveDriver } from "@/app/operator/actions";
import { DeleteButton } from "@/components/operator/delete-button";
import { DriverForm } from "@/components/operator/driver-form";
import { PageHeader } from "@/components/operator/ui";
import { requireOperator } from "@/lib/operator/auth";
import { getDriver } from "@/lib/operator/data";

export const metadata: Metadata = { title: "Edit driver" };

export default function EditDriverPage(props: PageProps<"/operator/drivers/[id]">) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<div className="skeleton h-96" />}>
        <EditDriver params={props.params} />
      </Suspense>
    </div>
  );
}

async function EditDriver({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireOperator(`/operator/drivers/${id}`);
  const driver = await getDriver(id);
  if (!driver) notFound();

  return (
    <>
      <PageHeader title={driver.fullName} description={driver.active ? "Available for trips" : "Off duty"} back={{ href: "/operator/drivers", label: "Drivers" }} />
      <div className="card p-5 sm:p-6">
        <DriverForm action={saveDriver.bind(null, driver.id)} driver={driver} />
      </div>
      <section aria-labelledby="danger" className="card space-y-3 border-danger/20 p-5">
        <h2 id="danger" className="font-display text-base font-semibold">
          Delete driver
        </h2>
        <DeleteButton
          action={deleteDriver.bind(null, driver.id)}
          label="Delete driver"
          warning="Their trips stay scheduled but lose their driver. To keep the record, untick “Available for new trips” instead."
        />
      </section>
    </>
  );
}
