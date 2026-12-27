import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { DailyBarChart } from "@/components/operator/daily-bar-chart";
import { TripRows } from "@/components/operator/trip-rows";
import { EmptyState, ListSkeleton, Notice, PageHeader, StatCard } from "@/components/operator/ui";
import { formatNaira } from "@/lib/money";
import { requireOperator } from "@/lib/operator/auth";
import { parsePeriod, periodRange, periodTotals, type DashboardPeriod } from "@/lib/operator/dashboard";
import { getDailyStats, getDashboard, listTrips } from "@/lib/operator/data";
import { addDays, formatLongDate, lagosDateString, lagosLocalToUtc } from "@/lib/time";
import { AlertsPanel } from "@/components/safety/alerts-panel";
import { listOpenAlerts } from "@/lib/safety/data";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage(props: PageProps<"/operator">) {
  return (
    <div className="space-y-6">
      <Suspense
        fallback={
          <div className="space-y-6">
            <div className="skeleton h-12 w-64" />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="skeleton h-28" />
              ))}
            </div>
            <ListSkeleton />
          </div>
        }
      >
        <Dashboard searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const operator = await requireOperator("/operator");
  const { notice, period: rawPeriod } = await searchParams;
  const period = parsePeriod(rawPeriod);
  await io(); // "today" depends on the current time
  const today = lagosDateString();
  const range = periodRange(period, today);
  const [stats, trips, daily, alerts] = await Promise.all([
    getDashboard(today),
    listTrips(lagosLocalToUtc(today, "00:00")!, lagosLocalToUtc(addDays(today, 1), "00:00")!),
    getDailyStats(range.from, range.to),
    listOpenAlerts(),
  ]);
  const totals = periodTotals(daily);
  const loadPct = stats.seatsToday ? Math.round((stats.seatsSoldToday / stats.seatsToday) * 100) : 0;
  const firstName = operator.fullName.split(" ")[0];

  return (
    <>
      <PageHeader title={`Good to see you, ${firstName}`} description={formatLongDate(today)} action={{ href: "/operator/trips/new", label: "Add trip" }} />

      {notice === "owner-only" && <Notice>That page is for the owner only.</Notice>}

      <AlertsPanel alerts={alerts} />

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.revenueTodayNgn !== null ? (
          <StatCard label="Revenue today" value={formatNaira(stats.revenueTodayNgn)} detail={`${stats.bookingsPaidToday} paid booking${stats.bookingsPaidToday === 1 ? "" : "s"}`} />
        ) : (
          <StatCard label="Paid bookings today" value={stats.bookingsPaidToday} detail="Money figures are for the owner" />
        )}
        <StatCard label="Seats sold today" value={`${stats.seatsSoldToday}/${stats.seatsToday}`} detail={`${loadPct}% of today's seats`} />
        <StatCard label="Departures today" value={stats.tripsToday} detail={`${stats.upcomingTrips} upcoming in total`} />
        <StatCard
          label="Live holds"
          value={<span className={stats.liveHolds > 0 ? "text-held" : undefined}>{stats.liveHolds}</span>}
          detail="Seats reserved for 10 minutes, unpaid"
        />
      </dl>

      <section aria-labelledby="trends-title" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="trends-title" className="font-display text-lg font-semibold">
            {period === "week" ? "Last 7 days" : "Last 30 days"}
          </h2>
          <PeriodSwitch period={period} />
        </div>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="period-totals">
          {totals.revenueNgn !== null && (
            <StatCard label="Revenue" value={formatNaira(totals.revenueNgn)} detail="After refunds" />
          )}
          <StatCard label="Paid bookings" value={totals.bookingsPaid} detail={`${totals.seatsSold} seats sold`} />
          <StatCard label="Cancellations" value={totals.cancellations} detail="Refunded from passengers' accounts" />
          <StatCard
            label="Rating"
            value={totals.averageStars === null ? "None yet" : `${totals.averageStars.toFixed(1)} ★`}
            detail={`${totals.ratings} rating${totals.ratings === 1 ? "" : "s"}`}
          />
        </dl>
        <div className="grid gap-4 lg:grid-cols-2">
          <DailyBarChart title="Seats sold" kind="count" points={daily.map((d) => ({ day: d.day, value: d.seatsSold }))} testId="chart-seats" />
          {totals.revenueNgn !== null ? (
            <DailyBarChart title="Revenue" kind="naira" points={daily.map((d) => ({ day: d.day, value: d.revenueNgn ?? 0 }))} testId="chart-revenue" />
          ) : (
            <DailyBarChart title="Paid bookings" kind="count" points={daily.map((d) => ({ day: d.day, value: d.bookingsPaid }))} testId="chart-bookings" />
          )}
        </div>
        <p className="text-xs text-mist-500">Days are Lagos calendar days, counted by when the booking was paid.</p>
      </section>

      <section aria-labelledby="today-trips" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <h2 id="today-trips" className="font-display text-lg font-semibold">
            Today&apos;s departures
          </h2>
          <Link href={`/operator/trips?date=${addDays(today, 1)}`} className="text-sm text-mist-400 hover:text-accent">
            Tomorrow →
          </Link>
        </div>
        {trips.length ? (
          <TripRows trips={trips} />
        ) : (
          <EmptyState title="No departures today">
            <Link href="/operator/trips/new" className="text-accent hover:underline">
              Schedule a trip
            </Link>
          </EmptyState>
        )}
      </section>
    </>
  );
}

function PeriodSwitch({ period }: { period: DashboardPeriod }) {
  const options: { value: DashboardPeriod; label: string }[] = [
    { value: "week", label: "Week" },
    { value: "month", label: "Month" },
  ];
  return (
    <nav aria-label="Period" className="flex gap-1 rounded-full border border-white/10 p-1">
      {options.map((o) => (
        <Link
          key={o.value}
          href={o.value === "week" ? "/operator" : "/operator?period=month"}
          aria-current={o.value === period ? "page" : undefined}
          className={`rounded-full px-3 py-1 text-sm ${o.value === period ? "bg-accent/15 text-accent" : "text-mist-400 hover:text-mist-200"}`}
        >
          {o.label}
        </Link>
      ))}
    </nav>
  );
}
