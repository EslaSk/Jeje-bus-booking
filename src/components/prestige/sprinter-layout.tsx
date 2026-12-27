import { createPublicClient } from "@/lib/supabase/public";

type Layout = { columns: number; rows: { row: number; cells: (string | null)[] }[] };

/** The Sprinter's seats, drawn from its layout data (never hard-coded). */
export async function SprinterLayout() {
  const { data } = await createPublicClient().from("vehicle_types").select("layout, seat_count").eq("slug", "prestige").maybeSingle<{ layout: Layout; seat_count: number }>();
  if (!data) return null;
  const { layout } = data;
  return (
    <figure className="card mx-auto w-full max-w-xs p-5" aria-label={`Seating plan: ${data.seat_count} seats`}>
      <div className="mb-3 flex justify-between text-xs text-mist-500" aria-hidden="true">
        <span>Driver</span>
        <span>Door</span>
      </div>
      <ul className="space-y-3">
        {layout.rows.map((r) => (
          <li key={r.row} className="grid gap-3" style={{ gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))` }}>
            {r.cells.map((cell, i) =>
              cell ? (
                <span key={i} className="grid h-12 place-items-center rounded-xl border border-accent/40 bg-accent/10 text-sm font-semibold text-accent">
                  <span className="sr-only">Seat </span>
                  {r.row}
                  {cell}
                </span>
              ) : (
                <span key={i} aria-hidden="true" />
              ),
            )}
          </li>
        ))}
      </ul>
      <figcaption className="mt-4 text-center text-xs text-mist-400">Three rows of 1+1 with an aisle, and a back row of 3. {data.seat_count} leather recliners.</figcaption>
    </figure>
  );
}
