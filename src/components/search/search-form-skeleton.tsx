export function SearchFormSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`grid gap-3 ${compact ? "sm:grid-cols-[1fr_2.5rem_1fr_0.8fr_7rem]" : "md:grid-cols-[1fr_2.5rem_1fr_0.8fr_10rem]"}`}
      aria-busy="true"
      aria-label="Loading search form"
    >
      <div className={`skeleton ${compact ? "h-12" : "h-14"}`} />
      <div className="skeleton mx-auto size-10 rounded-full" />
      <div className={`skeleton ${compact ? "h-12" : "h-14"}`} />
      <div className={`skeleton ${compact ? "h-12" : "h-14"}`} />
      <div className={`skeleton ${compact ? "h-12" : "h-14"}`} />
    </div>
  );
}
