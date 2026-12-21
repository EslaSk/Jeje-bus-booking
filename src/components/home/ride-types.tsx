import { io } from "next/cache";
import { SnowflakeIcon, SparkIcon } from "@/components/icons";
import { VehicleGlyph } from "@/components/vehicle-glyph";
import { getVehicleTypes } from "@/lib/trips";

/** The three vehicle classes, straight from the vehicle_types table. */
export async function RideTypes() {
  await io();
  const types = await getVehicleTypes();
  return (
    <ul className="grid gap-3 md:grid-cols-3">
      {types.map((t) => (
        <li key={t.slug} className="card relative overflow-hidden p-6">
          <div className="pointer-events-none absolute -top-16 -right-16 size-40 rounded-full bg-accent/10 blur-3xl" />
          <VehicleGlyph slug={t.slug} className="h-10 w-20 text-accent drop-shadow-[0_0_8px_rgb(46_242_176/0.5)]" />
          <h3 className="mt-5 font-display text-xl font-semibold">{t.name}</h3>
          <p className="mt-1 text-sm font-medium text-accent">{t.seatCount} passenger seats</p>
          <p className="mt-3 text-sm leading-relaxed text-mist-300">{t.description}</p>
          {t.amenities.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {t.amenities.map((a) => (
                <li key={a} className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.04] px-2.5 py-1 text-xs text-mist-300">
                  {a.toLowerCase().includes("air") ? (
                    <SnowflakeIcon className="size-3.5 text-accent/80" />
                  ) : (
                    <SparkIcon className="size-3.5 text-accent/80" />
                  )}
                  {a}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

export function RideTypesSkeleton() {
  return (
    <div className="grid gap-3 md:grid-cols-3" aria-hidden="true">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="card space-y-3 p-6">
          <div className="skeleton h-10 w-20" />
          <div className="skeleton h-6 w-40" />
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-4 w-3/4" />
        </div>
      ))}
    </div>
  );
}
