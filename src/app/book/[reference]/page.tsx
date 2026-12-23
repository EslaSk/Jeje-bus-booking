import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BookingSkeleton, HoldExpired, NotOnThisDevice } from "@/components/booking/booking-states";
import { HoldTimer } from "@/components/booking/hold-timer";
import { PassengerForm } from "@/components/booking/passenger-form";
import { TripSummary } from "@/components/booking/trip-summary";
import { ArrowRightIcon, ChevronLeftIcon } from "@/components/icons";
import { TicketList } from "@/components/tickets/ticket-list";
import { getAccessibleBooking, type Booking } from "@/lib/bookings";
import { normalizeReferenceCode } from "@/lib/codes";
import { getPassengerSession } from "@/lib/auth/passenger";
import { createClient } from "@/lib/supabase/server";
import { releaseHold } from "../actions";

export const metadata: Metadata = { title: "Your booking", robots: { index: false } };

export default function BookingPage(props: PageProps<"/book/[reference]">) {
  return (
    <main id="main" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <Suspense fallback={<BookingSkeleton />}>
        <BookingView params={props.params} />
      </Suspense>
    </main>
  );
}

async function BookingView({ params }: { params: Promise<{ reference: string }> }) {
  const { reference: raw } = await params;
  const reference = normalizeReferenceCode(decodeURIComponent(raw));
  const booking = reference ? await getAccessibleBooking(reference) : null;

  if (!reference || !booking) return <NotOnThisDevice reference={reference ?? undefined} />;
  if (booking.status === "paid") redirect(`/bookings/${booking.reference}`);
  if (booking.status === "expired") return <HoldExpired tripId={booking.trip.id} />;
  if (booking.status === "cancelled") redirect(`/bookings/${booking.reference}`);
  return <HeldBooking booking={booking} travellers={await travellersFor()} />;
}

type Traveller = { label: string; name: string; phone: string; email: string };

/** The signed-in passenger and their saved travellers, for one-tap filling. */
async function travellersFor(): Promise<{ me?: Traveller; list: Traveller[] }> {
  const session = await getPassengerSession();
  if (session.status !== "passenger") return { list: [] };
  const p = session.profile;
  const me = { label: "Me", name: p.fullName, phone: p.phone, email: p.email };
  const { data } = await (await createClient())
    .from("saved_passengers")
    .select("full_name, phone, email")
    .order("created_at")
    .returns<{ full_name: string; phone: string; email: string | null }[]>();
  const saved = (data ?? []).map((s) => ({ label: s.full_name, name: s.full_name, phone: s.phone, email: s.email ?? p.email }));
  return { me, list: [me, ...saved] };
}

function HeldBooking({ booking, travellers }: { booking: Booking; travellers: { me?: Traveller; list: Traveller[] } }) {
  const detailsSaved = Boolean(booking.passengerName && booking.phone && booking.email);

  return (
    <div className="space-y-6">
      <Link href={`/trips/${booking.trip.id}`} className="inline-flex items-center gap-1 text-sm text-mist-400 hover:text-accent">
        <ChevronLeftIcon className="size-4" />
        Change seats
      </Link>

      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-mist-400">
            Booking reference{" "}
            <span className="font-mono font-semibold tracking-wide text-mist-100" data-testid="booking-reference">
              {booking.reference}
            </span>
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">Complete your booking</h1>
        </div>
        {booking.expiresAt && <HoldTimer expiresAt={booking.expiresAt} />}
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="space-y-6">
          <section className="card p-5 sm:p-6" aria-labelledby="passenger-title">
            <h2 id="passenger-title" className="font-display text-xl font-semibold">
              Passenger details
            </h2>
            <div className="mt-3">
              <PassengerForm
                initial={{ name: booking.passengerName, phone: booking.phone, email: booking.email }}
                prefill={travellers.me}
                quickFill={travellers.list.length > 1 ? travellers.list : []}
              />
            </div>
          </section>

          <TicketList booking={booking} />
        </div>

        <TripSummary booking={booking}>
          {detailsSaved ? (
            <Link href={`/book/${booking.reference}/pay`} className="btn-primary mt-4 w-full">
              Continue to payment
              <ArrowRightIcon className="size-4" />
            </Link>
          ) : (
            <>
              <button type="button" className="btn-primary mt-4 w-full" disabled>
                Continue to payment
                <ArrowRightIcon className="size-4" />
              </button>
              <p className="mt-2 text-center text-xs text-mist-500">Save passenger details to continue.</p>
            </>
          )}

          <form action={releaseHold} className="mt-4 border-t border-white/5 pt-4 text-center">
            <input type="hidden" name="tripId" value={booking.trip.id} />
            <button type="submit" className="text-sm text-mist-400 underline-offset-4 hover:text-danger hover:underline">
              Cancel and release seats
            </button>
          </form>
        </TripSummary>
      </div>
    </div>
  );
}
