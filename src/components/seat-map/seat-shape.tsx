import type { SeatState } from "@/lib/seats";

/**
 * A seat seen from above, facing the front (top): cushion, armrests, backrest
 * and headrest. Colours come from CSS (see .seat rules in globals.css) keyed on
 * data-state, so the same shape serves the map, the legend, and the driver.
 * Drawn in a 52 × 58 box.
 */
export function SeatShape({ variant, label }: { variant: SeatState | "driver"; label?: string }) {
  return (
    <g className="seat-shape" data-variant={variant}>
      <rect className="seat-arm" x="0.5" y="12" width="5" height="32" rx="2.5" />
      <rect className="seat-arm" x="46.5" y="12" width="5" height="32" rx="2.5" />
      <rect className="seat-cushion" x="6" y="4" width="40" height="38" rx="10" />
      <rect className="seat-back" x="4" y="40" width="44" height="11" rx="5.5" />
      <rect className="seat-head" x="15" y="49" width="22" height="8" rx="4" />
      {label && (
        <text className="seat-label" x="26" y="28" textAnchor="middle">
          {label}
        </text>
      )}
      {/* a shape cue for each state, so colour is never the only signal */}
      {variant === "selected" && <path className="seat-mark" d="M38 9.5l2.5 2.5 5-5" />}
      {variant === "held" && (
        <g className="seat-mark">
          <circle cx="42" cy="10" r="5" />
          <path d="M42 7.5V10l1.8 1.2" />
        </g>
      )}
      {variant === "taken" && <path className="seat-mark" d="M38.5 6.5l7 7M45.5 6.5l-7 7" />}
    </g>
  );
}
