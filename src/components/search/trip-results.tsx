"use client";

import { useMemo, useState } from "react";
import { applyTripFilters, DEFAULT_FILTERS, type TripFilters, type TripSort } from "@/lib/trip-filters";
import { PARTS_OF_DAY, partOfDay, type PartOfDay } from "@/lib/time";
import type { TripListing } from "@/lib/types";
import { TripCard } from "./trip-card";

const SORTS: { id: TripSort; label: string }[] = [
  { id: "departure", label: "Earliest departure" },
  { id: "price", label: "Lowest price" },
  { id: "seats", label: "Most seats left" },
];

/** Filter chips, sort, and the list of trip cards for one day. */
export function TripResults({ trips }: { trips: TripListing[] }) {
  const [filters, setFilters] = useState<TripFilters>(DEFAULT_FILTERS);
  const visible = useMemo(() => applyTripFilters(trips, filters), [trips, filters]);

  // Only offer filters that would match something today.
  const vehicleOptions = useMemo(() => {
    const seen = new Map<string, string>();
    trips.forEach((t) => seen.set(t.vehicleTypeSlug, t.vehicleTypeName));
    return [...seen].map(([slug, name]) => ({ slug, name }));
  }, [trips]);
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
          {vehicleOptions.length > 1 &&
            vehicleOptions.map((v) => (
              <Chip
                key={v.slug}
                pressed={filters.vehicleTypes.includes(v.slug)}
                onClick={() => toggle("vehicleTypes", v.slug)}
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
          <p className="font-medium">No trips match these filters.</p>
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

function Chip({
  pressed,
  onClick,
  title,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  title?: string;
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
          : "border-white/10 bg-white/[0.03] text-mist-300 hover:border-white/25 hover:text-mist-100"
      }`}
    >
      {children}
    </button>
  );
}
