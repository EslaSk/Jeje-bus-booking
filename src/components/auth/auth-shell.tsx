import { ShieldIcon } from "@/components/icons";

/** The card that frames the sign-in, register, and password pages. */
export function AuthShell({
  eyebrow = "Jeje account",
  title,
  intro,
  children,
  footer,
}: {
  eyebrow?: string;
  title: string;
  intro?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <main id="main" className="mx-auto flex max-w-md flex-col px-4 py-10 sm:py-16">
      <div className="card p-6 sm:p-8">
        <p className="text-xs font-medium tracking-[0.2em] text-accent uppercase">{eyebrow}</p>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight">{title}</h1>
        {intro && <div className="mt-1 mb-6 text-sm text-mist-400">{intro}</div>}
        {!intro && <div className="mb-6" />}
        {children}
      </div>
      {footer && <div className="mt-5 text-center text-sm text-mist-400">{footer}</div>}
      <p className="mt-6 flex items-center justify-center gap-2 text-xs text-mist-500">
        <ShieldIcon className="size-4 text-accent" />
        Your details are only used for your bookings.
      </p>
    </main>
  );
}

/** Which social sign-in buttons are switched on for this deployment. */
export function enabledProviders(): ("google" | "apple")[] {
  const on = (v: string | undefined) => v === "on" || v === "true";
  return [
    ...(on(process.env.NEXT_PUBLIC_AUTH_GOOGLE) ? (["google"] as const) : []),
    ...(on(process.env.NEXT_PUBLIC_AUTH_APPLE) ? (["apple"] as const) : []),
  ];
}
