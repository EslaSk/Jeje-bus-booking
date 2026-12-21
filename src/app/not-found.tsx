import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto grid max-w-xl place-items-center px-4 py-24 text-center">
      <p className="font-display text-7xl font-semibold text-accent drop-shadow-[0_0_24px_rgb(46_242_176/0.4)]">404</p>
      <h1 className="mt-4 font-display text-2xl font-semibold">Wrong turn</h1>
      <p className="mt-2 text-mist-300">We couldn&apos;t find that page or trip. It may have been removed.</p>
      <Link href="/" className="btn-primary mt-6">
        Back to search
      </Link>
    </main>
  );
}
