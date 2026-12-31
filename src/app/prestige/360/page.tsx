import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Jeje Prestige in 360°",
  description: "Spin a 3D black Mercedes-Benz V-Class around, then zoom in through the windows to see the leather captain's chairs.",
};

/** Sketchfab model: "Prime Limousine (Mercedes-Benz V-class)" by monostudio, shown with the Sketchfab viewer. */
const MODEL_UID = "034cce30564d4f6fb5569bb4faa91832";
const MODEL_URL = `https://sketchfab.com/3d-models/prime-limousine-mercedes-benz-v-class-${MODEL_UID}`;
const EMBED_URL = `https://sketchfab.com/models/${MODEL_UID}/embed?ui_theme=dark&dnt=1&ui_infos=0&ui_watermark_link=0`;

const TIPS = [
  ["Spin it", "Drag with a finger or the mouse to walk all the way round the outside."],
  ["Look inside", "Pinch or scroll to zoom in through the side windows and see the leather seats."],
  ["Get close", "Double-tap any part of the van to fly the camera to it."],
  ["Full screen", "Use the full-screen button in the corner of the viewer for the best view."],
] as const;

export default function Prestige360Page() {
  return (
    <main id="main" className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-14">
      <div className="space-y-3">
        <Link href="/prestige" className="block w-fit text-sm text-mist-400 hover:text-accent">
          ← Back to Jeje Prestige
        </Link>
        <p className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-xs font-medium tracking-wider text-accent uppercase">
          360° view
        </p>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-balance sm:text-5xl">The V-Class, inside and out.</h1>
        <p className="max-w-2xl text-mist-200">
          Turn the van around, look at it from any side, then zoom in through the windows to see the cabin. Tap the play button to load the 3D view.
        </p>
      </div>

      <div className="overflow-hidden rounded-3xl border border-accent/25 bg-ink-900 shadow-[0_30px_80px_-30px_rgb(214_178_94/0.35)]">
        <div className="relative aspect-[4/5] w-full sm:aspect-video">
          <iframe
            src={EMBED_URL}
            title="Interactive 3D model of a black Mercedes-Benz V-Class"
            className="absolute inset-0 size-full"
            allow="autoplay; fullscreen; xr-spatial-tracking"
            allowFullScreen
            loading="lazy"
            data-testid="prestige-360"
          />
        </div>
      </div>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {TIPS.map(([title, text]) => (
          <li key={title} className="card space-y-1 p-4">
            <p className="font-medium text-accent">{title}</p>
            <p className="text-sm text-mist-300">{text}</p>
          </li>
        ))}
      </ul>

      <section className="card flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between" aria-labelledby="cabin-title">
        <div className="space-y-1">
          <h2 id="cabin-title" className="font-display text-xl font-semibold">
            Your Prestige cabin
          </h2>
          <p className="max-w-2xl text-sm text-mist-400">
            The 3D model shows the V-Class&apos;s shape, size and cabin. Jeje Prestige V-Class vans carry six passengers in leather captain&apos;s
            chairs, three rows of two, as shown on the seating plan.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <Link href="/charter" className="btn-primary">
            Get a Prestige price
          </Link>
          <Link href="/prestige" className="btn-ghost">
            See the seating plan
          </Link>
        </div>
      </section>

      <p className="text-xs text-mist-500">
        3D model: <a href={MODEL_URL} className="underline hover:text-accent" target="_blank" rel="noopener noreferrer">&ldquo;Prime Limousine (Mercedes-Benz V-class)&rdquo;</a> by monostudio, shown with the Sketchfab viewer.
      </p>
    </main>
  );
}
