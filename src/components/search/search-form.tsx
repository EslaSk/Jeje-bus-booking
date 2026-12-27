"use client";

import Form from "next/form";
import { useCallback, useId, useMemo, useState } from "react";
import { ArrowRightIcon, CalendarIcon, PinIcon, SearchIcon, SeatIcon, SwapIcon } from "@/components/icons";
import { useVehicleChoiceListener } from "@/lib/use-vehicle-choice";
import { announceVehicleChoice } from "@/lib/vehicle-choice";
import { searchLabels, type SearchLabels } from "@/lib/i18n/search-labels";

type RoutePair = { origin: string; destination: string };
type VehicleOption = { slug: string; name: string };

type Props = {
  routes: RoutePair[];
  today: string; // YYYY-MM-DD, Lagos
  maxDate: string;
  vehicleTypes: VehicleOption[];
  defaults: { from?: string; to?: string; date?: string; vehicle?: string };
  variant?: "hero" | "compact";
  /** Field text in the visitor's language (English by default). */
  labels?: SearchLabels;
  /** Fixed id for the vehicle field, so the home page ride cards can scroll to it. */
  vehicleFieldId?: string;
};

/**
 * Origin, destination, date, and an optional vehicle type. Submits as a plain GET to /search, so it works
 * before JavaScript loads; with JavaScript, Next's <Form> navigates client-side.
 */
export function SearchForm({ routes, today, maxDate, vehicleTypes, defaults, variant = "hero", vehicleFieldId, labels = searchLabels("en") }: Props) {
  const l = labels;
  const generatedVehicleId = useId();
  const ids = { from: useId(), to: useId(), date: useId(), vehicle: vehicleFieldId ?? generatedVehicleId };
  const origins = useMemo(() => [...new Set(routes.map((r) => r.origin))].sort(), [routes]);
  const destinationsFrom = (origin: string) =>
    [...new Set(routes.filter((r) => r.origin === origin).map((r) => r.destination))].sort();

  const [from, setFrom] = useState(() => (defaults.from && origins.includes(defaults.from) ? defaults.from : ""));
  const [to, setTo] = useState(() =>
    defaults.to && from && destinationsFrom(from).includes(defaults.to) ? defaults.to : "",
  );
  const [date, setDate] = useState(defaults.date ?? today);
  const [vehicle, setVehicle] = useState(() =>
    defaults.vehicle && vehicleTypes.some((v) => v.slug === defaults.vehicle) ? defaults.vehicle : "",
  );

  // A ride card on the home page picked a vehicle.
  const onCardChoice = useCallback(
    (slug: string) => setVehicle(vehicleTypes.some((v) => v.slug === slug) ? slug : ""),
    [vehicleTypes],
  );
  useVehicleChoiceListener(onCardChoice);

  function changeVehicle(next: string) {
    setVehicle(next);
    announceVehicleChoice(next);
  }

  const destinations = from ? destinationsFrom(from) : [];
  const canSwap = Boolean(from && to);

  function changeOrigin(next: string) {
    setFrom(next);
    if (!destinationsFrom(next).includes(to)) setTo("");
  }

  function swap() {
    const nextFrom = to;
    const nextTo = from;
    setFrom(nextFrom);
    setTo(destinationsFrom(nextFrom).includes(nextTo) ? nextTo : "");
  }

  const compact = variant === "compact";

  return (
    <Form
      action="/search"
      className={
        compact
          ? "grid gap-2 lg:grid-cols-[1fr_auto_1fr_minmax(11.5rem,0.8fr)_minmax(10rem,0.8fr)_auto] lg:items-center"
          : "grid gap-3 lg:grid-cols-[1fr_auto_1fr_minmax(12rem,0.85fr)_minmax(10.5rem,0.85fr)_auto] lg:items-center"
      }
      aria-label={l["search.aria"]}
    >
      <FieldShell label={l["search.from"]} htmlFor={ids.from} icon={<PinIcon className="size-4" />}>
        <select
          id={ids.from}
          name="from"
          required
          value={from}
          onChange={(e) => changeOrigin(e.target.value)}
          className="field pl-10"
        >
          <option value="" disabled>
            {l["search.leavingFrom"]}
          </option>
          {origins.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>
      </FieldShell>

      <button
        type="button"
        onClick={swap}
        disabled={!canSwap}
        aria-label={l["search.swap"]}
        className="mx-auto -my-3 grid size-10 place-items-center rounded-full border border-white/10 bg-ink-800 text-mist-300 transition hover:border-accent/60 hover:text-accent disabled:opacity-40 disabled:hover:border-white/10 disabled:hover:text-mist-300 lg:my-0 motion-safe:hover:rotate-180 motion-safe:duration-500"
      >
        <SwapIcon className="size-4 lg:rotate-90" />
      </button>

      <FieldShell label={l["search.to"]} htmlFor={ids.to} icon={<PinIcon className="size-4" />}>
        <select
          id={ids.to}
          name="to"
          required
          value={to}
          onChange={(e) => setTo(e.target.value)}
          disabled={!from}
          className="field pl-10 disabled:opacity-60"
        >
          <option value="" disabled>
            {from ? l["search.goingTo"] : l["search.chooseFromFirst"]}
          </option>
          {destinations.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>
      </FieldShell>

      <FieldShell label={l["search.date"]} htmlFor={ids.date} icon={<CalendarIcon className="size-4" />}>
        <input
          id={ids.date}
          type="date"
          name="date"
          required
          min={today}
          max={maxDate}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="field pl-10 [color-scheme:dark]"
        />
      </FieldShell>

      <FieldShell label={l["search.vehicle"]} htmlFor={ids.vehicle} icon={<SeatIcon className="size-4" />}>
        <select
          id={ids.vehicle}
          name="vehicle"
          value={vehicle}
          onChange={(e) => changeVehicle(e.target.value)}
          className="field pl-10"
        >
          <option value="">{l["search.anyVehicle"]}</option>
          {vehicleTypes.map((v) => (
            <option key={v.slug} value={v.slug}>
              {v.name}
            </option>
          ))}
        </select>
      </FieldShell>

      <button type="submit" className={`btn-primary ${compact ? "h-12" : "h-14 px-6 text-base"}`} disabled={!from || !to}>
        <SearchIcon className="size-5" />
        <span>{compact ? l["search.update"] : l["search.find"]}</span>
        {!compact && <ArrowRightIcon className="size-4" />}
      </button>
    </Form>
  );
}

function FieldShell({
  label,
  htmlFor,
  icon,
  children,
}: {
  label: string;
  htmlFor: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <label
        htmlFor={htmlFor}
        className="pointer-events-none absolute top-2 left-10 text-[0.68rem] font-medium tracking-wider text-mist-400 uppercase"
      >
        {label}
      </label>
      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-accent/80">{icon}</span>
      {children}
    </div>
  );
}
