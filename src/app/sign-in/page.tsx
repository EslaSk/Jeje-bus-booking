import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SignInForm, SocialButtons } from "@/components/auth/auth-forms";
import { AuthShell, enabledProviders } from "@/components/auth/auth-shell";
import { getPassengerSession } from "@/lib/auth/passenger";
import { PROFILE, REGISTER, safeNext, withNext } from "@/lib/auth/paths";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

const NOTICES: Record<string, string> = {
  "link-expired": "That link has expired or was already used. Sign in, or ask for a new link.",
  booking: "Sign in or create a free account to book. Your seats stay selected.",
  registered: "Registration successful. Sign in with your email and password to continue.",
  "registered-confirm": "Registration successful. We sent a confirmation link to your email: open it, then sign in here.",
};

export default function SignInPage(props: PageProps<"/sign-in">) {
  return (
    <Suspense fallback={<AuthShell title="Sign in">{<div className="skeleton h-64" />}</AuthShell>}>
      <SignInBody searchParams={props.searchParams} />
    </Suspense>
  );
}

async function SignInBody({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const rawNext = typeof params.next === "string" ? params.next : undefined;
  const next = rawNext ? safeNext(rawNext) : undefined;
  const notice = typeof params.notice === "string" ? NOTICES[params.notice] : undefined;
  const booking = next?.startsWith("/trips/");

  // Already signed in: carry on.
  const session = await getPassengerSession();
  if (session.status === "passenger") redirect(next ?? "/account");
  if (session.status === "no-profile") redirect(withNext(PROFILE, next));

  return (
    <AuthShell
      title="Sign in to Jeje"
      intro={booking ? NOTICES.booking : "Book seats, see your trips, and manage your tickets."}
      footer={
        <>
          New to Jeje?{" "}
          <Link href={withNext(REGISTER, next)} className="font-medium text-accent underline-offset-4 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      {notice && (!booking || params.notice !== "link-expired") && (
        <p
          role="status"
          data-testid="sign-in-notice"
          className={`mb-4 rounded-2xl border px-4 py-3 text-sm ${String(params.notice).startsWith("registered") ? "border-accent/40 bg-accent/10 text-mist-100" : "border-white/10 bg-white/[0.03] text-mist-300"}`}
        >
          {notice}
        </p>
      )}
      <div className="space-y-5">
        <SocialButtons next={next} providers={enabledProviders()} />
        <SignInForm next={next} />
      </div>
    </AuthShell>
  );
}
