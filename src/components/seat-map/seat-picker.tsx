"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { holdSeats } from "@/app/book/actions";
import { AlertIcon, ArrowRightIcon } from "@/components/icons";
import { PROFILE, SIGN_IN, tripWithSeats, withNext } from "@/lib/auth/paths";
import { HOLD_MINUTES, seatTakenMessage } from "@/lib/holds";
import { formatNaira } from "@/lib/money";
import { calculateTotal } from "@/lib/pricing";
import {
  listSeats,
  MAX_SEATS_PER_BOOKING,
  reconcileSelection,
  seatState,
  toggleSeat,
  type OccupiedStatus,
  type SeatLayout,
  type SeatState,
} from "@/lib/seats";
import { SeatLegend } from "./seat-legend";
import { SeatMap } from "./seat-map";

/** How often seat availability is re-read while the page is visible. */
const REFRESH_MS = 20_000;

type Props = {
  tripId: string;
  /** A live hold this device already has on this trip; its seats start selected. */
  ownHold: { reference: string; seats: string[] } | null;
  layout: SeatLayout;
  hasToilet: boolean;
  occupied: { seatNumber: string; status: OccupiedStatus }[];
  pricePerSeatNgn: number;
  vehicleName: string;
  /** Seats chosen before signing in, brought back by ?seats= (only free ones are kept). */
  initialSeats?: string[];
  /** Booking needs an account; signed-out visitors are told before they press Continue. */
  signedIn?: boolean;
};

export function SeatPicker({
  tripId,
  ownHold,
  layout,
  hasToilet,
  occupied: occupiedList,
  pricePerSeatNgn,
  vehicleName,
  initialSeats = [],
  signedIn = true,
}: Props) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [holding, startHolding] = useTransition();
  const [picked, setPicked] = useState<string[]>(() => {
    if (ownHold?.seats.length) return ownHold.seats;
    const taken = new Set(occupiedList.map((o) => o.seatNumber));
    const valid = new Set(listSeats(layout).map((s) => s.seatNumber));
    return initialSeats.filter((s) => valid.has(s) && !taken.has(s)).slice(0, MAX_SEATS_PER_BOOKING);
  });
  const [restored] = useState(() => (ownHold?.seats.length ? null : initialSeats.length ? initialSeats : null));
  const [holdError, setHoldError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const occupied = useMemo(
    () => new Map(occupiedList.map((o) => [o.seatNumber, o.status] as const)),
    [occupiedList],
  );
  // Seats someone else held or bought since you picked them drop out of your selection.
  const { kept: selected, lost } = reconcileSelection(picked, occupied);
  const price = formatNaira(pricePerSeatNgn);
  const breakdown = calculateTotal(selected.length, pricePerSeatNgn);

  const seats = useMemo(() => listSeats(layout), [layout]);
  const counts: Record<SeatState, number> = { available: 0, selected: 0, held: 0, taken: 0 };
  const selectedSet = new Set(selected);
  seats.forEach((s) => counts[seatState(s.seatNumber, occupied, selectedSet)]++);

  // Keep availability fresh while the passenger is choosing.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") startRefresh(() => router.refresh());
    }, REFRESH_MS);
    return () => window.clearInterval(id);
  }, [router]);

  function press(seatNumber: string) {
    const result = toggleSeat(selected, seatNumber, occupied);
    if (!result.ok) {
      const message =
        result.reason === "limit"
          ? `You can book up to ${MAX_SEATS_PER_BOOKING} seats at a time.`
          : `Seat ${seatNumber} is ${occupied.get(seatNumber) === "held" ? "held by another passenger" : "already taken"}.`;
      setNotice(message);
      setAnnouncement(message);
      return;
    }
    setPicked(result.selected);
    setNotice(null);
    const total = calculateTotal(result.selected.length, pricePerSeatNgn);
    setAnnouncement(
      `Seat ${seatNumber} ${result.change === "added" ? "selected" : "deselected"}. ` +
        (total.seats === 0
          ? "No seats selected."
          : `${total.seats} ${total.seats === 1 ? "seat" : "seats"}, total ${formatNaira(total.totalNgn)}.`),
    );
  }

  function proceed() {
    if (selected.length === 0 || holding) return;
    setHoldError(null);
    // Same seats as the hold this device already has: carry on with it rather than restarting the clock.
    if (ownHold && sameSeats(selected, ownHold.seats)) {
      router.push(`/book/${ownHold.reference}`);
      return;
    }
    startHolding(async () => {
      const result = await holdSeats(tripId, selected);
      if (result.ok) {
        router.push(`/book/${result.reference}`);
        return;
      }
      const { error } = result;
      if (error.kind === "sign_in_required") {
        router.push(withNext(SIGN_IN, tripWithSeats(tripId, selected)));
        return;
      }
      if (error.kind === "profile_incomplete") {
        router.push(withNext(PROFILE, tripWithSeats(tripId, selected)));
        return;
      }
      let message: string;
      if (error.kind === "seat_taken") {
        message = `${seatTakenMessage(error.seats)} Please choose another seat.`;
        setPicked(selected.filter((s) => !error.seats.includes(s)));
        startRefresh(() => router.refresh());
      } else if (error.kind === "trip_departed") {
        message = "This trip has already left. Search again for a later departure.";
      } else if (error.kind === "invalid") {
        message = "Choose between 1 and 6 available seats.";
      } else {
        message = "We couldn't hold your seats just now. Please try again.";
      }
      setHoldError(message);
      setAnnouncement(message);
    });
  }

  const long = layout.rows.length > 6;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
      <section className="card p-4 sm:p-6" aria-labelledby="seat-map-title">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 id="seat-map-title" className="font-display text-xl font-semibold">
              Choose your seats
            </h2>
            <p className="mt-1 text-sm text-mist-400">
              Tap a seat to select it, tap again to deselect. {price} per seat.
            </p>
          </div>
          <button
            type="button"
            onClick={() => startRefresh(() => router.refresh())}
            disabled={refreshing}
            className="btn-ghost shrink-0 px-3 py-1.5 text-sm disabled:opacity-60"
          >
            <span className={`size-2 rounded-full bg-accent ${refreshing ? "motion-safe:animate-pulse" : ""}`} aria-hidden="true" />
            {refreshing ? "Refreshing…" : "Refresh seats"}
          </button>
        </div>

        <div className="mt-4">
          <SeatLegend counts={counts} />
        </div>

        {restored && (
          <p role="status" className="mt-4 rounded-xl border border-accent/30 bg-accent/10 p-3 text-sm text-mist-100" data-testid="seats-restored">
            {selected.length > 0
              ? `Welcome back. We kept your ${selected.length === 1 ? "seat" : "seats"} ${selected.join(", ")} selected. Press Continue to hold ${selected.length === 1 ? "it" : "them"}.`
              : "Welcome back. The seats you picked were taken while you signed in, so please choose again."}
          </p>
        )}

        {holdError && (
          <div role="alert" className="mt-4 flex items-start gap-3 rounded-xl border border-held/40 bg-held/10 p-3 text-sm text-held">
            <AlertIcon className="mt-0.5 size-4 shrink-0" />
            <p className="flex-1" data-testid="hold-error">
              {holdError}
            </p>
            <button type="button" onClick={() => setHoldError(null)} className="font-medium underline underline-offset-4">
              OK
            </button>
          </div>
        )}

        {lost.length > 0 && (
          <div role="alert" className="mt-4 flex items-start gap-3 rounded-xl border border-held/40 bg-held/10 p-3 text-sm text-held">
            <AlertIcon className="mt-0.5 size-4 shrink-0" />
            <p className="flex-1">
              {lost.length === 1 ? `Seat ${lost[0]} was just taken.` : `Seats ${lost.join(", ")} were just taken.`} We&apos;ve
              removed {lost.length === 1 ? "it" : "them"} from your selection.
            </p>
            <button type="button" onClick={() => setPicked(selected)} className="font-medium underline underline-offset-4">
              OK
            </button>
          </div>
        )}

        <div
          className={`relative mt-5 rounded-2xl ${
            long
              ? "max-h-[min(68vh,760px)] overflow-y-auto overscroll-contain px-1 py-2 [mask-image:linear-gradient(to_bottom,transparent,black_16px,black_calc(100%-24px),transparent)] [scrollbar-color:var(--color-ink-600)_transparent]"
              : "py-2"
          }`}
          tabIndex={-1}
        >
          <SeatMap
            layout={layout}
            hasToilet={hasToilet}
            occupied={occupied}
            selected={selected}
            formattedPrice={price}
            vehicleName={vehicleName}
            onSeatPress={press}
          />
        </div>
        {long && (
          <p className="mt-2 text-center text-xs text-mist-500">
            Scroll the map to see all {layout.rows.length} rows
          </p>
        )}

        <p className="sr-only" aria-live="polite">
          {announcement}
        </p>
      </section>

      <aside aria-label="Your selection" className="card sticky bottom-3 z-10 p-3 sm:p-4 lg:top-24 lg:bottom-auto lg:p-5">
        {/* Phones: one compact bar so the map keeps most of the screen */}
        <div className="flex items-center gap-3 lg:hidden">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-mist-400">
              {selected.length === 0
                ? `No seats yet · ${price} each`
                : `${selected.length} ${selected.length === 1 ? "seat" : "seats"} · ${selected.join(", ")}`}
            </p>
            <p className="font-display text-xl font-semibold tabular-nums" data-testid="seat-total-compact">
              {formatNaira(breakdown.totalNgn)}
            </p>
          </div>
          <ContinueButton count={selected.length} pending={holding} onClick={proceed} className="shrink-0 px-5" />
        </div>
        {notice && (
          <p className="mt-2 text-sm text-held lg:hidden" role="status">
            {notice}
          </p>
        )}

        {/* Larger screens: full summary */}
        <div className="hidden lg:block">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold">Your seats</h2>
            <span className="text-sm text-mist-400 tabular-nums">
              {selected.length} / {MAX_SEATS_PER_BOOKING}
            </span>
          </div>

          {selected.length === 0 ? (
            <p className="mt-2 text-sm text-mist-400">No seats selected yet.</p>
          ) : (
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Selected seats">
              {selected.map((seat) => (
                <li key={seat}>
                  <button
                    type="button"
                    onClick={() => press(seat)}
                    aria-label={`Remove seat ${seat}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-accent/50 bg-accent/10 py-1 pr-2 pl-3 text-sm font-semibold text-accent transition hover:bg-accent/20 motion-safe:animate-fade-in"
                  >
                    {seat}
                    <span aria-hidden="true" className="text-accent/70">
                      ×
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {notice && (
            <p className="mt-3 text-sm text-held" role="status">
              {notice}
            </p>
          )}

          <dl className="mt-4 space-y-1.5 border-t border-white/5 pt-4 text-sm">
            <div className="flex justify-between text-mist-400">
              <dt>
                {breakdown.seats} × {price}
              </dt>
              <dd className="tabular-nums">{formatNaira(breakdown.totalNgn)}</dd>
            </div>
            <div className="flex items-baseline justify-between">
              <dt className="font-medium">Total</dt>
              <dd className="font-display text-2xl font-semibold tabular-nums" data-testid="seat-total">
                {formatNaira(breakdown.totalNgn)}
              </dd>
            </div>
          </dl>

          <ContinueButton count={selected.length} pending={holding} onClick={proceed} className="mt-4 w-full" />
          <p className="mt-2 text-center text-xs text-mist-500">
            {selected.length === 0
              ? "Select at least one seat to continue."
              : signedIn
                ? `We hold your seats for ${HOLD_MINUTES} minutes while you add passenger details.`
                : "Next, sign in or create a free account. Your seats stay selected."}
          </p>
        </div>
      </aside>
    </div>
  );
}

function sameSeats(a: string[], b: string[]) {
  return a.length === b.length && a.every((s) => b.includes(s));
}

function ContinueButton({
  count,
  pending,
  onClick,
  className = "",
}: {
  count: number;
  pending: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`btn-primary ${className}`}
      disabled={count === 0 || pending}
      aria-busy={pending || undefined}
    >
      {pending ? "Holding seats…" : "Continue"}
      {!pending && <ArrowRightIcon className="size-4" />}
    </button>
  );
}
