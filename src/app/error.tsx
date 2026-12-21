"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertIcon } from "@/components/icons";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main id="main" className="mx-auto grid max-w-xl place-items-center px-4 py-24 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-danger/10 text-danger">
        <AlertIcon className="size-6" />
      </span>
      <h1 className="mt-5 font-display text-2xl font-semibold">Something went wrong on our side</h1>
      <p className="mt-2 text-mist-300">
        We couldn&apos;t load this page. Check your connection and try again. Nothing has been booked or charged.
      </p>
      <div className="mt-6 flex gap-3">
        <button type="button" onClick={() => retry()} className="btn-primary">
          Try again
        </button>
        <Link href="/" className="btn-ghost">
          Go home
        </Link>
      </div>
    </main>
  );
}
