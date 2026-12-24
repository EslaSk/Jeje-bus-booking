import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deletePromo, savePromo } from "@/app/operator/actions";
import { DeleteButton } from "@/components/operator/delete-button";
import { PromoForm } from "@/components/operator/promo-form";
import { PageHeader } from "@/components/operator/ui";
import { requireOperator } from "@/lib/operator/auth";
import { getPromo } from "@/lib/operator/data";
import { lagosDateString } from "@/lib/time";

export const metadata: Metadata = { title: "Edit promo code" };

export default function EditPromoPage(props: PageProps<"/operator/promos/[id]">) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<div className="skeleton h-96" />}>
        <EditPromo params={props.params} />
      </Suspense>
    </div>
  );
}

async function EditPromo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireOperator(`/operator/promos/${id}`);
  const promo = await getPromo(id);
  if (!promo) notFound();
  // ends_at is midnight after the last day, so step back a moment for the date input.
  const dates = { start: lagosDateString(new Date(promo.startsAt)), end: lagosDateString(new Date(Date.parse(promo.endsAt) - 1)) };

  return (
    <>
      <PageHeader title={promo.code} description={promo.description} back={{ href: "/operator/promos", label: "Promo codes" }} />
      <div className="card p-5 sm:p-6">
        <PromoForm action={savePromo.bind(null, promo.id)} promo={promo} dates={dates} />
      </div>
      <section aria-labelledby="danger" className="card space-y-3 border-danger/20 p-5">
        <h2 id="danger" className="font-display text-base font-semibold">
          Delete promo code
        </h2>
        <DeleteButton
          action={deletePromo.bind(null, promo.id)}
          label="Delete promo code"
          warning="Passengers will no longer be able to use it."
          blockedReason={promo.uses > 0 ? "This code has been used on bookings, so it stays on record. Untick “Switched on” to stop it." : undefined}
        />
      </section>
    </>
  );
}
