import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="no-print mt-16 border-t border-white/5">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-mist-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          © 2026 Jeje. A portfolio project.{" "}
          <Link href="/help" className="text-mist-400 underline-offset-4 hover:text-accent hover:underline">
            Help and contact
          </Link>
          {" · "}
          <Link href="/charter" className="text-mist-400 underline-offset-4 hover:text-accent hover:underline">
            Hire a bus
          </Link>
          {" · "}
          <Link href="/express/track" className="text-mist-400 underline-offset-4 hover:text-accent hover:underline">
            Track a parcel
          </Link>
          {" · "}
          <Link href="/operator" className="text-mist-400 underline-offset-4 hover:text-accent hover:underline">
            Operator console
          </Link>
        </p>
        <p>Payments are simulated. No real money is taken. Times shown in Lagos time (WAT).</p>
      </div>
    </footer>
  );
}
