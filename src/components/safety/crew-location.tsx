"use client";

import { useEffect, useRef, useState } from "react";
import { reportPosition } from "@/app/operator/safety-actions";

/**
 * For the crew's phone on the trip page: shares where the bus is about once a
 * minute while the page is open. Nothing is sent until "Start" is pressed.
 */
export function CrewLocation({ tripId }: { tripId: string }) {
  const [sharing, setSharing] = useState(false);
  const [status, setStatus] = useState<string>("Not sharing");
  const lastSent = useRef(0);

  useEffect(() => {
    if (!sharing || !navigator.geolocation) return;
    const id = navigator.geolocation.watchPosition(
      async (p) => {
        if (Date.now() - lastSent.current < 55_000) return;
        lastSent.current = Date.now();
        const result = await reportPosition(tripId, p.coords.latitude, p.coords.longitude, p.coords.accuracy ?? null);
        setStatus(result === "error" ? "Couldn't send the last position. Retrying…" : `Sent at ${new Date().toLocaleTimeString("en-NG", { timeZone: "Africa/Lagos", hour: "2-digit", minute: "2-digit" })}`);
        if (result === "error") lastSent.current = 0;
      },
      () => setStatus("Location permission was refused."),
      { enableHighAccuracy: true, maximumAge: 30_000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [sharing, tripId]);

  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <button type="button" className={sharing ? "btn-ghost px-3 py-2 text-sm" : "btn-primary px-3 py-2 text-sm"} onClick={() => {
          if (!sharing && !navigator.geolocation) {
            setStatus("This device can't share its location.");
            return;
          }
          setStatus("Waiting for the first position…");
          setSharing((s) => !s);
        }} aria-pressed={sharing}>
        {sharing ? "Stop sharing location" : "Start sharing location"}
      </button>
      <span className="text-mist-400" role="status" aria-live="polite">
        {sharing || status.startsWith("This device") ? status : "Not sharing"}
      </span>
    </div>
  );
}
