import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { RegisterForm, SocialButtons } from "@/components/auth/auth-forms";
import { AuthShell, enabledProviders } from "@/components/auth/auth-shell";
import { getPassengerSession } from "@/lib/auth/passenger";
import { PROFILE, safeNext, SIGN_IN, withNext } from "@/lib/auth/paths";
import { normalizeReferralCode } from "@/lib/referral";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

export default function RegisterPage(props: PageProps<"/register">) {
  return (
    <Suspense fallback={<AuthShell title="Create your account">{<div className="skeleton h-80" />}</AuthShell>}>
      <RegisterBody searchParams={props.searchParams} />
    </Suspense>
  );
}

async function RegisterBody({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? safeNext(params.next) : undefined;
  const referralCode = normalizeReferralCode(params.ref) ?? undefined;

  const session = await getPassengerSession();
  if (session.status === "passenger") redirect(next ?? "/account");
  if (session.status === "no-profile") redirect(withNext(PROFILE, next, referralCode ? { ref: referralCode } : undefined));

  return (
    <AuthShell
      title="Create your account"
      intro="It's free. You need an account to book seats, and it keeps all your tickets in one place."
      footer={
        <>
          Already have an account?{" "}
          <Link href={withNext(SIGN_IN, next)} className="font-medium text-accent underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        {referralCode && (
          <p role="status" className="rounded-2xl border border-accent/30 bg-accent/10 px-4 py-3 text-sm" data-testid="referral-banner">
            A friend invited you. Their code <span className="font-mono font-semibold text-accent">{referralCode}</span> is added
            when you sign up with email. With Google or Apple, enter it on the next step.
          </p>
        )}
        <SocialButtons next={next} providers={enabledProviders()} />
        <RegisterForm next={next} referralCode={referralCode} />
      </div>
    </AuthShell>
  );
}
