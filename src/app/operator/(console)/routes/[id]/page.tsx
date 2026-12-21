import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteRoute, saveRoute } from "@/app/operator/actions";
import { DeleteButton } from "@/components/operator/delete-button";
import { RouteForm } from "@/components/operator/route-form";
import { PageHeader } from "@/components/operator/ui";
import { requireOperator } from "@/lib/operator/auth";
import { countTripsUsing, getRoute } from "@/lib/operator/data";

export const metadata: Metadata = { title: "Edit route" };

export default function EditRoutePage(props: PageProps<"/operator/routes/[id]">) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<div className="skeleton h-96" />}>
        <EditRoute params={props.params} />
      </Suspense>
    </div>
  );
}

async function EditRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireOperator(`/operator/routes/${id}`);
  const route = await getRoute(id);
  if (!route) notFound();
  const trips = await countTripsUsing("route_id", route.id);

  return (
    <>
      <PageHeader
        title={`${route.origin} → ${route.destination}`}
        description={`${trips} trip${trips === 1 ? "" : "s"} on this route.`}
        back={{ href: "/operator/routes", label: "Routes" }}
      />
      <div className="card p-5 sm:p-6">
        <RouteForm action={saveRoute.bind(null, route.id)} route={route} />
      </div>
      <section aria-labelledby="danger" className="card space-y-3 border-danger/20 p-5">
        <h2 id="danger" className="font-display text-base font-semibold">
          Delete route
        </h2>
        <DeleteButton
          action={deleteRoute.bind(null, route.id)}
          label="Delete route"
          warning="Passengers will no longer be able to search this route."
          blockedReason={trips > 0 ? `This route has ${trips} trip${trips === 1 ? "" : "s"}. Delete those trips first, or keep the route.` : undefined}
        />
        {trips > 0 && (
          <Link href={`/operator/trips/new?route=${route.id}`} className="text-sm text-accent hover:underline">
            Add another trip on this route
          </Link>
        )}
      </section>
    </>
  );
}
