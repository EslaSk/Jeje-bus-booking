import type { Metadata } from "next";
import { Suspense } from "react";
import { signOut } from "@/app/operator/actions";
import { OperatorNav, OperatorNavLinks } from "@/components/operator/operator-nav";
import { requireOperator } from "@/lib/operator/auth";

export const metadata: Metadata = { title: { default: "Operator console", template: "%s · Operator · Jeje" }, robots: { index: false } };

export default function ConsoleLayout({ children }: LayoutProps<"/operator">) {
  return (
    <main id="main" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 flex flex-col gap-3 border-b border-white/5 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <Suspense fallback={<OperatorNavLinks pathname={null} />}>
          <NavForOperator />
        </Suspense>
        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <Suspense fallback={<span className="skeleton h-5 w-28" />}>
            <SignedInAs />
          </Suspense>
          <form action={signOut}>
            <button type="submit" className="btn-ghost px-3 py-1.5 text-sm">
              Sign out
            </button>
          </form>
        </div>
      </div>
      {children}
    </main>
  );
}

async function NavForOperator() {
  const operator = await requireOperator();
  return <OperatorNav owner={operator.role === "owner"} />;
}

async function SignedInAs() {
  const operator = await requireOperator();
  return (
    <p className="text-sm text-mist-400">
      <span className="sr-only">Signed in as </span>
      <span className="text-mist-100">{operator.fullName}</span>
      <span className="ml-2 rounded-full border border-white/10 px-2 py-0.5 text-xs text-mist-400" data-testid="operator-role">
        {operator.role === "owner" ? "Owner" : "Staff"}
      </span>
    </p>
  );
}
