import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchResults, SearchResultsSkeleton } from "@/components/search/search-results";

export const metadata: Metadata = { title: "Search trips" };

export default function SearchPage(props: PageProps<"/search">) {
  return (
    <main id="main" className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      <Suspense fallback={<SearchResultsSkeleton />}>
        <SearchResults searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
