"use client";

import { useId, useState } from "react";
import { formatNaira } from "@/lib/money";
import { niceScale } from "@/lib/operator/dashboard";

export type ChartPoint = { day: string; value: number };
export type ChartKind = "count" | "naira";

const compactNaira = (n: number) =>
  n >= 1_000_000 ? `₦${+(n / 1_000_000).toFixed(1)}m` : n >= 1_000 ? `₦${+(n / 1_000).toFixed(1)}k` : `₦${n}`;

const W = 640;
const H = 200;
const PAD = { top: 12, right: 8, bottom: 26, left: 44 };
const R = 4;

const dayLabel = (day: string, long = false) =>
  new Intl.DateTimeFormat("en-NG", { timeZone: "UTC", weekday: long ? "long" : "short", day: "numeric", month: long ? "long" : undefined }).format(
    new Date(`${day}T12:00:00Z`),
  );

/** A bar with a rounded top (4px), square at the baseline. */
function barPath(x: number, y: number, w: number, h: number): string {
  if (h <= 0) return "";
  const r = Math.min(R, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

/**
 * One series per chart (no legend needed): daily bars on a recessive grid,
 * a tooltip on hover or keyboard focus, and the same numbers as a table.
 */
export function DailyBarChart({
  title,
  points,
  kind,
  testId,
}: {
  title: string;
  points: ChartPoint[];
  /** Whole-number counts, or naira amounts. */
  kind: ChartKind;
  testId?: string;
}) {
  const whole = kind === "count";
  const format = (n: number) => (kind === "naira" ? formatNaira(n) : n.toLocaleString("en-NG"));
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  const scale = niceScale(Math.max(0, ...points.map((p) => p.value)), { whole });
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const slot = plotW / Math.max(1, points.length);
  const barW = Math.max(2, Math.min(28, slot - 2)); // at least a 2px gap between bars
  const y = (v: number) => PAD.top + plotH - (v / scale.max) * plotH;
  const labelEvery = points.length > 10 ? Math.ceil(points.length / 6) : 1;
  const current = active === null ? null : points[active];

  return (
    <figure className="card space-y-3 p-5" aria-labelledby={`${id}-title`} data-testid={testId}>
      <figcaption id={`${id}-title`} className="flex items-baseline justify-between gap-3">
        <span className="font-display text-base font-semibold">{title}</span>
        <span className="text-sm text-mist-400 tabular-nums" aria-live="polite">
          {current ? `${dayLabel(current.day, true)}: ${format(current.value)}` : `Total ${format(points.reduce((n, p) => n + p.value, 0))}`}
        </span>
      </figcaption>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`${title}, ${points.length} days. Use the table below for exact numbers.`}>
          {scale.ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="currentColor" className="text-white/8" strokeWidth={1} />
              <text x={PAD.left - 6} y={y(t)} dy="0.32em" textAnchor="end" className="fill-mist-500 text-[10px] tabular-nums">
                {kind === "naira" ? compactNaira(t) : t}
              </text>
            </g>
          ))}
          {points.map((p, i) => {
            const x = PAD.left + i * slot + (slot - barW) / 2;
            const top = y(p.value);
            const lit = active === null || active === i;
            return (
              <g key={p.day}>
                <path d={barPath(x, top, barW, PAD.top + plotH - top)} className={`fill-accent transition-opacity ${lit ? "opacity-100" : "opacity-40"}`} />
                {i % labelEvery === 0 && (
                  <text x={x + barW / 2} y={H - 8} textAnchor="middle" className="fill-mist-500 text-[10px]">
                    {points.length > 10 ? new Date(`${p.day}T12:00:00Z`).getUTCDate() : dayLabel(p.day)}
                  </text>
                )}
                {/* Hit target: the whole column, bigger than the bar. */}
                <rect
                  x={PAD.left + i * slot}
                  y={PAD.top}
                  width={slot}
                  height={plotH}
                  fill="transparent"
                  tabIndex={0}
                  role="button"
                  aria-label={`${dayLabel(p.day, true)}: ${format(p.value)}`}
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  className="cursor-default outline-none focus-visible:stroke-accent"
                />
              </g>
            );
          })}
          <line x1={PAD.left} x2={W - PAD.right} y1={PAD.top + plotH} y2={PAD.top + plotH} stroke="currentColor" className="text-white/20" />
        </svg>
        {current && active !== null && (
          <div
            role="tooltip"
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-lg border border-white/10 bg-ink-900 px-2.5 py-1.5 text-xs shadow-lg"
            style={{ left: `${((PAD.left + (active + 0.5) * slot) / W) * 100}%`, top: `${(y(current.value) / H) * 100}%` }}
          >
            <span className="block text-mist-400">{dayLabel(current.day, true)}</span>
            <span className="font-semibold tabular-nums text-mist-100">{format(current.value)}</span>
          </div>
        )}
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-mist-400 hover:text-accent">Show as table</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <thead className="text-xs text-mist-500">
            <tr>
              <th className="py-1 font-medium">Day</th>
              <th className="py-1 text-right font-medium">{title}</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.day} className="border-t border-white/5">
                <td className="py-1">{dayLabel(p.day, true)}</td>
                <td className="py-1 text-right">{format(p.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
