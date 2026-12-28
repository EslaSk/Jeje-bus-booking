import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { BagIcon, CheckIcon, ChatIcon, ClockIcon, PinIcon, RouteIcon, SeatIcon, ShieldIcon, SparkIcon, TicketIcon, UserIcon } from "@/components/icons";
import { SprinterLayout } from "@/components/prestige/sprinter-layout";
import { Stars } from "@/components/reviews/review-parts";
import { PRESTIGE_INCLUDED } from "@/lib/prestige/lounges";
import { getReviewSummary } from "@/lib/reviews/data";
import { getRoutes } from "@/lib/trips";
import { vehiclePhoto } from "@/lib/vehicle-photos";

export const metadata: Metadata = {
  title: "About Jeje",
  description:
    "Jeje is calm, comfortable intercity travel in Nigeria: bus seats, Comfort rides, coaches, the Prestige Sprinter, whole-vehicle charter, parcels and company travel.",
};

const SERVICES: { title: string; text: string; href: string; cta: string; photo?: string; icon?: React.ReactNode }[] = [
  {
    title: "Standard minibus",
    text: "The 18-seat Toyota Hiace: Nigeria's favourite way between cities, with your own numbered seat and a boarding pass on your phone.",
    href: "/search",
    cta: "Find a seat",
    photo: "minibus",
  },
  {
    title: "Comfort ride",
    text: "A Toyota Sienna with just 7 passenger seats, more legroom and a quieter cabin for the long road.",
    href: "/search",
    cta: "Ride in Comfort",
    photo: "comfort",
  },
  {
    title: "Long-distance coach",
    text: "50 reclining seats and air conditioning for the longest routes, and some coaches have an on-board toilet.",
    href: "/search",
    cta: "See coach trips",
    photo: "coach",
  },
  {
    title: "Jeje Charter",
    text: "Hire a whole vehicle with a driver for a wedding, a church group, a school trip or a team retreat. One way or return, up to 7 nights away.",
    href: "/charter",
    cta: "Hire a bus",
    icon: <RouteIcon className="size-7" />,
  },
  {
    title: "Jeje Express",
    text: "Send a parcel on the next bus. Track every step, and the receiver collects with a code and photo ID.",
    href: "/express",
    cta: "Send a parcel",
    icon: <BagIcon className="size-7" />,
  },
  {
    title: "Jeje Business",
    text: "One company account for your staff's work trips, with a monthly travel report and CSV for your accounts team.",
    href: "/business",
    cta: "Set up your company",
    icon: <UserIcon className="size-7" />,
  },
];

const PROMISES: { icon: React.ReactNode; title: string; text: string }[] = [
  { icon: <SeatIcon className="size-5" />, title: "Your seat, guaranteed", text: "Pick it on a real seat map. The database makes double-booking impossible, and seats are held for you for 10 minutes while you pay." },
  { icon: <TicketIcon className="size-5" />, title: "A pass for every seat", text: "Each seat gets its own ticket number and QR code, by email, in your account, and as a PDF." },
  { icon: <PinIcon className="size-5" />, title: "Live on the road", text: "See where your bus is, and share a live link with family so they know when to come to the park." },
  { icon: <ShieldIcon className="size-5" />, title: "Help in one tap", text: "A help button on every trip, with 112 first and the Jeje control room watching." },
  { icon: <ClockIcon className="size-5" />, title: "Clear refunds", text: "Cancel from your account up to departure: 100% back a day ahead, 80% up to 2 hours before, 50% after that." },
  { icon: <ChatIcon className="size-5" />, title: "In your language", text: "Use Jeje in English, Pidgin, Yoruba, Hausa or Igbo, and reach customer care from your account." },
];

export default function AboutPage() {
  return (
    <main id="main">
      <section className="relative isolate overflow-hidden" aria-labelledby="about-title">
        <Image src="/images/hero-night-road.jpg" alt="" fill priority sizes="100vw" className="-z-20 object-cover object-center" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(4_6_12/0.55)_0%,rgb(4_6_12/0.85)_70%,rgb(4_6_12/1)_100%)]" />
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <p className="text-xs font-medium tracking-[0.25em] text-accent uppercase">About Jeje</p>
          <h1 id="about-title" className="mt-3 max-w-3xl font-display text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
            Travel between cities, <span className="text-accent">jẹ́jẹ́</span>.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-mist-200">
            In Yoruba, <em>jẹ́jẹ́</em> means gently, calmly, without stress. That&apos;s the whole idea. Jeje (say &ldquo;JJ&rdquo;) brings booking a seat,
            hiring a vehicle and sending a parcel into one calm app, so the journey feels as easy as the arrival.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/search" className="btn-primary">
              Book a seat
            </Link>
            <Link href="/prestige" className="btn-ghost">
              Discover Prestige
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-16 px-4 py-12 sm:px-6 sm:py-16">
        <Suspense fallback={<div className="skeleton h-24" />}>
          <Numbers />
        </Suspense>

        <section aria-labelledby="services-title" className="space-y-6">
          <div>
            <p className="text-xs font-medium tracking-[0.2em] text-accent uppercase">What we offer</p>
            <h2 id="services-title" className="mt-1 font-display text-3xl font-semibold tracking-tight">
              Every way to travel, in one place
            </h2>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="about-services">
            {SERVICES.map((s) => {
              const photo = s.photo ? vehiclePhoto(s.photo) : null;
              return (
                <li key={s.title} className="card group flex flex-col overflow-hidden p-0">
                  {photo ? (
                    <div className="relative aspect-[16/9] overflow-hidden">
                      <Image
                        src={photo.src}
                        alt={photo.alt}
                        fill
                        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                        style={{ objectPosition: photo.position }}
                      />
                    </div>
                  ) : (
                    <div className="grid aspect-[16/9] place-items-center bg-[radial-gradient(circle_at_30%_20%,rgb(214_178_94/0.18),transparent_60%)] text-accent" aria-hidden="true">
                      {s.icon}
                    </div>
                  )}
                  <div className="flex flex-1 flex-col gap-2 p-5">
                    <h3 className="font-display text-lg font-semibold">{s.title}</h3>
                    <p className="flex-1 text-sm text-mist-300">{s.text}</p>
                    <Link href={s.href} className="mt-2 text-sm font-medium text-accent underline-offset-4 hover:underline">
                      {s.cta} →
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section
          aria-labelledby="prestige-title"
          className="relative overflow-hidden rounded-3xl border border-accent/30 bg-[radial-gradient(circle_at_80%_0%,rgb(214_178_94/0.14),transparent_55%)] p-6 sm:p-10"
        >
          <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-center">
            <div className="space-y-4">
              <p className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-xs font-medium tracking-wider text-accent uppercase">
                <SparkIcon className="size-3.5" /> Jeje Prestige
              </p>
              <h2 id="prestige-title" className="font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
                Our VIP Sprinter. The whole cabin is yours.
              </h2>
              <p className="text-mist-300">
                A Mercedes-Benz Sprinter with nine leather recliners, a senior driver and a host. For executives, families, weddings and visitors who
                should arrive rested. Wait in a Prestige lounge, or let us collect you from your door.
              </p>
              <ul className="grid gap-2.5 sm:grid-cols-2">
                {PRESTIGE_INCLUDED.map((item) => (
                  <li key={item} className="flex gap-2.5 text-sm text-mist-200">
                    <CheckIcon className="mt-0.5 size-4 shrink-0 text-accent" />
                    {item}
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link href="/prestige" className="btn-primary">
                  See Prestige
                </Link>
                <Link href="/prestige/concierge" className="btn-ghost">
                  Jeje Concierge membership
                </Link>
              </div>
            </div>
            <Suspense fallback={<div className="skeleton mx-auto h-80 w-full max-w-xs" />}>
              <SprinterLayout />
            </Suspense>
          </div>
        </section>

        <section aria-labelledby="promise-title" className="space-y-6">
          <div>
            <p className="text-xs font-medium tracking-[0.2em] text-accent uppercase">The Jeje promise</p>
            <h2 id="promise-title" className="mt-1 font-display text-3xl font-semibold tracking-tight">
              The small things, done properly
            </h2>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PROMISES.map((p) => (
              <li key={p.title} className="card space-y-2 p-5">
                <span className="grid size-10 place-items-center rounded-xl bg-accent/10 text-accent" aria-hidden="true">
                  {p.icon}
                </span>
                <h3 className="font-semibold">{p.title}</h3>
                <p className="text-sm text-mist-300">{p.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="relative isolate overflow-hidden rounded-3xl" aria-labelledby="cta-title">
          <Image src="/intro/hiace-poster.jpg" alt="" fill sizes="(min-width: 1152px) 1152px, 100vw" className="-z-20 object-cover" />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-ink-950/75" />
          <div className="flex flex-col items-start gap-4 p-8 sm:p-12">
            <h2 id="cta-title" className="max-w-xl font-display text-3xl font-semibold tracking-tight text-balance">
              Where are you going next?
            </h2>
            <p className="max-w-xl text-mist-200">Book a seat in under a minute, hire a whole vehicle, or send a parcel today.</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/search" className="btn-primary">
                Book a seat
              </Link>
              <Link href="/charter" className="btn-ghost">
                Hire a vehicle
              </Link>
              <Link href="/faq" className="btn-ghost">
                Questions? Read the FAQ
              </Link>
            </div>
          </div>
        </section>

        <p className="text-center text-xs text-mist-500">Jeje is a portfolio project. Payments are simulated and no money is taken.</p>
      </div>
    </main>
  );
}

/** Real figures from the timetable and ratings, never made-up numbers. */
async function Numbers() {
  const [routes, summary] = await Promise.all([getRoutes(), getReviewSummary()]);
  const cities = new Set(routes.flatMap((r) => [r.origin, r.destination])).size;
  const figures: { value: React.ReactNode; label: string }[] = [
    { value: cities, label: "cities connected" },
    { value: routes.length, label: "routes" },
    { value: 4, label: "kinds of vehicle, from Hiace to Sprinter" },
    {
      value:
        summary.average !== null ? (
          <span className="inline-flex items-center gap-2">
            {summary.average.toFixed(1)} <Stars value={summary.average} className="text-lg" />
          </span>
        ) : (
          5
        ),
      label: summary.average !== null ? `from ${summary.count} passenger rating${summary.count === 1 ? "" : "s"}` : "languages",
    },
  ];
  return (
    <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4" data-testid="about-numbers">
      {figures.map((f) => (
        <div key={f.label} className="card p-5">
          <dd className="font-display text-3xl font-semibold tabular-nums">{f.value}</dd>
          <dt className="mt-1 text-sm text-mist-400">{f.label}</dt>
        </div>
      ))}
    </dl>
  );
}
