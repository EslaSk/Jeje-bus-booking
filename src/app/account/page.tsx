import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { removeSavedPassenger, signOutPassenger } from "./actions";
import { CopyButton, DeleteAccountForm, SavedPassengerForm } from "@/components/account/account-forms";
import { ArrowRightIcon, TicketIcon, UserIcon } from "@/components/icons";
import { VehicleGlyph } from "@/components/vehicle-glyph";
import { loyaltyTrips, rebookHref, splitAccountTrips } from "@/lib/account";
import { requirePassenger, siteOrigin, type PassengerProfile } from "@/lib/auth/passenger";
import { ACCOUNT, MESSAGES, REGISTER } from "@/lib/auth/paths";
import { CHARTER_STATUS_LABELS } from "@/lib/charter/charters";
import { listMyCharters, type Charter } from "@/lib/charter/data";
import { listMyParcels, type Parcel } from "@/lib/express/data";
import { PARCEL_STATUS_LABELS } from "@/lib/express/parcels";
import { getMyReferrals, type Referrals } from "@/lib/booking-quote";
import { computeLoyalty, LOYALTY_LEVELS, type LoyaltySummary } from "@/lib/loyalty";
import { listAccountBookings, myTripStatuses, myWaitlist, type AccountBooking, type WaitlistEntry } from "@/lib/bookings";
import { tripStatus, type TripUpdate } from "@/lib/trip-status";
import { maskId } from "@/lib/identity";
import { formatNaira } from "@/lib/money";
import { formatNigerianPhone } from "@/lib/passenger";
import { quoteRefund } from "@/lib/refunds";
import { createClient } from "@/lib/supabase/server";
import { listMyThreads } from "@/lib/support/data";
import { hasUnreadReply } from "@/lib/support/messages";
import { formatLongDate, formatShortDate, formatTime, lagosDateString } from "@/lib/time";

export const metadata: Metadata = { title: "My account", robots: { index: false } };

const NOTICES: Record<string, string> = {
  profile: "Your details are saved.",
  password: "Your new password is saved.",
};

export default function AccountPage(props: PageProps<"/account">) {
  return (
    <main id="main" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <Suspense fallback={<AccountSkeleton />}>
        <AccountView searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

type SavedTraveller = { id: string; full_name: string; phone: string; email: string | null };

async function AccountView({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const profile = await requirePassenger(ACCOUNT);
  const params = await searchParams;
  const notice = typeof params.notice === "string" ? NOTICES[params.notice] : undefined;

  const supabase = await createClient();
  await io(); // parcel expiry and trip status depend on the current time
  const [bookings, referrals, origin, saved, threads, statuses, waitlist, parcels, charters] = await Promise.all([
    listAccountBookings(profile.userId),
    getMyReferrals(),
    siteOrigin(),
    supabase
      .from("saved_passengers")
      .select("id, full_name, phone, email")
      .order("created_at")
      .returns<SavedTraveller[]>()
      .then(({ data, error }) => {
        if (error) throw new Error(`Could not load saved travellers: ${error.message}`);
        return data ?? [];
      }),
    listMyThreads(),
    myTripStatuses(),
    myWaitlist(),
    listMyParcels(profile.userId),
    listMyCharters(profile.userId),
  ]);
  const unread = threads.filter(hasUnreadReply).length;
  const trips = splitAccountTrips(bookings);
  const loyalty = computeLoyalty({ signupAt: profile.memberSince, trips: loyaltyTrips(bookings), now: new Date() });
  const referralLink = `${origin}${REGISTER}?ref=${profile.referralCode}`;
  const today = lagosDateString();

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-mist-400">Member since {formatLongDate(profile.memberSince)}</p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">Hello, {profile.fullName.split(" ")[0]}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={MESSAGES} className="btn-ghost px-4 py-2 text-sm" data-testid="account-messages">
            Messages
            {unread > 0 && (
              <span className="rounded-full bg-accent px-1.5 text-xs font-semibold text-ink-950" aria-label={`${unread} new`}>
                {unread}
              </span>
            )}
          </Link>
          <form action={signOutPassenger}>
            <button type="submit" className="btn-ghost px-4 py-2 text-sm">
              Sign out
            </button>
          </form>
        </div>
      </header>

      {notice && (
        <p role="status" className="rounded-2xl border border-accent/30 bg-accent/10 px-4 py-3 text-sm text-mist-100">
          {notice}
        </p>
      )}

      <section aria-label="Your travel at a glance" className="grid gap-4 sm:grid-cols-3">
        <Stat label="Trips taken" value={trips.tripsTaken} detail={trips.tripsTaken === 1 ? "journey completed" : "journeys completed"} testId="trips-taken" />
        <Stat label="Upcoming" value={trips.upcoming.length} detail={trips.upcoming.length === 1 ? "trip booked" : "trips booked"} />
        <Stat label="Loyalty points" value={loyalty.points.toLocaleString("en-NG")} detail={`this loyalty year · ${loyalty.name}`} testId="loyalty-points" />
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <LoyaltyCard loyalty={loyalty} />
        <ReferralCard code={profile.referralCode} link={referralLink} referrals={referrals} />
      </div>

      <section aria-labelledby="upcoming-title" className="space-y-3">
        <h2 id="upcoming-title" className="font-display text-xl font-semibold">
          Upcoming trips
        </h2>
        {trips.upcoming.length === 0 ? (
          <div className="card flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-mist-300">No upcoming trips. Where to next?</p>
            <Link href="/" className="btn-primary px-4 py-2 text-sm">
              Find a trip
              <ArrowRightIcon className="size-4" />
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {trips.upcoming.map((b) => (
              <TripRow key={b.bookingId} booking={b} update={statuses.get(b.tripId)}>
                <Link href={`/bookings/${b.reference}`} className="btn-primary px-4 py-2 text-sm">
                  <TicketIcon className="size-4" />
                  Tickets
                </Link>
                <Link href={`/bookings/${b.reference}/cancel`} className="btn-ghost px-4 py-2 text-sm">
                  Cancel
                  <span className="text-xs text-mist-500">({refundHint(b)})</span>
                </Link>
              </TripRow>
            ))}
          </ul>
        )}
      </section>

      {waitlist.length > 0 && <WaitlistSection entries={waitlist} />}
      {charters.length > 0 && <ChartersSection charters={charters} />}
      {parcels.length > 0 && <ParcelsSection parcels={parcels} />}
      <p className="text-sm text-mist-400">
        Travel for work?{" "}
        <Link href="/business" className="text-accent underline-offset-4 hover:underline">
          Jeje Business
        </Link>{" "}
        puts your company&apos;s trips in one report.
      </p>

      <section aria-labelledby="past-title" className="space-y-3">
        <h2 id="past-title" className="font-display text-xl font-semibold">
          Previous trips
        </h2>
        {trips.past.length === 0 ? (
          <p className="text-sm text-mist-400">Your completed trips will show here.</p>
        ) : (
          <ul className="space-y-3">
            {trips.past.map((b) => (
              <TripRow key={b.bookingId} booking={b}>
                <Link href={`/bookings/${b.reference}`} className="btn-ghost px-4 py-2 text-sm">
                  Tickets
                </Link>
                <Link href={rebookHref(b, today)} className="btn-ghost px-4 py-2 text-sm">
                  Book again
                  <ArrowRightIcon className="size-4" />
                </Link>
              </TripRow>
            ))}
          </ul>
        )}
      </section>

      {trips.cancelled.length > 0 && (
        <section aria-labelledby="cancelled-title" className="space-y-3">
          <h2 id="cancelled-title" className="font-display text-xl font-semibold">
            Cancelled
          </h2>
          <ul className="space-y-3">
            {trips.cancelled.map((b) => (
              <TripRow key={b.bookingId} booking={b} muted>
                <span className="text-sm text-mist-400">Refunded {formatNaira(b.refundNgn ?? 0)}</span>
                <Link href={rebookHref(b, today)} className="btn-ghost px-4 py-2 text-sm">
                  Book again
                </Link>
              </TripRow>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <ProfileCard profile={profile} />

        <section aria-labelledby="saved-title" className="card space-y-4 p-5 sm:p-6">
          <div>
            <h2 id="saved-title" className="font-display text-xl font-semibold">
              Saved travellers
            </h2>
            <p className="mt-1 text-sm text-mist-400">People you often book for. Fill their details in one tap at checkout.</p>
          </div>
          {saved.length > 0 && (
            <ul className="divide-y divide-white/5 rounded-2xl border border-white/10">
              {saved.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span>
                    <span className="font-medium">{s.full_name}</span>
                    <span className="block text-mist-400">
                      {formatNigerianPhone(s.phone)}
                      {s.email ? ` · ${s.email}` : ""}
                    </span>
                  </span>
                  <form action={removeSavedPassenger}>
                    <input type="hidden" name="id" value={s.id} />
                    <button type="submit" className="text-sm text-mist-400 underline-offset-4 hover:text-danger hover:underline" aria-label={`Remove ${s.full_name}`}>
                      Remove
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <SavedPassengerForm />
        </section>
      </div>

      <section aria-labelledby="danger-title" className="card space-y-4 border-danger/20 p-5 sm:p-6">
        <h2 id="danger-title" className="font-display text-lg font-semibold">
          Delete account
        </h2>
        <DeleteAccountForm />
      </section>
    </div>
  );
}

function LoyaltyCard({ loyalty }: { loyalty: LoyaltySummary }) {
  return (
    <section aria-labelledby="loyalty-title" className="card space-y-4 p-5 sm:p-6" data-testid="loyalty-card">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="loyalty-title" className="font-display text-xl font-semibold">
            Jeje Loyalty
          </h2>
          <p className="mt-1 text-sm text-mist-400">1 point for every ₦100 you pay on trips you take.</p>
        </div>
        <div className="text-right">
          <p className="font-display text-2xl font-semibold text-accent" data-testid="loyalty-level">
            {loyalty.name}
          </p>
          <p className="text-sm text-mist-300">{loyalty.percent > 0 ? `${loyalty.percent}% off every booking` : "No discount yet"}</p>
        </div>
      </div>

      {loyalty.next ? (
        <div className="space-y-1.5">
          <div className="flex justify-between text-sm">
            <span className="text-mist-300">Next: {loyalty.next.name} ({loyalty.next.percent}% off)</span>
            <span className="text-mist-400">
              {loyalty.next.tripsNeeded > 0
                ? `${loyalty.next.tripsNeeded} more trip${loyalty.next.tripsNeeded === 1 ? "" : "s"}`
                : `${loyalty.next.pointsNeeded.toLocaleString("en-NG")} more points`}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label={`Progress to ${loyalty.next.name}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={loyalty.next.progressPercent}
            className="h-2 overflow-hidden rounded-full bg-white/10"
          >
            <div className="h-full rounded-full bg-accent" style={{ width: `${loyalty.next.progressPercent}%` }} />
          </div>
        </div>
      ) : (
        <p className="text-sm text-accent">You&apos;re at the top level: 20% off, the most Jeje gives.</p>
      )}

      <ol className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4" aria-label="Loyalty levels">
        {LOYALTY_LEVELS.map((l) => (
          <li
            key={l.level}
            aria-current={l.level === loyalty.level ? "true" : undefined}
            className={`rounded-xl border px-3 py-2 ${l.level === loyalty.level ? "border-accent/60 bg-accent/10" : "border-white/10"}`}
          >
            <span className="block font-medium text-mist-100">
              {l.name} · {l.percent}%
            </span>
            <span className="text-mist-400">
              {l.minPoints > 0 ? `${l.minPoints.toLocaleString("en-NG")} pts` : l.minTrips > 0 ? `${l.minTrips} trips` : "Sign up"}
            </span>
          </li>
        ))}
      </ol>

      <p className="text-xs text-mist-500">
        Your loyalty year resets on {formatLongDate(loyalty.yearEndsAt)}: points start again from 0, and Gold or Platinum
        go back to Silver (10%). Cancelled trips don&apos;t earn points. Loyalty and promo codes together never take off more than 20%.
      </p>
    </section>
  );
}

function ReferralCard({ code, link, referrals }: { code: string; link: string; referrals: Referrals }) {
  const share = `Travel with Jeje! Sign up with my code ${code}: ${link}`;
  return (
    <section aria-labelledby="referral-title" className="card space-y-4 p-5 sm:p-6" data-testid="referral-card">
      <div>
        <h2 id="referral-title" className="font-display text-xl font-semibold">
          Refer a friend
        </h2>
        <p className="mt-1 text-sm text-mist-400">
          When a friend signs up with your code and takes their first trip, your next Comfort ride (Toyota Sienna) has one seat
          at the minibus fare. A free upgrade.
        </p>
      </div>
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 px-4 py-3">
        <span>
          <span className="block text-xs tracking-wider text-mist-500 uppercase">Your code</span>
          <span className="font-mono text-xl font-semibold tracking-widest" data-testid="referral-code">
            {code}
          </span>
        </span>
        <CopyButton text={link} label="Copy link" />
      </div>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(share)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="btn-ghost w-full justify-center py-2 text-sm"
      >
        Share on WhatsApp
      </a>
      <dl className="grid grid-cols-3 gap-2 text-center text-sm">
        <div>
          <dt className="text-xs text-mist-500">Signed up</dt>
          <dd className="font-display text-xl font-semibold">{referrals.invited}</dd>
        </div>
        <div>
          <dt className="text-xs text-mist-500">Travelled</dt>
          <dd className="font-display text-xl font-semibold">{referrals.earned}</dd>
        </div>
        <div>
          <dt className="text-xs text-mist-500">Upgrades left</dt>
          <dd className="font-display text-xl font-semibold text-accent" data-testid="upgrades-left">
            {referrals.available}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function refundHint(b: AccountBooking): string {
  const q = b.amountPaidNgn ? quoteRefund({ paidNgn: b.amountPaidNgn, departureAt: b.departureAt }) : null;
  return q?.cancellable ? `${q.percent}% back` : "no refund";
}

function Stat({ label, value, detail, testId }: { label: string; value: number | string; detail: string; testId?: string }) {
  return (
    <div className="card p-5">
      <p className="text-xs tracking-wider text-mist-500 uppercase">{label}</p>
      <p className="mt-2 font-display text-3xl font-semibold tabular-nums" data-testid={testId}>
        {value}
      </p>
      <p className="mt-1 text-sm text-mist-400">{detail}</p>
    </div>
  );
}

function TripRow({
  booking: b,
  muted = false,
  update,
  children,
}: {
  booking: AccountBooking;
  muted?: boolean;
  /** The latest timing update from the terminal (upcoming trips). */
  update?: TripUpdate;
  children: React.ReactNode;
}) {
  const status = update ? tripStatus(b.departureAt, null, [update]) : null;
  return (
    <li className={`card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 ${muted ? "opacity-70" : ""}`} data-testid="account-trip">
      <div className="flex items-start gap-4">
        <VehicleGlyph slug={b.vehicleTypeSlug} className="mt-1 h-5 w-10 shrink-0 text-accent" />
        <div>
          <p className="flex flex-wrap items-center gap-2 font-display text-lg font-semibold">
            {b.origin} → {b.destination}
            {status && status.label !== "On time" && (
              <span
                className={`rounded-full border px-2 py-0.5 font-sans text-xs font-medium ${status.tone === "warn" ? "border-held/50 text-held" : "border-white/15 text-mist-300"}`}
                data-testid="account-trip-status"
              >
                {status.label}
                {status.tone === "warn" && ` · now ${formatTime(status.expectedDepartureAt)}`}
              </span>
            )}
          </p>
          <p className="text-sm text-mist-400">
            {formatShortDate(b.departureAt)} · {formatTime(b.departureAt)} · {b.originTerminal}
          </p>
          <p className="text-sm text-mist-400">
            {b.vehicleTypeName} · {b.seats.length === 1 ? "Seat" : "Seats"} {b.seats.join(", ")} · <span className="font-mono">{b.reference}</span>
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </li>
  );
}

function ProfileCard({ profile }: { profile: PassengerProfile }) {
  return (
    <section aria-labelledby="profile-title" className="card space-y-4 p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 id="profile-title" className="flex items-center gap-2 font-display text-xl font-semibold">
          <UserIcon className="size-5 text-accent" />
          Your details
        </h2>
        <Link href="/account/profile" className="text-sm text-accent underline-offset-4 hover:underline">
          Edit
        </Link>
      </div>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <Detail label="Name" value={profile.fullName} />
        <Detail label="Email" value={profile.email} />
        <Detail label="Phone" value={formatNigerianPhone(profile.phone)} />
        <Detail
          label={profile.idType === "nin" ? "NIN" : `Passport (${profile.passportCountry})`}
          value={<span className="font-mono">{maskId(profile.idNumber)}</span>}
        />
      </dl>
      <Link href="/account/password" className="inline-block text-sm text-mist-400 underline-offset-4 hover:text-accent hover:underline">
        Change password
      </Link>
    </section>
  );
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs tracking-wider text-mist-500 uppercase">{label}</dt>
      <dd className="mt-0.5 break-words text-mist-100">{value}</dd>
    </div>
  );
}

function AccountSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">
        Loading your account…
      </span>
      <div className="skeleton h-10 w-64" />
      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="skeleton h-28" />
        ))}
      </div>
      <div className="skeleton h-40" />
      <div className="skeleton h-40" />
    </div>
  );
}

function ChartersSection({ charters }: { charters: Charter[] }) {
  return (
    <section aria-labelledby="charters-title" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="charters-title" className="font-display text-xl font-semibold">
          Charters
        </h2>
        <Link href="/charter" className="text-sm text-accent underline-offset-4 hover:underline">
          Hire another
        </Link>
      </div>
      <ul className="space-y-2.5" data-testid="account-charters">
        {charters.slice(0, 10).map((c) => (
          <li key={c.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">
                {c.origin} → {c.destination} <span className="font-mono text-sm text-mist-400">{c.code}</span>
              </p>
              <p className="text-sm text-mist-400">
                {formatShortDate(c.pickupAt)} · {formatTime(c.pickupAt)} · {c.vehicleType.name} · {CHARTER_STATUS_LABELS[c.status]}
              </p>
            </div>
            <Link href={c.status === "pending" ? `/charter/${c.code}/pay` : `/charter/${c.code}`} className="btn-ghost px-4 py-2 text-sm">
              {c.status === "pending" ? "Pay now" : "View"}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ParcelsSection({ parcels }: { parcels: Parcel[] }) {
  return (
    <section aria-labelledby="parcels-title" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="parcels-title" className="font-display text-xl font-semibold">
          Parcels
        </h2>
        <Link href="/express" className="text-sm text-accent underline-offset-4 hover:underline">
          Send another
        </Link>
      </div>
      <ul className="space-y-2.5" data-testid="account-parcels">
        {parcels.slice(0, 10).map((p) => (
          <li key={p.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">
                {p.trip.origin} → {p.trip.destination} <span className="font-mono text-sm text-mist-400">{p.code}</span>
              </p>
              <p className="text-sm text-mist-400">
                {formatShortDate(p.trip.departureAt)} · to {p.receiverName} · {PARCEL_STATUS_LABELS[p.status]}
              </p>
            </div>
            <Link href={p.status === "pending" ? `/express/parcels/${p.code}/pay` : `/express/parcels/${p.code}`} className="btn-ghost px-4 py-2 text-sm">
              {p.status === "pending" ? "Pay now" : "View"}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function WaitlistSection({ entries }: { entries: WaitlistEntry[] }) {
  return (
    <section aria-labelledby="waitlist-title" className="space-y-3">
      <h2 id="waitlist-title" className="font-display text-xl font-semibold">
        Waiting for seats
      </h2>
      <ul className="space-y-2.5" data-testid="account-waitlist">
        {entries.map((w) => (
          <li key={w.tripId} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">
                {w.origin} → {w.destination}
              </p>
              <p className="text-sm text-mist-400">
                {formatShortDate(w.departureAt)} · {formatTime(w.departureAt)} · {w.seats} {w.seats === 1 ? "seat" : "seats"}
                {w.notifiedAt ? " · seats came free, we emailed you" : " · we'll email you when seats free up"}
              </p>
            </div>
            <Link href={w.notifiedAt ? `/trips/${w.tripId}` : `/trips/${w.tripId}/waitlist`} className="btn-ghost px-4 py-2 text-sm">
              {w.notifiedAt ? "Choose seats" : "Manage"}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
