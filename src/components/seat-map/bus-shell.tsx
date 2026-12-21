import type { SeatLayout } from "@/lib/seats";
import { G, type BusGeometry } from "./geometry";
import { SeatShape } from "./seat-shape";

/**
 * The vehicle seen from above: body, windscreen, driver with steering wheel,
 * front door, aisle, and (when the vehicle has one) a toilet at the back.
 * Purely decorative; seats are separate buttons laid over this drawing.
 */
export function BusShell({
  layout,
  geometry,
  hasToilet,
}: {
  layout: SeatLayout;
  geometry: BusGeometry;
  hasToilet: boolean;
}) {
  const { width: W, height: H } = geometry;
  const w = G.wall;
  const rFront = 46;
  const rRear = 24;
  const body = `M${w + rFront} ${w} H${W - w - rFront} Q${W - w} ${w} ${W - w} ${w + rFront} V${H - w - rRear} Q${W - w} ${H - w} ${W - w - rRear} ${H - w} H${w + rRear} Q${w} ${H - w} ${w} ${H - w - rRear} V${w + rFront} Q${w} ${w} ${w + rFront} ${w} Z`;

  // Driver sits in the first column on the driver's side; the door is on the other wall.
  const driverCol = layout.front.driver === "left" ? 0 : layout.columns - 1;
  const driverX = geometry.columnCenter(driverCol);
  const doorOnRight = layout.front.door === "right";
  const doorX = doorOnRight ? W - w : w;
  const dashY = 66;
  const frontAxle = G.front - 34;
  const rearAxle = H - G.rear - G.rowHeight * 0.6;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" aria-hidden="true">
      <defs>
        <linearGradient id="shell-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#141d33" />
          <stop offset="1" stopColor="#0b111f" />
        </linearGradient>
        <linearGradient id="shell-glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2ef2b0" stopOpacity="0.28" />
          <stop offset="1" stopColor="#2ef2b0" stopOpacity="0.05" />
        </linearGradient>
        <pattern id="shell-floor" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0V10" stroke="#ffffff" strokeOpacity="0.025" strokeWidth="4" />
        </pattern>
      </defs>

      {/* wheels peeking out under the body, and wing mirrors */}
      {[frontAxle, rearAxle].map((y) => (
        <g key={y} fill="#05070c" stroke="#ffffff" strokeOpacity="0.12">
          <rect x={w - 6} y={y - 20} width="12" height="40" rx="4" />
          <rect x={W - w - 6} y={y - 20} width="12" height="40" rx="4" />
        </g>
      ))}
      <rect x="0" y="38" width="12" height="20" rx="5" fill="#1b2540" stroke="#ffffff" strokeOpacity="0.15" />
      <rect x={W - 12} y="38" width="12" height="20" rx="5" fill="#1b2540" stroke="#ffffff" strokeOpacity="0.15" />

      {/* body */}
      <path d={body} fill="url(#shell-body)" />
      <path d={body} fill="url(#shell-floor)" />
      <path d={body} fill="none" stroke="var(--color-accent)" strokeOpacity="0.22" strokeWidth="6" style={{ filter: "blur(4px)" }} />
      <path d={body} fill="none" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="1.5" />

      {/* windscreen and dashboard */}
      <path
        d={`M${w + 18} 34 Q${W / 2} 14 ${W - w - 18} 34 L${W - w - 24} 54 Q${W / 2} 40 ${w + 24} 54 Z`}
        fill="url(#shell-glass)"
        stroke="var(--color-accent)"
        strokeOpacity="0.55"
      />
      <path d={`M${w + 14} ${dashY} H${W - w - 14}`} stroke="#ffffff" strokeOpacity="0.1" strokeWidth="2" strokeLinecap="round" />
      <text x={W / 2} y={dashY - 4} textAnchor="middle" className="fill-mist-500 text-[8px] tracking-[0.3em] uppercase">
        Front
      </text>

      {/* steering wheel and driver's seat */}
      <g transform={`translate(${driverX} ${dashY + 18})`} stroke="var(--color-mist-300)" strokeOpacity="0.7" fill="none">
        <circle r="13" strokeWidth="3" />
        <circle r="3.5" fill="var(--color-mist-300)" fillOpacity="0.5" stroke="none" />
        <path d="M-12 2H-3.5M3.5 2H12M0 4V12" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <g transform={`translate(${driverX - G.seatWidth / 2} ${dashY + 36})`}>
        <SeatShape variant="driver" />
        <text x={G.seatWidth / 2} y="25" textAnchor="middle" className="fill-mist-400 text-[8px] font-medium tracking-wide uppercase">
          Driver
        </text>
      </g>

      {/* front door: a gap in the wall with a glowing step */}
      <g>
        <rect x={doorOnRight ? doorX - 5 : doorX - 3} y={dashY + 12} width="8" height="74" rx="3" fill="#04060c" />
        <rect
          x={doorOnRight ? doorX - 4 : doorX - 2}
          y={dashY + 16}
          width="6"
          height="66"
          rx="3"
          fill="var(--color-accent)"
          fillOpacity="0.55"
          style={{ filter: "drop-shadow(0 0 4px rgb(46 242 176 / 0.8))" }}
        />
        <path
          d={`M${doorOnRight ? doorX - 34 : doorX + 12} ${dashY + 26} h22 M${doorOnRight ? doorX - 34 : doorX + 12} ${dashY + 49} h22 M${
            doorOnRight ? doorX - 34 : doorX + 12
          } ${dashY + 72} h22`}
          stroke="#ffffff"
          strokeOpacity="0.1"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <text
          x={doorOnRight ? doorX - 18 : doorX + 18}
          y={dashY + 52}
          textAnchor="middle"
          transform={`rotate(${doorOnRight ? 90 : -90} ${doorOnRight ? doorX - 18 : doorX + 18} ${dashY + 52})`}
          className="fill-accent text-[9px] font-semibold tracking-[0.25em] uppercase"
        >
          Door
        </text>
      </g>

      {/* aisle walkway */}
      {geometry.aisles.map((col) => {
        const cx = geometry.columnCenter(col);
        return (
          <g key={col}>
            <rect
              x={cx - G.cell / 2 + 10}
              y={G.front - 8}
              width={G.cell - 20}
              height={H - G.front - G.rear + 8}
              rx="8"
              fill="#ffffff"
              fillOpacity="0.02"
            />
            <path
              d={`M${cx} ${G.front} V${H - G.rear - 6}`}
              stroke="#ffffff"
              strokeOpacity="0.09"
              strokeWidth="2"
              strokeDasharray="6 10"
              strokeLinecap="round"
            />
          </g>
        );
      })}

      {/* toilet at the back on vehicles that have one */}
      {hasToilet && geometry.rearSpace && (
        <g>
          <rect
            {...geometry.rearSpace}
            rx="10"
            fill="#0e1628"
            stroke="#6be3ff"
            strokeOpacity="0.45"
            strokeDasharray="4 4"
          />
          <text
            x={geometry.rearSpace.x + geometry.rearSpace.width / 2}
            y={geometry.rearSpace.y + geometry.rearSpace.height / 2 + 4}
            textAnchor="middle"
            className="fill-[#6be3ff] text-[11px] font-semibold tracking-[0.2em]"
          >
            WC
          </text>
        </g>
      )}

      {/* rear window */}
      <path
        d={`M${w + 30} ${H - 20} Q${W / 2} ${H - 12} ${W - w - 30} ${H - 20}`}
        stroke="var(--color-accent)"
        strokeOpacity="0.35"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}
