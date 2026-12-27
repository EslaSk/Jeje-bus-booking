import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { joinCompany } from "@/app/business/actions";
import { BookingSkeleton } from "@/components/booking/booking-states";
import { ActionButton } from "@/components/business/business-forms";
import { SIGN_IN } from "@/lib/auth/paths";
import { getPassengerSession } from "@/lib/auth/passenger";
import { INVITE_TOKEN } from "@/lib/business/company";
import { getCompanyInvite, getMyCompany } from "@/lib/business/data";

export const metadata: Metadata = { title: "Join your company on Jeje", robots: { index: false } };

export default function JoinPage(props: PageProps<"/business/join/[token]">) {
  return (
    <main id="main" className="mx-auto max-w-lg px-4 py-10 sm:px-6">
      <Suspense fallback={<BookingSkeleton label="Checking your invite…" />}>
        <JoinView params={props.params} />
      </Suspense>
    </main>
  );
}

async function JoinView({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = INVITE_TOKEN.test(token) ? await getCompanyInvite(token) : null;
  if (!invite) {
    return (
      <div className="card space-y-3 p-6 text-center">
        <h1 className="font-display text-xl font-semibold">This invite doesn&apos;t work</h1>
        <p className="text-sm text-mist-400">It has expired or was already used. Ask your travel admin for a new link.</p>
        <Link href="/business" className="btn-ghost">
          About Jeje Business
        </Link>
      </div>
    );
  }
  const session = await getPassengerSession();
  const current = session.status === "passenger" ? await getMyCompany() : null;
  return (
    <div className="card space-y-4 p-6 text-center">
      <p className="text-xs font-medium tracking-[0.2em] text-accent uppercase">Jeje Business</p>
      <h1 className="font-display text-2xl font-semibold" data-testid="invite-company">
        Join {invite.company}
      </h1>
      <p className="text-sm text-mist-400">You&apos;ll keep your own Jeje account. Trips you mark as work trips go on {invite.company}&apos;s travel report. Personal trips stay private.</p>
      {session.status !== "passenger" ? (
        <Link href={`${SIGN_IN}?next=/business/join/${token}`} className="btn-primary">
          Sign in to join
        </Link>
      ) : current ? (
        <p className="text-sm text-mist-300">You&apos;re already in {current.name}. Leave it first to join another company.</p>
      ) : (
        <ActionButton action={joinCompany.bind(null, token)} pendingText="Joining…" className="btn-primary">
          Join {invite.company}
        </ActionButton>
      )}
    </div>
  );
}
