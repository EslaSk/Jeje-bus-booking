/** Always visible on the payment page: nothing here charges real money. */
export function DemoBanner() {
  return (
    <div
      role="note"
      className="sticky top-[4.5rem] z-30 mb-6 flex items-center gap-3 rounded-2xl border border-held/40 bg-ink-900/90 px-4 py-2.5 text-sm shadow-card backdrop-blur-xl"
      data-testid="demo-banner"
    >
      <span className="size-2 shrink-0 rounded-full bg-held shadow-[0_0_10px_var(--color-held)]" aria-hidden="true" />
      <p>
        <strong className="font-semibold text-held">Demo mode: no money is charged.</strong>{" "}
        <span className="text-mist-300">Use the test cards below and never enter a real card.</span>
      </p>
    </div>
  );
}
