import Link from "next/link";
import { CheckIcon } from "@/components/icons";

/** Small server-safe building blocks shared by the operator pages. */

export function PageHeader({
  title,
  description,
  action,
  back,
}: {
  title: string;
  description?: React.ReactNode;
  action?: { href: string; label: string };
  back?: { href: string; label: string };
}) {
  return (
    <div className="space-y-3">
      {back && (
        <Link href={back.href} className="inline-flex items-center gap-1 text-sm text-mist-400 hover:text-accent">
          ← {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
          {description && <p className="mt-1 text-sm text-mist-400">{description}</p>}
        </div>
        {action && (
          <Link href={action.href} className="btn-primary px-4 py-2.5 text-sm">
            + {action.label}
          </Link>
        )}
      </div>
    </div>
  );
}

export function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="flex items-center gap-2 rounded-2xl border border-accent/30 bg-accent/8 px-4 py-3 text-sm text-mist-100">
      <CheckIcon className="size-4 shrink-0 text-accent" />
      {children}
    </p>
  );
}

export function StatCard({ label, value, detail }: { label: string; value: React.ReactNode; detail?: React.ReactNode }) {
  return (
    <div className="card p-4 sm:p-5">
      <dt className="text-xs font-medium tracking-wider text-mist-400 uppercase">{label}</dt>
      <dd className="mt-2 font-display text-xl font-semibold tabular-nums break-words sm:text-3xl">{value}</dd>
      {detail && <dd className="mt-1 text-xs text-mist-500">{detail}</dd>}
    </div>
  );
}

/** Sold (accent) and held (amber) as one bar out of capacity. */
export function OccupancyBar({ sold, held, capacity }: { sold: number; held: number; capacity: number }) {
  const pct = (n: number) => `${capacity ? Math.min(100, (n / capacity) * 100) : 0}%`;
  return (
    <div>
      <div
        className="flex h-1.5 w-full overflow-hidden rounded-full bg-white/8"
        role="img"
        aria-label={`${sold} sold, ${held} held, ${capacity - sold - held} free of ${capacity} seats`}
      >
        <span className="h-full bg-accent shadow-[0_0_8px_var(--color-accent)]" style={{ width: pct(sold) }} />
        <span className="h-full bg-held" style={{ width: pct(held) }} />
      </div>
      <p className="mt-1 text-xs text-mist-400 tabular-nums" aria-hidden="true">
        {sold}/{capacity} sold{held > 0 && <span className="text-held"> · {held} held</span>}
      </p>
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="card p-8 text-center">
      <p className="font-display text-lg font-semibold">{title}</p>
      {children && <div className="mt-2 text-sm text-mist-400">{children}</div>}
    </div>
  );
}

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton h-16" />
      ))}
    </div>
  );
}
