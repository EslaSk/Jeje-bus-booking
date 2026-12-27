import { setWorkTrip } from "@/app/business/actions";
import { ActionButton } from "@/components/business/business-forms";
import { getWorkTripStatus } from "@/lib/business/data";

/** On a booking or charter page: tag the trip for the passenger's company. Nothing shows for people not in a company. */
export async function WorkTrip({ code }: { code: string }) {
  const status = await getWorkTripStatus(code);
  if (!status) return null;
  return (
    <section aria-labelledby="work-trip-title" className="no-print card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between" data-testid="work-trip">
      <div>
        <h2 id="work-trip-title" className="font-display text-base font-semibold">
          {status.forWork ? `Work trip for ${status.company}` : "Travelling for work?"}
        </h2>
        <p className="text-sm text-mist-400">
          {status.forWork ? "Your travel admin sees this trip and its receipt in the company report." : `Add it to ${status.company}'s travel report. The price stays the same.`}
        </p>
      </div>
      <ActionButton action={setWorkTrip.bind(null, code, !status.forWork)} pendingText="Saving…" className={status.forWork ? "btn-ghost shrink-0" : "btn-primary shrink-0"}>
        {status.forWork ? "Make it personal" : "Mark as a work trip"}
      </ActionButton>
    </section>
  );
}
