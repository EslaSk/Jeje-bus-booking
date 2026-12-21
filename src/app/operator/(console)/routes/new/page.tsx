import type { Metadata } from "next";
import { Suspense } from "react";
import { saveRoute } from "@/app/operator/actions";
import { RouteForm } from "@/components/operator/route-form";
import { PageHeader } from "@/components/operator/ui";
import { requireOperator } from "@/lib/operator/auth";

export const metadata: Metadata = { title: "Add route" };

export default function NewRoutePage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Add a route" description="One direction only. Add the return trip as its own route." back={{ href: "/operator/routes", label: "Routes" }} />
      <div className="card p-5 sm:p-6">
        <Suspense fallback={<div className="skeleton h-64" />}>
          <NewRoute />
        </Suspense>
      </div>
    </div>
  );
}

async function NewRoute() {
  await requireOperator("/operator/routes/new");
  return <RouteForm action={saveRoute.bind(null, null)} />;
}
