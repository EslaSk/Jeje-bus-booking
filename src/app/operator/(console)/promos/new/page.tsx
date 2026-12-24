import type { Metadata } from "next";
import { Suspense } from "react";
import { savePromo } from "@/app/operator/actions";
import { PromoForm } from "@/components/operator/promo-form";
import { PageHeader } from "@/components/operator/ui";
import { requireOperator } from "@/lib/operator/auth";
import { addDays, lagosDateString } from "@/lib/time";

export const metadata: Metadata = { title: "Add promo code" };

export default function NewPromoPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Add a promo code" description="Passengers type it on the payment page." back={{ href: "/operator/promos", label: "Promo codes" }} />
      <div className="card p-5 sm:p-6">
        <Suspense fallback={<div className="skeleton h-64" />}>
          <NewPromo />
        </Suspense>
      </div>
    </div>
  );
}

async function NewPromo() {
  await requireOperator("/operator/promos/new");
  const today = lagosDateString();
  return <PromoForm action={savePromo.bind(null, null)} dates={{ start: today, end: addDays(today, 14) }} />;
}
