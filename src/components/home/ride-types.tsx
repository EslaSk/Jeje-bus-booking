import { io } from "next/cache";
import Image from "next/image";
import { SnowflakeIcon, SparkIcon } from "@/components/icons";
import { VehicleGlyph } from "@/components/vehicle-glyph";
import { RideChoiceButton } from "./ride-choice-button";
import { getScheduledVehicleTypes } from "@/lib/trips";
import { vehiclePhoto } from "@/lib/vehicle-photos";

/**
 * The three vehicle classes, straight from the vehicle_types table. Each card is
 * selectable: choosing one sets the vehicle in the search form above.
 */
export async function RideTypes() {
  await io();
  const types = await getScheduledVehicleTypes();
  return (
    <ul className="grid gap-3 md:grid-cols-3">
      {types.map((t) => {
        const photo = vehiclePhoto(t.slug);
        return (
          <li
            key={t.slug}
            className="card relative flex flex-col overflow-hidden transition duration-300 hover:border-accent/35 has-[[aria-pressed=true]]:border-accent/70 has-[[aria-pressed=true]]:shadow-glow"
          >
            {photo && (
              <div className="relative isolate aspect-[16/9] overflow-hidden border-b border-white/5 bg-ink-900">
                <Image
                  src={photo.src}
                  alt={photo.alt}
                  fill
                  sizes="(min-width: 1152px) 368px, (min-width: 768px) 33vw, 100vw"
                  className="object-cover brightness-115 contrast-115 grayscale"
                  style={{ objectPosition: photo.position }}
                />
                {/* Tint: navy shadows plus a mint wash, so every photo matches the site's palette. */}
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[#6f8be0] mix-blend-multiply" />
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-accent/30 mix-blend-color" />
                {/* fade the photo into the card so the dark theme carries through */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-850 via-ink-850/10 to-transparent" />
              </div>
            )}
            <div className="relative px-6 pt-4 pb-5">
              <div className="pointer-events-none absolute -top-16 -right-16 size-40 rounded-full bg-accent/10 blur-3xl" />
              <VehicleGlyph slug={t.slug} className="h-10 w-20 text-accent drop-shadow-[0_0_8px_rgb(214_178_94/0.5)]" />
              <h3 className="mt-3 font-display text-xl font-semibold">{t.name}</h3>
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
            </div>
            <div className="mt-auto px-6 pb-6">
              <RideChoiceButton slug={t.slug} name={t.name} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function RideTypesSkeleton() {
  return (
    <div className="grid gap-3 md:grid-cols-3" aria-hidden="true">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="card space-y-3 overflow-hidden pb-6">
          <div className="skeleton aspect-[16/9] w-full rounded-none" />
          <div className="skeleton mx-6 h-10 w-20" />
          <div className="skeleton mx-6 h-6 w-40" />
          <div className="skeleton mx-6 h-4" />
          <div className="skeleton mx-6 h-4 w-1/2" />
        </div>
      ))}
    </div>
  );
}
