import { aisleColumns, type SeatLayout } from "@/lib/seats";

/**
 * Top-down drawing coordinates (SVG units). The front of the vehicle is at the
 * top. Everything is derived from the layout's column and row counts, so the
 * same code draws an 18-seat Hiace, a 7-seat Sienna, or a 50-seat coach.
 */
export const G = {
  cell: 64, // width of one grid column
  rowHeight: 70,
  seatWidth: 52,
  seatHeight: 58,
  wall: 8, // body outline inset from the drawing edge
  padX: 24, // body wall to first column
  front: 168, // windscreen, dashboard, driver and door area
  rear: 46,
} as const;

export type Rect = { x: number; y: number; width: number; height: number };

export type BusGeometry = {
  width: number;
  height: number;
  seatRect: (rowIndex: number, col: number) => Rect;
  columnCenter: (col: number) => number;
  aisles: number[];
  /** The empty run at the right or left end of the back row, if any (used for the toilet). */
  rearSpace: Rect | null;
};

export function busGeometry(layout: SeatLayout): BusGeometry {
  const width = G.padX * 2 + layout.columns * G.cell;
  const height = G.front + layout.rows.length * G.rowHeight + G.rear;
  const aisles = aisleColumns(layout);

  const seatRect = (rowIndex: number, col: number): Rect => ({
    x: G.padX + col * G.cell + (G.cell - G.seatWidth) / 2,
    y: G.front + rowIndex * G.rowHeight + (G.rowHeight - G.seatHeight) / 2,
    width: G.seatWidth,
    height: G.seatHeight,
  });

  // Find trailing empty, non-aisle cells in the back row, e.g. coach row 13: [A, B, _, _, _] -> columns 3-4.
  const last = layout.rows[layout.rows.length - 1];
  let rearSpace: Rect | null = null;
  if (last) {
    const empty: number[] = [];
    for (let col = layout.columns - 1; col >= 0 && last.cells[col] === null; col--) {
      if (!aisles.includes(col)) empty.unshift(col);
    }
    if (empty.length > 0) {
      const top = G.front + (layout.rows.length - 1) * G.rowHeight + 6;
      rearSpace = {
        x: G.padX + empty[0] * G.cell + 4,
        y: top,
        width: empty.length * G.cell - 8,
        height: G.rowHeight - 12,
      };
    }
  }

  return {
    width,
    height,
    seatRect,
    columnCenter: (col) => G.padX + col * G.cell + G.cell / 2,
    aisles,
    rearSpace,
  };
}

/** Converts a rect to CSS percentages of the drawing, so HTML seats line up with the SVG at any size. */
export function toPercentBox(rect: Rect, geometry: Pick<BusGeometry, "width" | "height">) {
  const pct = (n: number, of: number) => `${((n / of) * 100).toFixed(4)}%`;
  return {
    left: pct(rect.x, geometry.width),
    top: pct(rect.y, geometry.height),
    width: pct(rect.width, geometry.width),
    height: pct(rect.height, geometry.height),
  };
}
