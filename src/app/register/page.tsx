import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { RegisterForm, SocialButtons } from "@/components/auth/auth-forms";
import { AuthShell, enabledProviders } from "@/components/auth/auth-shell";
import { getPassengerSession } from "@/lib/auth/passenger";
import { PROFILE, safeNext, SIGN_IN, withNext } from "@/lib/auth/paths";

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

  const session = await getPassengerSession();
  if (session.status === "passenger") redirect(next ?? "/account");
  if (session.status === "no-profile") redirect(withNext(PROFILE, next));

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
        <SocialButtons next={next} providers={enabledProviders()} />
        <RegisterForm next={next} />
      </div>
    </AuthShell>
  );
}
