"use client";

import Form from "next/form";
import { useId, useMemo, useState } from "react";
import { ArrowRightIcon, CalendarIcon, PinIcon, SearchIcon, SwapIcon } from "@/components/icons";

type RoutePair = { origin: string; destination: string };

type Props = {
  routes: RoutePair[];
  today: string; // YYYY-MM-DD, Lagos
  maxDate: string;
  defaults: { from?: string; to?: string; date?: string };
  variant?: "hero" | "compact";
};

/**
 * Origin, destination, and date. Submits as a plain GET to /search, so it works
 * before JavaScript loads; with JavaScript, Next's <Form> navigates client-side.
 */
export function SearchForm({ routes, today, maxDate, defaults, variant = "hero" }: Props) {
  const ids = { from: useId(), to: useId(), date: useId() };
  const origins = useMemo(() => [...new Set(routes.map((r) => r.origin))].sort(), [routes]);
  const destinationsFrom = (origin: string) =>
    [...new Set(routes.filter((r) => r.origin === origin).map((r) => r.destination))].sort();

  const [from, setFrom] = useState(() => (defaults.from && origins.includes(defaults.from) ? defaults.from : ""));
  const [to, setTo] = useState(() =>
    defaults.to && from && destinationsFrom(from).includes(defaults.to) ? defaults.to : "",
  );
  const [date, setDate] = useState(defaults.date ?? today);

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
          ? "grid gap-2 sm:grid-cols-[1fr_auto_1fr_minmax(10rem,0.8fr)_auto] sm:items-center"
          : "grid gap-3 md:grid-cols-[1fr_auto_1fr_minmax(11rem,0.8fr)_auto] md:items-center"
      }
      aria-label="Search trips"
    >
      <FieldShell label="From" htmlFor={ids.from} icon={<PinIcon className="size-4" />}>
        <select
          id={ids.from}
          name="from"
          required
          value={from}
          onChange={(e) => changeOrigin(e.target.value)}
          className="field pl-10"
        >
          <option value="" disabled>
            Leaving from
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
        aria-label="Swap origin and destination"
        className="mx-auto -my-3 grid size-10 place-items-center rounded-full border border-white/10 bg-ink-800 text-mist-300 transition hover:border-accent/60 hover:text-accent disabled:opacity-40 disabled:hover:border-white/10 disabled:hover:text-mist-300 md:my-0 motion-safe:hover:rotate-180 motion-safe:duration-500"
      >
        <SwapIcon className="size-4 md:rotate-90" />
      </button>

      <FieldShell label="To" htmlFor={ids.to} icon={<PinIcon className="size-4" />}>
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
            {from ? "Going to" : "Choose a departure city first"}
          </option>
          {destinations.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>
      </FieldShell>

      <FieldShell label="Travel date" htmlFor={ids.date} icon={<CalendarIcon className="size-4" />}>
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

      <button type="submit" className={`btn-primary ${compact ? "h-12" : "h-14 px-6 text-base"}`} disabled={!from || !to}>
        <SearchIcon className="size-5" />
        <span>{compact ? "Update" : "Find trips"}</span>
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
