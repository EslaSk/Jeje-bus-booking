import { acknowledgeAlert } from "@/app/operator/safety-actions";
import { SubmitButton } from "@/components/operator/fields";
import { AlertIcon } from "@/components/icons";
import { formatNigerianPhone } from "@/lib/passenger";
import type { OpenAlert } from "@/lib/safety/data";
import { mapLink } from "@/lib/trip-live";
import { formatShortDate, formatTime } from "@/lib/time";

/** Passenger alerts nobody has picked up yet. Emergencies first. */
export function AlertsPanel({ alerts }: { alerts: OpenAlert[] }) {
  if (alerts.length === 0) return null;
  return (
    <section className="card space-y-3 border-danger/40 bg-danger/5 p-5" aria-labelledby="alerts-title" data-testid="safety-alerts">
      <h2 id="alerts-title" className="flex items-center gap-2 font-display text-lg font-semibold">
        <AlertIcon className="size-5 text-danger" /> Passenger alerts ({alerts.length})
      </h2>
      <p className="text-sm text-mist-300">Call the passenger now. For emergencies, make sure 112 has been called and give them the plate and position.</p>
      <ul className="space-y-2.5">
        {alerts.map((a) => (
          <li key={a.id} className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-ink-900/60 p-4 text-sm sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="font-semibold">
                <span className={a.kind === "emergency" ? "text-danger" : "text-held"}>{a.kind === "emergency" ? "Emergency" : "Concern"}</span> ·{" "}
                {a.passengerName},{" "}
                <a href={`tel:${a.phone}`} className="underline-offset-4 hover:underline">
                  {formatNigerianPhone(a.phone)}
                </a>
              </p>
              <p className="text-mist-300">
                {a.origin} → {a.destination}, {formatShortDate(a.departureAt)} {formatTime(a.departureAt)} · plate <span className="font-mono">{a.plateNumber}</span> · {a.reference}
              </p>
              {a.message && <p className="mt-1">&ldquo;{a.message}&rdquo;</p>}
              <p className="text-xs text-mist-400">
                Sent {formatTime(a.createdAt)}
                {a.lat !== null && a.lng !== null && (
                  <>
                    {" · "}
                    <a href={mapLink(a.lat, a.lng)} target="_blank" rel="noreferrer" className="text-accent underline-offset-4 hover:underline">
                      Their location
                    </a>
                  </>
                )}
              </p>
            </div>
            <form action={acknowledgeAlert.bind(null, a.id)}>
              <SubmitButton pendingText="Saving…" className="btn-ghost px-3 py-2 text-sm">
                We&apos;re on it
              </SubmitButton>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
