import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/components/operator/login-form";
import { getOperatorSession } from "@/lib/operator/auth";
import { safeOperatorPath } from "@/lib/operator/paths";

export const metadata: Metadata = { title: "Operator sign in", robots: { index: false } };

const NOTICES: Record<string, string> = {
  "not-operator": "That account can't use the operator console. Sign in with an operator account.",
  "signed-out": "You're signed out.",
};

export default function OperatorLoginPage(props: PageProps<"/operator/login">) {
  return (
    <main id="main" className="mx-auto flex max-w-md flex-col px-4 py-10 sm:py-16">
      <div className="card p-6 sm:p-8">
        <p className="text-xs font-medium tracking-[0.2em] text-accent uppercase">Jeje operators</p>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight">Sign in to the console</h1>
        <p className="mt-1 mb-6 text-sm text-mist-400">Manage routes, vehicles, trips, and today&apos;s passengers.</p>
        <Suspense fallback={<div className="skeleton h-56" />}>
          <LoginBody searchParams={props.searchParams} />
        </Suspense>
      </div>
      {/* Only when the deployment opts in, for a public demo running on seed data. */}
      {process.env.JEJE_SHOW_DEMO_LOGIN === "true" && (
        <p className="mt-4 text-center text-xs text-mist-500">Demo operator: operator@jeje.test / jeje-demo-operator</p>
      )}
    </main>
  );
}

async function LoginBody({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  const error = typeof params.error === "string" ? params.error : undefined;

  // Already signed in as an operator: go straight in.
  const session = await getOperatorSession();
  if (session.status === "operator") redirect(safeOperatorPath(next));

  return <LoginForm next={next} notice={error ? NOTICES[error] : undefined} />;
}
