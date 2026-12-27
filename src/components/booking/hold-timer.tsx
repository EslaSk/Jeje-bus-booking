"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { ClockIcon } from "@/components/icons";
import { holdClock, holdClockSpoken } from "@/lib/holds";

/** A clock that ticks once a second, shared by every timer on the page. */
function subscribe(onTick: () => void) {
  const id = window.setInterval(onTick, 1000);
  return () => window.clearInterval(id);
}
const nowInSeconds = () => Math.floor(Date.now() / 1000);
const noClockOnServer = () => null;

/**
 * Counts down the 10-minute seat hold. When it reaches zero the page
 * re-renders from the server, which shows the expired state. The database
 * enforces expiry on its own; this is only the display.
 */
export function HoldTimer({ expiresAt, label = "Seats held for you", placeholder = "10:00", maxMs }: { expiresAt: string; label?: string; placeholder?: string; maxMs?: number }) {
  const router = useRouter();
  const seconds = useSyncExternalStore(subscribe, nowInSeconds, noClockOnServer);
  const clock = seconds === null ? null : holdClock(expiresAt, seconds * 1000, maxMs);
  const expired = clock?.expired ?? false;
  const minute = clock ? Math.ceil(clock.msLeft / 60_000) : null;

  useEffect(() => {
    if (expired) router.refresh();
  }, [expired, router]);

  return (
    <div
      className={`flex items-center gap-3 rounded-2xl border px-4 py-3 transition-colors ${
        clock?.warning || expired ? "border-held/50 bg-held/10 text-held" : "border-accent/30 bg-accent/5 text-mist-100"
      }`}
      data-testid="hold-timer"
    >
      <ClockIcon className={`size-5 shrink-0 ${clock?.warning ? "text-held" : "text-accent"}`} />
      <div className="min-w-0">
        <p className="text-xs text-mist-400">{label}</p>
        <p className="font-display text-2xl leading-tight font-semibold tabular-nums" aria-hidden="true">
          {clock ? clock.label : placeholder}
        </p>
        {/* Screen readers hear the time once a minute, not every second */}
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {clock &&
            (clock.expired
              ? holdClockSpoken(clock)
              : minute === 1
                ? "Less than a minute left to finish booking"
                : `About ${minute} minutes left to finish booking`)}
        </p>
      </div>
    </div>
  );
}
