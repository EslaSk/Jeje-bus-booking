import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { formatNaira } from "@/lib/money";
import { searchHref } from "@/lib/search";
import { addDays, daysBetween } from "@/lib/time";
import type { TripDay } from "@/lib/types";

const weekday = new Intl.DateTimeFormat("en-NG", { weekday: "short", timeZone: "UTC" });
const dayMonth = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", timeZone: "UTC" });

/** A week of travel dates with the lowest fare for each, centred on the chosen date. */
export function DateStrip({
  from,
  to,
  vehicle,
  selected,
  today,
  maxDate,
  days,
}: {
  from: string;
  to: string;
  /** Carried into every date link so the chosen vehicle type sticks. */
  vehicle?: string;
  selected: string;
  today: string;
  maxDate: string;
  days: TripDay[];
}) {
  const earlier = addDays(selected, -7);
  const later = addDays(selected, 7);
  const canGoEarlier = daysBetween(today, selected) > 0;
  const canGoLater = daysBetween(later, maxDate) >= 0;

  return (
    <nav aria-label="Choose a travel date" className="flex items-stretch gap-2">
      <StripArrow
        href={canGoEarlier ? searchHref({ from, to, vehicle, date: daysBetween(today, earlier) < 0 ? today : earlier }) : null}
        label="Earlier dates"
      >
        <ChevronLeftIcon className="size-4" />
      </StripArrow>

      <ol className="flex flex-1 snap-x gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {days.map((day) => {
          const active = day.date === selected;
          const instant = new Date(`${day.date}T12:00:00Z`);
          const none = day.tripCount === 0;
          return (
            <li key={day.date} className="min-w-[5.5rem] flex-1 snap-start">
              <Link
                href={searchHref({ from, to, vehicle, date: day.date })}
                aria-current={active ? "date" : undefined}
                aria-label={`${weekday.format(instant)} ${dayMonth.format(instant)}: ${
                  none ? "no seats available" : `${day.tripCount} trips from ${formatNaira(day.minPriceNgn ?? 0)}`
                }`}
                className={`flex h-full flex-col items-center gap-0.5 rounded-2xl border px-2 py-2.5 text-center transition duration-200 ${
                  active
                    ? "border-accent/70 bg-accent/10 shadow-[0_0_24px_-8px_var(--color-accent)]"
                    : "border-white/[0.07] bg-white/[0.02] hover:border-white/20"
                }`}
              >
                <span className={`text-xs uppercase tracking-wide ${active ? "text-accent" : "text-mist-400"}`}>
                  {day.date === today ? "Today" : weekday.format(instant)}
                </span>
                <span className="font-display font-semibold">{dayMonth.format(instant)}</span>
                <span className={`text-xs tabular-nums ${none ? "text-mist-500" : active ? "text-accent" : "text-mist-300"}`}>
                  {none ? "—" : `from ${formatNaira(day.minPriceNgn ?? 0)}`}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>

      <StripArrow href={canGoLater ? searchHref({ from, to, vehicle, date: later }) : null} label="Later dates">
        <ChevronRightIcon className="size-4" />
      </StripArrow>
    </nav>
  );
}

function StripArrow({ href, label, children }: { href: string | null; label: string; children: React.ReactNode }) {
  const cls = "hidden w-10 shrink-0 place-items-center rounded-2xl border border-white/[0.07] sm:grid";
  if (!href) {
    return (
      <span className={`${cls} text-mist-500/40`} aria-hidden="true">
        {children}
      </span>
    );
  }
  return (
    <Link href={href} aria-label={label} className={`${cls} text-mist-300 transition hover:border-accent/50 hover:text-accent`}>
      {children}
    </Link>
  );
}
