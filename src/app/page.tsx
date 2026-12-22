import Image from "next/image";
import { Suspense } from "react";
import { HomeSearch } from "@/components/home/home-search";
import { PopularRoutes, PopularRoutesSkeleton } from "@/components/home/popular-routes";
import { RideTypes, RideTypesSkeleton } from "@/components/home/ride-types";
import { SearchFormSkeleton } from "@/components/search/search-form-skeleton";

export default function HomePage() {
  return (
    <main id="main">
      <section className="relative isolate overflow-hidden" aria-labelledby="hero-title">
        {/* Decorative backdrop: Aso Rock and the road into Abuja, darkened so text stays readable. */}
        <Image
          src="/images/hero-abuja.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="-z-20 object-cover object-[50%_58%]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-ink-950/70 sm:hidden"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 max-sm:hidden bg-[linear-gradient(90deg,rgb(4_6_12/0.9)_0%,rgb(4_6_12/0.6)_45%,rgb(4_6_12/0.15)_100%)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-b from-transparent to-ink-950"
        />
        <div className="mx-auto max-w-6xl px-4 pt-10 pb-14 sm:px-6 sm:pt-20 sm:pb-20">
          <p className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/5 px-3 py-1 text-xs font-medium tracking-wide text-accent">
            <span className="size-1.5 rounded-full bg-accent shadow-[0_0_8px_var(--color-accent)]" aria-hidden="true" />
            Intercity travel across Nigeria
          </p>
          <h1
            id="hero-title"
            className="mt-5 max-w-3xl font-display text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl"
          >
            Pick your seat.{" "}
            <span className="bg-[linear-gradient(90deg,var(--color-accent-bright),var(--color-accent)_45%,#6be3ff)] bg-clip-text text-transparent">
              Ride city to city.
            </span>
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-mist-300 sm:text-lg">
            Search trips out of Abuja and across the country, choose your exact seat on a live map of the bus, and get a
            QR ticket for every seat you book.
          </p>
  
          <div className="card mt-8 p-3 sm:p-4">
            <Suspense fallback={<SearchFormSkeleton />}>
              <HomeSearch />
            </Suspense>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <section className="py-8" aria-labelledby="routes-title">
          <SectionHeading id="routes-title" eyebrow="Abuja hub" title="Popular routes" />
          <Suspense fallback={<PopularRoutesSkeleton />}>
            <PopularRoutes />
          </Suspense>
        </section>
  
        <section className="py-8" aria-labelledby="rides-title">
          <SectionHeading id="rides-title" eyebrow="Fleet" title="Choose your ride" />
          <Suspense fallback={<RideTypesSkeleton />}>
            <RideTypes />
          </Suspense>
        </section>
      </div>
    </main>
  );
}

function SectionHeading({ id, eyebrow, title }: { id: string; eyebrow: string; title: string }) {
  return (
    <div className="mb-5">
      <p className="text-xs font-medium tracking-[0.2em] text-accent uppercase">{eyebrow}</p>
      <h2 id={id} className="mt-1 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
        {title}
      </h2>
    </div>
  );
}
