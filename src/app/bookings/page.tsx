import type { Metadata } from "next";
import { Suspense } from "react";
import { LookupForm } from "@/components/booking/lookup-form";
import { normalizeReferenceCode } from "@/lib/codes";

export const metadata: Metadata = { title: "Find my booking" };

export default function FindBookingPage(props: PageProps<"/bookings">) {
  return (
    <main id="main" className="mx-auto max-w-xl px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Find my booking</h1>
      <p className="mt-2 text-mist-300">
        Enter your booking reference and the email or phone number you used when you booked. We&apos;ll show your tickets
        and QR codes.
      </p>
      <div className="card mt-6 p-5 sm:p-6">
        <Suspense fallback={<div className="skeleton h-56" aria-busy="true" />}>
          <PrefilledForm searchParams={props.searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function PrefilledForm({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = (await searchParams).reference;
  const reference = typeof raw === "string" ? (normalizeReferenceCode(raw) ?? "") : "";
  return <LookupForm initialReference={reference} />;
}
