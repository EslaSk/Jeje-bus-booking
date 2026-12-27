import { CheckIcon } from "@/components/icons";
import { parcelTimeline, type TimelineInput } from "@/lib/express/parcels";
import { formatShortDate, formatTime } from "@/lib/time";

export function ParcelTimeline({ parcel }: { parcel: TimelineInput }) {
  if (parcel.status === "cancelled" || parcel.status === "expired" || parcel.status === "pending") {
    return <p className="text-sm text-mist-400">{parcel.status === "pending" ? "Waiting for payment." : "This parcel booking was not completed."}</p>;
  }
  return (
    <ol className="space-y-3" data-testid="parcel-timeline">
      {parcelTimeline(parcel).map((s) => (
        <li key={s.key} className="flex items-start gap-3" aria-current={s.state === "current" ? "step" : undefined}>
          <span
            className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border ${
              s.state === "done" ? "border-accent bg-accent/15 text-accent" : s.state === "current" ? "border-held text-held" : "border-white/15 text-mist-500"
            }`}
            aria-hidden="true"
          >
            {s.state === "done" ? <CheckIcon className="size-3.5" /> : <span className="size-1.5 rounded-full bg-current" />}
          </span>
          <span className="text-sm">
            <span className={s.state === "todo" ? "text-mist-500" : "font-medium"}>{s.label}</span>
            {s.at && (
              <span className="block text-xs text-mist-400">
                {formatShortDate(s.at)}, {formatTime(s.at)}
              </span>
            )}
            <span className="sr-only">{s.state === "done" ? " (done)" : s.state === "current" ? " (next)" : ""}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
