import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { TripRows } from "@/components/operator/trip-rows";
import { EmptyState, ListSkeleton, Notice, PageHeader, StatCard } from "@/components/operator/ui";
import { formatNaira } from "@/lib/money";
import { requireOperator } from "@/lib/operator/auth";
import { getDashboard, listTrips } from "@/lib/operator/data";
import { addDays, formatLongDate, lagosDateString, lagosLocalToUtc } from "@/lib/time";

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
  const { notice } = await searchParams;
  await io(); // "today" depends on the current time
  const today = lagosDateString();
  const [stats, trips] = await Promise.all([
    getDashboard(today),
    listTrips(lagosLocalToUtc(today, "00:00")!, lagosLocalToUtc(addDays(today, 1), "00:00")!),
  ]);
  const loadPct = stats.seatsToday ? Math.round((stats.seatsSoldToday / stats.seatsToday) * 100) : 0;
  const firstName = operator.fullName.split(" ")[0];

  return (
    <>
      <PageHeader title={`Good to see you, ${firstName}`} description={formatLongDate(today)} action={{ href: "/operator/trips/new", label: "Add trip" }} />

      {notice === "owner-only" && <Notice>That page is for the owner only.</Notice>}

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
