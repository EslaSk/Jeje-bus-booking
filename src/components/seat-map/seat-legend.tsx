import type { SeatState } from "@/lib/seats";
import { SeatShape } from "./seat-shape";

const ITEMS: { state: SeatState; label: string }[] = [
  { state: "available", label: "Available" },
  { state: "selected", label: "Selected by you" },
  { state: "held", label: "Held by someone else" },
  { state: "taken", label: "Taken" },
];

/** Plain text list, so screen readers get the same key sighted users do. */
export function SeatLegend({ counts }: { counts: Record<SeatState, number> }) {
  return (
    <ul aria-label="Seat legend" className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:flex sm:flex-wrap sm:gap-x-5">
      {ITEMS.map((item) => (
        <li key={item.state} className="flex items-center gap-2">
          <svg viewBox="-2 -2 56 62" className="h-6 w-5 shrink-0" aria-hidden="true">
            <SeatShape variant={item.state} />
          </svg>
          <span className="text-mist-300">
            {item.label} <span className="text-mist-500 tabular-nums">({counts[item.state]})</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
