import Image from "next/image";
import { Suspense } from "react";
import { HomeSearch } from "@/components/home/home-search";
import { PopularRoutes, PopularRoutesSkeleton } from "@/components/home/popular-routes";
import { RideTypes, RideTypesSkeleton } from "@/components/home/ride-types";
import { PassengerReviews } from "@/components/home/passenger-reviews";
import { SearchFormSkeleton } from "@/components/search/search-form-skeleton";
import { T } from "@/components/i18n/t";

export default function HomePage() {
  return (
    <main id="main">
      <section className="relative isolate overflow-hidden" aria-labelledby="hero-title">
        {/* Decorative backdrop: highway light trails at night, darkened so text stays readable. */}
        <Image
          src="/images/hero-night-road.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="-z-20 object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-ink-950/75 sm:hidden"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 max-sm:hidden bg-[linear-gradient(90deg,rgb(10_22_51/0.92)_0%,rgb(10_22_51/0.7)_45%,rgb(10_22_51/0.25)_100%)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-b from-transparent to-ink-950"
        />
        <div className="mx-auto max-w-6xl px-4 pt-10 pb-14 sm:px-6 sm:pt-20 sm:pb-20">
          <p className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/5 px-3 py-1 text-xs font-medium tracking-wide text-accent">
            <span className="size-1.5 rounded-full bg-accent shadow-[0_0_8px_var(--color-accent)]" aria-hidden="true" />
            <T k="home.eyebrow" />
          </p>
          <h1
            id="hero-title"
            className="mt-5 max-w-3xl font-display text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl"
          >
            <T k="home.titleA" />{" "}
            <span className="bg-[linear-gradient(90deg,var(--color-accent-bright),var(--color-coral)_55%,#ff5fa2)] bg-clip-text text-transparent">
              <T k="home.titleB" />
            </span>
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-mist-300 sm:text-lg">
            <T k="home.intro" />
          </p>
  
          <div className="card mt-8 p-3 sm:p-4">
            <Suspense fallback={<SearchFormSkeleton />}>
              <HomeSearch />
            </Suspense>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <section className="band-light py-14" aria-labelledby="routes-title">
          <SectionHeading id="routes-title" eyebrow={<T k="home.routesEyebrow" />} title={<T k="home.routesTitle" />} />
          <Suspense fallback={<PopularRoutesSkeleton />}>
            <PopularRoutes />
          </Suspense>
        </section>
  
        <section className="band-navy py-14" aria-labelledby="rides-title">
          <SectionHeading id="rides-title" eyebrow={<T k="home.ridesEyebrow" />} title={<T k="home.ridesTitle" />} />
          <Suspense fallback={<RideTypesSkeleton />}>
            <RideTypes />
          </Suspense>
        </section>

        <Suspense fallback={null}>
          <PassengerReviews />
        </Suspense>
      </div>
    </main>
  );
}

function SectionHeading({ id, eyebrow, title }: { id: string; eyebrow: React.ReactNode; title: React.ReactNode }) {
  return (
    <div className="mb-5">
      <p className="text-xs font-medium tracking-[0.2em] text-coral uppercase">{eyebrow}</p>
      <h2 id={id} className="mt-1 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
        {title}
      </h2>
    </div>
  );
}
