import { Logo } from "./logo";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-ink-950/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <p className="hidden items-center gap-2 rounded-full border border-white/10 px-3 py-1 text-xs text-mist-400 sm:flex">
          <span className="size-1.5 rounded-full bg-accent shadow-[0_0_8px_var(--color-accent)]" aria-hidden="true" />
          Live seat availability
        </p>
      </div>
    </header>
  );
}
