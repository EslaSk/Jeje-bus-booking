/**
 * Small side-view silhouette for a vehicle type, used on cards and badges.
 * This is an icon only. Seat maps always come from the vehicle type's layout data.
 */
export function VehicleGlyph({ slug, className }: { slug: string; className?: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <svg viewBox="0 0 48 24" className={className} aria-hidden="true">
      {slug === "comfort" ? (
        <g {...common}>
          <path d="M4 17v-4c0-1.2.7-2.2 1.8-2.6L13 7.5c1-.4 2-.5 3-.5h12c1.4 0 2.7.6 3.6 1.6L36 13h5c1.7 0 3 1.3 3 3v1" />
          <path d="M16 8v5M27 7.5V13M4 13h40" />
          <circle cx="12" cy="18" r="2.6" />
          <circle cx="36" cy="18" r="2.6" />
        </g>
      ) : slug === "coach" ? (
        <g {...common}>
          <path d="M3 18V6.5C3 5.1 4.1 4 5.5 4H39c1.6 0 3 1 3.6 2.5L45 13v5" />
          <path d="M7 8h5M14 8h5M21 8h5M28 8h5M36 8h3.5l2 4.5H36zM3 13h33" />
          <circle cx="11" cy="18.5" r="2.6" />
          <circle cx="37" cy="18.5" r="2.6" />
        </g>
      ) : (
        <g {...common}>
          <path d="M4 18V8c0-1.7 1.3-3 3-3h22c1.3 0 2.5.6 3.2 1.7L37 12h4c1.7 0 3 1.3 3 3v3" />
          <path d="M8 9h6M17 9h6M26 9h3.5L33 12h-7zM4 13h33" />
          <circle cx="12" cy="18.5" r="2.6" />
          <circle cx="35" cy="18.5" r="2.6" />
        </g>
      )}
    </svg>
  );
}
