/** Copies of the seeded vehicle layouts (supabase/seed.sql), for tests. */
const four = ["A", "B", null, "C", "D"];
const front = { driver: "left", door: "right" } as const;

export const MINIBUS_LAYOUT = {
  columns: 5,
  front,
  rows: [
    { row: 1, cells: four },
    { row: 2, cells: four },
    { row: 3, cells: four },
    { row: 4, cells: four },
    { row: 5, cells: ["A", "B", null, null, null] },
  ],
};

export const COMFORT_LAYOUT = {
  columns: 3,
  front,
  rows: [
    { row: 1, cells: ["A", null, "B"] },
    { row: 2, cells: ["A", "B", "C"] },
    { row: 3, cells: ["A", null, "B"] },
  ],
};

export const COACH_LAYOUT = {
  columns: 5,
  front,
  rows: [
    ...Array.from({ length: 12 }, (_, i) => ({ row: i + 1, cells: four })),
    { row: 13, cells: ["A", "B", null, null, null] },
  ],
};
