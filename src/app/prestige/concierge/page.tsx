import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { joinConcierge } from "@/app/prestige/actions";
import { CheckIcon } from "@/components/icons";
import { SubmitButton } from "@/components/operator/fields";
import { getPassengerSession } from "@/lib/auth/passenger";
import { formatNaira } from "@/lib/money";
import { CONCIERGE_BENEFITS, getActiveConcierge } from "@/lib/prestige/concierge";
import { CONCIERGE_PRICE_NGN } from "@/lib/pricing";
import { formatLongDate } from "@/lib/time";

export const metadata: Metadata = { title: "Jeje Concierge", description: "A year of 10% off Prestige hires, a named concierge, and lounge access." };

const currentTime = () => Date.now();

const NOTICES: Record<string, string> = {
  member: "You're already a member for more than 30 more days. You can renew in the last month.",
  unavailable: "Membership sign-up isn't available just now. Please try again later.",
};

export default function ConciergePage(props: PageProps<"/prestige/concierge">) {
  return (
    <main id="main" className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
      <header className="space-y-3">
        <p className="text-xs font-medium tracking-[0.2em] text-accent uppercase">Jeje Prestige</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Jeje Concierge</h1>
        <p className="text-mist-300">For people who travel often and want it handled. One yearly fee, no forms.</p>
      </header>
      <section className="card space-y-4 p-6" aria-labelledby="benefits-title">
        <h2 id="benefits-title" className="font-display text-lg font-semibold">
          What you get for {formatNaira(CONCIERGE_PRICE_NGN)} a year
        </h2>
        <ul className="space-y-2.5">
          {CONCIERGE_BENEFITS.map((b) => (
            <li key={b} className="flex gap-3 text-sm">
              <CheckIcon className="mt-0.5 size-4 shrink-0 text-accent" />
              {b}
            </li>
          ))}
        </ul>
        <Suspense fallback={<div className="skeleton h-12" />}>
          <Status searchParams={props.searchParams} />
        </Suspense>
      </section>
      <p className="text-sm">
        <Link href="/prestige" className="text-accent underline-offset-4 hover:underline">
          ← About the Prestige Sprinter
        </Link>
      </p>
    </main>
  );
}

async function Status({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { notice } = await searchParams;
  await io(); // membership dates depend on today
  const session = await getPassengerSession();
  const active = session.status === "passenger" ? await getActiveConcierge(session.profile.userId) : null;
  const renewable = active?.endsAt ? Date.parse(active.endsAt) - currentTime() < 30 * 86_400_000 : true;
  return (
    <div className="space-y-3 border-t border-white/10 pt-4">
      {typeof notice === "string" && NOTICES[notice] && (
        <p role="status" className="rounded-2xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm">
          {NOTICES[notice]}
        </p>
      )}
      {active?.endsAt && (
        <p className="text-sm text-accent" data-testid="concierge-active">
          You&apos;re a member until {formatLongDate(active.endsAt)}.
        </p>
      )}
      {renewable && (
        <form action={joinConcierge}>
          <SubmitButton pendingText="Starting…">{active ? "Renew for another year" : `Join for ${formatNaira(CONCIERGE_PRICE_NGN)}`}</SubmitButton>
        </form>
      )}
    </div>
  );
}
