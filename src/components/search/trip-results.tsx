"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRightIcon } from "@/components/icons";
import { searchHref } from "@/lib/search";
import { applyTripFilters, DEFAULT_FILTERS, type TripFilters, type TripSort } from "@/lib/trip-filters";
import { PARTS_OF_DAY, partOfDay, type PartOfDay } from "@/lib/time";
import type { TripListing } from "@/lib/types";
import { TripCard } from "./trip-card";

const SORTS: { id: TripSort; label: string }[] = [
  { id: "departure", label: "Earliest departure" },
  { id: "price", label: "Lowest price" },
  { id: "seats", label: "Most seats left" },
];

type VehicleOption = { slug: string; name: string };
type RoutePair = { origin: string; destination: string };

/**
 * Filter chips, sort, and the list of trip cards for one day.
 * With `vehicleTypes`, every vehicle type gets a chip even if none runs that day, so
 * passengers can always see the choice; `routesByVehicle` then points them to routes that have it.
 */
export function TripResults({
  trips,
  vehicleTypes,
  initialVehicle,
  routesByVehicle,
  date,
}: {
  trips: TripListing[];
  vehicleTypes?: VehicleOption[];
  /** Vehicle type slug chosen before searching (home page card or search form). */
  initialVehicle?: string;
  routesByVehicle?: Record<string, RoutePair[]>;
  date?: string;
}) {
  const vehicleOptions = useMemo(() => {
    if (vehicleTypes) return vehicleTypes.map(({ slug, name }) => ({ slug, name }));
    const seen = new Map<string, string>();
    trips.forEach((t) => seen.set(t.vehicleTypeSlug, t.vehicleTypeName));
    return [...seen].map(([slug, name]) => ({ slug, name }));
  }, [trips, vehicleTypes]);
  const tripsPerVehicle = useMemo(() => {
    const counts = new Map<string, number>();
    trips.forEach((t) => counts.set(t.vehicleTypeSlug, (counts.get(t.vehicleTypeSlug) ?? 0) + 1));
    return counts;
  }, [trips]);

  const [filters, setFilters] = useState<TripFilters>(() =>
    initialVehicle && vehicleOptions.some((v) => v.slug === initialVehicle)
      ? { ...DEFAULT_FILTERS, vehicleTypes: [initialVehicle] }
      : DEFAULT_FILTERS,
  );
  const visible = useMemo(() => applyTripFilters(trips, filters), [trips, filters]);
  const showVehicleChips = vehicleTypes ? vehicleOptions.length > 0 : vehicleOptions.length > 1;
  const timeOptions = useMemo(() => {
    const present = new Set(trips.map((t) => partOfDay(t.departureAt)));
    return PARTS_OF_DAY.filter((p) => present.has(p.id));
  }, [trips]);

  const toggle = <K extends "vehicleTypes" | "partsOfDay">(key: K, value: TripFilters[K][number]) =>
    setFilters((f) => {
      const list = f[key] as string[];
      const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
      return { ...f, [key]: next };
    });

  const filtering = filters.vehicleTypes.length > 0 || filters.partsOfDay.length > 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter trips">
          {showVehicleChips &&
            vehicleOptions.map((v) => (
              <Chip
                key={v.slug}
                pressed={filters.vehicleTypes.includes(v.slug)}
                onClick={() => toggle("vehicleTypes", v.slug)}
                muted={!tripsPerVehicle.has(v.slug)}
                title={tripsPerVehicle.has(v.slug) ? undefined : "None on this route today"}
              >
                {v.name}
              </Chip>
            ))}
          {timeOptions.length > 1 &&
            timeOptions.map((p) => (
              <Chip
                key={p.id}
                pressed={filters.partsOfDay.includes(p.id)}
                onClick={() => toggle("partsOfDay", p.id as PartOfDay)}
                title={p.hours}
              >
                {p.label}
              </Chip>
            ))}
          {filtering && (
            <button
              type="button"
              onClick={() => setFilters((f) => ({ ...DEFAULT_FILTERS, sort: f.sort }))}
              className="px-2 text-sm text-mist-400 underline-offset-4 hover:text-accent hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>

        <label className="flex items-center gap-2 text-sm text-mist-400">
          Sort by
          <select
            value={filters.sort}
            onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value as TripSort }))}
            className="rounded-xl border border-white/10 bg-ink-850 px-3 py-2 text-mist-100 focus:border-accent focus:outline-none"
          >
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="text-sm text-mist-400" aria-live="polite">
        {visible.length === trips.length
          ? `${trips.length} ${trips.length === 1 ? "trip" : "trips"}`
          : `Showing ${visible.length} of ${trips.length} trips`}
      </p>

      {visible.length > 0 ? (
        <ul className="space-y-3">
          {visible.map((trip, i) => (
            <li key={trip.tripId}>
              <TripCard trip={trip} index={i} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="card p-8 text-center">
          <NoMatches
            trips={trips}
            chosen={vehicleOptions.filter((v) => filters.vehicleTypes.includes(v.slug))}
            tripsPerVehicle={tripsPerVehicle}
            routesByVehicle={routesByVehicle}
            date={date}
          />
          <button
            type="button"
            onClick={() => setFilters(DEFAULT_FILTERS)}
            className="btn-ghost mt-4"
          >
            Show all {trips.length} trips
          </button>
        </div>
      )}
    </div>
  );
}

/** Why nothing matches. If the chosen vehicle types don't run on this route that day, say so and list routes that have them. */
function NoMatches({
  trips,
  chosen,
  tripsPerVehicle,
  routesByVehicle,
  date,
}: {
  trips: TripListing[];
  chosen: VehicleOption[];
  tripsPerVehicle: Map<string, number>;
  routesByVehicle?: Record<string, RoutePair[]>;
  date?: string;
}) {
  const missing = chosen.filter((v) => !tripsPerVehicle.has(v.slug));
  if (chosen.length === 0 || missing.length < chosen.length || trips.length === 0) {
    return <p className="font-medium">No trips match these filters.</p>;
  }
  const { origin, destination } = trips[0];
  const names = missing.map((v) => v.name).join(" or ");
  return (
    <div className="space-y-4">
      <p className="font-medium">
        No {names} trips from {origin} to {destination} on this day.
      </p>
      {routesByVehicle &&
        date &&
        missing.map((v) => {
          const elsewhere = (routesByVehicle[v.slug] ?? []).filter(
            (r) => !(r.origin === origin && r.destination === destination),
          );
          if (elsewhere.length === 0) return null;
          return (
            <div key={v.slug} className="space-y-2">
              <p className="text-sm text-mist-300">{v.name} runs on:</p>
              <ul className="flex flex-wrap justify-center gap-2">
                {elsewhere.map((r) => (
                  <li key={`${r.origin}-${r.destination}`}>
                    <Link
                      href={searchHref({ from: r.origin, to: r.destination, date, vehicle: v.slug })}
                      className="btn-ghost text-sm"
                    >
                      {r.origin} → {r.destination}
                      <ArrowRightIcon className="size-3.5" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
    </div>
  );
}

function Chip({
  pressed,
  onClick,
  title,
  muted = false,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  title?: string;
  /** Nothing of this kind today: still selectable, but quieter. */
  muted?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      title={title}
      className={`rounded-full border px-3.5 py-1.5 text-sm transition duration-200 ${
        pressed
          ? "border-accent/70 bg-accent/15 text-accent shadow-[0_0_16px_-6px_var(--color-accent)]"
          : `border-white/10 bg-white/[0.03] hover:border-white/25 hover:text-mist-100 ${muted ? "text-mist-500 border-dashed" : "text-mist-300"}`
      }`}
    >
      {children}
    </button>
  );
}
