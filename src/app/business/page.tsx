import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { createInvite, leaveCompany, removeMember, revokeInvite, setMemberRole } from "@/app/business/actions";
import { CopyButton } from "@/components/account/account-forms";
import { ActionButton, CompanyForm } from "@/components/business/business-forms";
import { BookingSkeleton } from "@/components/booking/booking-states";
import { CheckIcon } from "@/components/icons";
import { SIGN_IN } from "@/lib/auth/paths";
import { getPassengerSession, siteOrigin } from "@/lib/auth/passenger";
import { type Company, isMonth, lagosMonth, monthLabel, monthRange, netSpend, shiftMonth, summariseReport } from "@/lib/business/company";
import { getCompanyReport, getMyCompany } from "@/lib/business/data";
import { formatNaira } from "@/lib/money";
import { formatShortDate, formatTime } from "@/lib/time";

export const metadata: Metadata = {
  title: "Jeje Business: company travel accounts",
  description: "One company account for your staff's bus seats and charters, with a monthly travel report and CSV export.",
};

const BENEFITS = [
  "Staff book with their own Jeje accounts and mark trips as work trips.",
  "One monthly report of every work trip: who travelled, where, and what it cost after refunds.",
  "Download the report as CSV for your accounts team.",
  "Invite staff with a link. Remove them when they leave, and their past work trips stay on your report.",
  "Hire whole vehicles, including the Prestige Sprinter, for team trips and events.",
];

const NOTICES: Record<string, string> = {
  created: "Your company account is ready. Invite your staff below.",
  joined: "You've joined your company on Jeje. Mark trips as work trips from each booking page.",
  left: "You've left the company. Your past work trips stay on its report.",
};

export default function BusinessPage(props: PageProps<"/business">) {
  return (
    <main id="main" className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
      <header className="space-y-3">
        <p className="text-xs font-medium tracking-[0.2em] text-accent uppercase">Jeje Business</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Company travel, in one place</h1>
        <p className="max-w-2xl text-mist-300">For companies whose staff travel between cities. Same fares as everyone else, one report for your accounts team.</p>
      </header>
      <Suspense fallback={<BookingSkeleton label="Loading your company…" />}>
        <BusinessView searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function BusinessView({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await io(); // the report month depends on today
  const params = await searchParams;
  const notice = typeof params.notice === "string" ? NOTICES[params.notice] : undefined;
  const session = await getPassengerSession();
  const company = session.status === "passenger" ? await getMyCompany() : null;
  const banner = notice && (
    <p role="status" className="rounded-2xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm">
      {notice}
    </p>
  );

  if (!company) {
    return (
      <div className="space-y-6">
        {banner}
        <div className="grid gap-6 md:grid-cols-2">
          <section className="space-y-3" aria-labelledby="why-title">
            <h2 id="why-title" className="font-display text-xl font-semibold">
              What you get
            </h2>
            <ul className="space-y-2.5">
              {BENEFITS.map((b) => (
                <li key={b} className="flex gap-3 text-sm text-mist-200">
                  <CheckIcon className="mt-0.5 size-4 shrink-0 text-accent" />
                  {b}
                </li>
              ))}
            </ul>
            <p className="text-sm text-mist-400">Free to set up. Got an invite link from your company? Open it to join.</p>
          </section>
          <section className="card space-y-4 p-6" aria-labelledby="start-title">
            <h2 id="start-title" className="font-display text-lg font-semibold">
              Set up your company
            </h2>
            {session.status === "passenger" ? (
              <CompanyForm defaultEmail={session.profile.email ?? ""} />
            ) : (
              <>
                <p className="text-sm text-mist-400">Sign in with your Jeje account first. You&apos;ll be the company&apos;s travel admin.</p>
                <Link href={`${SIGN_IN}?next=/business`} className="btn-primary">
                  Sign in to start
                </Link>
              </>
            )}
          </section>
        </div>
      </div>
    );
  }

  const me = session.status === "passenger" ? session.profile.userId : "";
  return (
    <div className="space-y-6">
      {banner}
      <section className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between" aria-labelledby="company-title">
        <div>
          <h2 id="company-title" className="font-display text-xl font-semibold" data-testid="company-name">
            {company.name}
          </h2>
          <p className="text-sm text-mist-400">
            {company.rcNumber ? `${company.rcNumber} · ` : ""}
            {company.role === "admin" ? "You're a travel admin" : "You're a member"} · reports go to {company.billingEmail}
          </p>
        </div>
        <ActionButton action={leaveCompany.bind(null, me)} pendingText="Leaving…" className="btn-ghost shrink-0 text-sm" confirm={`Leave ${company.name} on Jeje?`}>
          Leave company
        </ActionButton>
      </section>
      {company.role === "admin" ? (
        <AdminView company={company} me={me} month={isMonth(params.month) ? params.month : lagosMonth(new Date())} />
      ) : (
        <section className="card space-y-2 p-5 text-sm" aria-labelledby="how-title">
          <h2 id="how-title" className="font-display text-lg font-semibold">
            How to book for work
          </h2>
          <p className="text-mist-300">Book as usual. On your booking or charter page, choose &ldquo;Mark as a work trip&rdquo;. Your travel admin then sees it in the company report.</p>
          <Link href="/account" className="text-accent underline-offset-4 hover:underline">
            Go to my trips
          </Link>
        </section>
      )}
    </div>
  );
}

async function AdminView({ company, me, month }: { company: Company; me: string; month: string }) {
  const { from, to } = monthRange(month);
  const [rows, origin] = await Promise.all([getCompanyReport(from, to), siteOrigin()]);
  const s = summariseReport(rows);
  const thisMonth = lagosMonth(new Date());
  return (
    <>
      <section className="space-y-4" aria-labelledby="report-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="report-title" className="font-display text-xl font-semibold">
            Travel report: {monthLabel(month)}
          </h2>
          <nav aria-label="Report month" className="flex items-center gap-2 text-sm">
            <Link href={`/business?month=${shiftMonth(month, -1)}`} className="btn-ghost px-3 py-1.5">
              ← {monthLabel(shiftMonth(month, -1))}
            </Link>
            {month < thisMonth && (
              <Link href={`/business?month=${shiftMonth(month, 1)}`} className="btn-ghost px-3 py-1.5">
                {monthLabel(shiftMonth(month, 1))} →
              </Link>
            )}
            <a href={`/business/report?month=${month}`} className="btn-primary px-3 py-1.5" download>
              Download CSV
            </a>
          </nav>
        </div>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="report-summary">
          {[
            ["Spent", formatNaira(s.spentNgn)],
            ["Bus trips", String(s.seatTrips)],
            ["Charters", String(s.charters)],
            ["Refunded", formatNaira(s.refundedNgn)],
          ].map(([label, value]) => (
            <div key={label} className="card p-4">
              <dt className="text-xs tracking-wider text-mist-400 uppercase">{label}</dt>
              <dd className="mt-1 font-display text-2xl font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {rows.length === 0 ? (
          <p className="card p-5 text-sm text-mist-400">No work trips this month yet.</p>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[40rem] text-sm" data-testid="report-trips">
              <caption className="sr-only">Work trips in {monthLabel(month)}</caption>
              <thead>
                <tr className="text-left text-xs text-mist-400">
                  {["Date", "Traveller", "Trip", "Reference", "Net"].map((h) => (
                    <th key={h} scope="col" className={`px-4 py-3 font-medium ${h === "Net" ? "text-right" : ""}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.code} className="border-t border-white/5">
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      {formatShortDate(r.travelAt)}, {formatTime(r.travelAt)}
                    </td>
                    <td className="px-4 py-2.5">{r.traveller}</td>
                    <td className="px-4 py-2.5">
                      {r.origin} → {r.destination}
                      <span className="block text-xs text-mist-500">
                        {r.kind === "charter" ? `Charter, ${r.seats} people` : `${r.seats} seat${r.seats === 1 ? "" : "s"}`}
                        {r.status === "cancelled" ? " · cancelled" : ""}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs">{r.code}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatNaira(netSpend(r))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {s.byTraveller.length > 1 && (
          <div className="card p-5">
            <h3 className="mb-2 text-sm font-semibold">By traveller</h3>
            <ul className="divide-y divide-white/5 text-sm">
              {s.byTraveller.map((p) => (
                <li key={p.email || p.name} className="flex justify-between py-2">
                  <span>
                    {p.name} <span className="text-xs text-mist-500">({p.trips} trip{p.trips === 1 ? "" : "s"})</span>
                  </span>
                  <span className="tabular-nums">{formatNaira(p.spentNgn)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <div className="card space-y-3 p-5" aria-labelledby="people-title">
          <h2 id="people-title" className="font-display text-lg font-semibold">
            People ({company.members?.length ?? 0})
          </h2>
          <ul className="divide-y divide-white/5" data-testid="company-members">
            {(company.members ?? []).map((m) => (
              <li key={m.userId} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span>
                  {m.name ?? m.email}
                  {m.userId === me ? " (you)" : ""}
                  <span className="block text-xs text-mist-500">
                    {m.email} · {m.role === "admin" ? "Admin" : "Member"}
                  </span>
                </span>
                {m.userId !== me && (
                  <span className="flex gap-2">
                    <ActionButton action={setMemberRole.bind(null, m.userId, m.role === "admin" ? "member" : "admin")} pendingText="Saving…" className="btn-ghost px-3 py-1 text-xs">
                      {m.role === "admin" ? "Make member" : "Make admin"}
                    </ActionButton>
                    <ActionButton action={removeMember.bind(null, m.userId)} pendingText="Removing…" className="btn-ghost px-3 py-1 text-xs text-danger" confirm={`Remove ${m.name ?? m.email}?`}>
                      Remove
                    </ActionButton>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
        <div className="card space-y-3 p-5" aria-labelledby="invite-title">
          <h2 id="invite-title" className="font-display text-lg font-semibold">
            Invite staff
          </h2>
          <p className="text-sm text-mist-400">Each link works once, for 7 days. Send it on WhatsApp or email.</p>
          <ActionButton action={createInvite} pendingText="Making a link…" className="btn-primary text-sm">
            Make an invite link
          </ActionButton>
          <ul className="space-y-2" data-testid="company-invites">
            {(company.invites ?? []).map((i) => {
              const url = `${origin}/business/join/${i.token}`;
              return (
                <li key={i.token} className="rounded-2xl border border-white/10 p-3 text-sm">
                  <p className="font-mono text-xs break-all" data-testid="invite-url">
                    {url}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-xs text-mist-500">Until {formatShortDate(i.expiresAt)}</span>
                    <span className="flex gap-2">
                      <CopyButton text={url} label="Copy" />
                      <ActionButton action={revokeInvite.bind(null, i.token)} pendingText="…" className="btn-ghost px-3 py-1.5 text-sm">
                        Cancel
                      </ActionButton>
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </>
  );
}
