/**
 * Seat layouts and seat state. Layouts come from vehicle_types.layout in the
 * database; nothing here knows what any particular vehicle looks like.
 */

export type LayoutCell = string | null; // seat letter, or null for an aisle or gap

export type SeatLayout = {
  columns: number;
  front: { driver: "left" | "right"; door: "left" | "right" };
  rows: { row: number; cells: LayoutCell[] }[];
};

export type OccupiedStatus = "held" | "taken";
export type SeatState = "available" | "selected" | "held" | "taken";

export type Seat = {
  seatNumber: string; // e.g. "4B"
  row: number; // row number from the layout
  rowIndex: number; // 0-based position from the front
  col: number; // 0-based grid column
};

export class LayoutError extends Error {}

/** Validates the JSON stored on a vehicle type. Throws LayoutError if it is malformed. */
export function parseLayout(value: unknown): SeatLayout {
  if (typeof value !== "object" || value === null) throw new LayoutError("Layout must be an object");
  const v = value as Record<string, unknown>;
  const columns = v.columns;
  if (typeof columns !== "number" || !Number.isInteger(columns) || columns < 1 || columns > 12) {
    throw new LayoutError("Layout needs a whole number of columns between 1 and 12");
  }
  if (!Array.isArray(v.rows) || v.rows.length === 0) throw new LayoutError("Layout needs at least one row");

  const rows = v.rows.map((r, i) => {
    const row = (r ?? {}) as Record<string, unknown>;
    if (typeof row.row !== "number" || !Number.isInteger(row.row) || row.row < 1) {
      throw new LayoutError(`Row ${i + 1} needs a positive row number`);
    }
    if (!Array.isArray(row.cells) || row.cells.length !== columns) {
      throw new LayoutError(`Row ${row.row} must have exactly ${columns} cells`);
    }
    const cells = row.cells.map((c) => {
      if (c === null) return null;
      if (typeof c === "string" && /^[A-Z]$/.test(c)) return c;
      throw new LayoutError(`Row ${row.row} has an invalid cell: ${JSON.stringify(c)}`);
    });
    return { row: row.row, cells };
  });

  const front = (v.front ?? {}) as Record<string, unknown>;
  const side = (s: unknown, fallback: "left" | "right") => (s === "left" || s === "right" ? s : fallback);

  const numbers = rows.flatMap((r) => r.cells.filter(Boolean).map((c) => `${r.row}${c}`));
  if (new Set(numbers).size !== numbers.length) throw new LayoutError("Layout has duplicate seat numbers");

  return { columns, front: { driver: side(front.driver, "left"), door: side(front.door, "right") }, rows };
}

/** Every seat in front-to-back, left-to-right order. */
export function listSeats(layout: SeatLayout): Seat[] {
  return layout.rows.flatMap((r, rowIndex) =>
    r.cells.flatMap((cell, col) => (cell ? [{ seatNumber: `${r.row}${cell}`, row: r.row, rowIndex, col }] : [])),
  );
}

/**
 * Grid columns that form a walkway: empty in every row in front of the back
 * row (the back row may have a seat across the aisle, as many buses do).
 */
export function aisleColumns(layout: SeatLayout): number[] {
  const inFront = layout.rows.length > 1 ? layout.rows.slice(0, -1) : layout.rows;
  const result: number[] = [];
  for (let col = 0; col < layout.columns; col++) {
    if (inFront.every((r) => r.cells[col] === null)) result.push(col);
  }
  return result;
}

export function seatState(
  seatNumber: string,
  occupied: ReadonlyMap<string, OccupiedStatus>,
  selected: ReadonlySet<string>,
): SeatState {
  const status = occupied.get(seatNumber);
  if (status) return status; // held or taken by someone else always wins
  return selected.has(seatNumber) ? "selected" : "available";
}

/** Seats per booking. */
export const MAX_SEATS_PER_BOOKING = 6;

export type ToggleResult =
  | { ok: true; selected: string[]; change: "added" | "removed" }
  | { ok: false; reason: "unavailable" | "limit" };

/** Select or deselect one seat. Keeps selection in the order seats were picked. */
export function toggleSeat(
  selected: readonly string[],
  seatNumber: string,
  occupied: ReadonlyMap<string, OccupiedStatus>,
  max: number = MAX_SEATS_PER_BOOKING,
): ToggleResult {
  if (selected.includes(seatNumber)) {
    return { ok: true, selected: selected.filter((s) => s !== seatNumber), change: "removed" };
  }
  if (occupied.has(seatNumber)) return { ok: false, reason: "unavailable" };
  if (selected.length >= max) return { ok: false, reason: "limit" };
  return { ok: true, selected: [...selected, seatNumber], change: "added" };
}

/** After fresh availability arrives, drop selected seats someone else has since held or bought. */
export function reconcileSelection(
  selected: readonly string[],
  occupied: ReadonlyMap<string, OccupiedStatus>,
): { kept: string[]; lost: string[] } {
  const kept: string[] = [];
  const lost: string[] = [];
  for (const s of selected) (occupied.has(s) ? lost : kept).push(s);
  return { kept, lost };
}

export type Direction = "up" | "down" | "left" | "right";

/**
 * The seat to focus when an arrow key is pressed. Moves within the row (skipping
 * the aisle) or to the nearest seat in the next row that has one. Stays put at an edge.
 */
export function nextSeat(seats: readonly Seat[], current: string, direction: Direction): string {
  const from = seats.find((s) => s.seatNumber === current);
  if (!from) return seats[0]?.seatNumber ?? current;

  if (direction === "left" || direction === "right") {
    const sameRow = seats.filter((s) => s.rowIndex === from.rowIndex).sort((a, b) => a.col - b.col);
    const i = sameRow.findIndex((s) => s.seatNumber === current);
    const target = sameRow[direction === "left" ? i - 1 : i + 1];
    return target?.seatNumber ?? current;
  }

  const step = direction === "up" ? -1 : 1;
  const rowIndexes = [...new Set(seats.map((s) => s.rowIndex))].sort((a, b) => a - b);
  const pos = rowIndexes.indexOf(from.rowIndex);
  const targetRow = rowIndexes[pos + step];
  if (targetRow === undefined) return current;
  const candidates = seats.filter((s) => s.rowIndex === targetRow);
  // nearest column; on a tie, stay on the same side of the vehicle's centre line
  const cols = seats.map((s) => s.col);
  const centre = (Math.min(...cols) + Math.max(...cols)) / 2;
  const side = (col: number) => Math.sign(col - centre);
  const best = candidates.reduce((a, b) => {
    const da = Math.abs(a.col - from.col);
    const db = Math.abs(b.col - from.col);
    if (da !== db) return db < da ? b : a;
    return side(b.col) === side(from.col) && side(a.col) !== side(from.col) ? b : a;
  });
  return best.seatNumber;
}

const STATE_WORDS: Record<SeatState, string> = {
  available: "available",
  selected: "selected",
  held: "held by another passenger",
  taken: "taken",
};

/** Screen-reader label, e.g. "Seat 4B, available, ₦5,000". Price is only read for seats you can book. */
export function seatLabel(seatNumber: string, state: SeatState, formattedPrice: string): string {
  const base = `Seat ${seatNumber}, ${STATE_WORDS[state]}`;
  return state === "available" || state === "selected" ? `${base}, ${formattedPrice}` : base;
}
