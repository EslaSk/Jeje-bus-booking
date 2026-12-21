import { Suspense } from "react";
import { HomeSearch } from "@/components/home/home-search";
import { PopularRoutes, PopularRoutesSkeleton } from "@/components/home/popular-routes";
import { RideTypes, RideTypesSkeleton } from "@/components/home/ride-types";
import { SearchFormSkeleton } from "@/components/search/search-form-skeleton";

export default function HomePage() {
  return (
    <main id="main" className="mx-auto max-w-6xl px-4 sm:px-6">
      <section className="pt-10 pb-12 sm:pt-20" aria-labelledby="hero-title">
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
      </section>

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
