import { createServiceClient } from "../supabase/service";
import { emailEnabled, sendEmail } from "./send";
import { tripUpdateEmail, waitlistEmail } from "./templates";

/**
 * Delay notices and waitlist alerts. The database hands out each email once
 * (claim_trip_update_emails / claim_waitlist_notifications mark rows as they
 * return them), so retries and overlapping runs never send twice. Nothing is
 * claimed while email is switched off. Server only (service role).
 */

type UpdateRow = {
  kind: "delayed" | "notice";
  delay_minutes: number | null;
  message: string | null;
  trips: { departure_at: string; routes: { origin: string; destination: string; origin_terminal: string } };
};

export async function sendTripUpdateEmails(updateId: string, siteUrl: string): Promise<{ sent: number; failed: number }> {
  const run = { sent: 0, failed: 0 };
  if (!emailEnabled()) return run;
  const admin = createServiceClient();
  const { data: update } = await admin
    .from("trip_updates")
    .select("kind, delay_minutes, message, trips!inner(departure_at, routes!inner(origin, destination, origin_terminal))")
    .eq("id", updateId)
    .maybeSingle<UpdateRow>();
  if (!update || (update.kind !== "delayed" && update.kind !== "notice")) return run;

  const { data: recipients, error } = await admin.rpc("claim_trip_update_emails", { p_update_id: updateId });
  if (error) throw new Error(`claim_trip_update_emails failed: ${error.message}`);
  for (const r of (recipients ?? []) as { reference_code: string; passenger_name: string | null; email: string }[]) {
    const email = tripUpdateEmail(
      {
        passengerName: r.passenger_name,
        reference: r.reference_code,
        origin: update.trips.routes.origin,
        destination: update.trips.routes.destination,
        originTerminal: update.trips.routes.origin_terminal,
        departureAt: update.trips.departure_at,
        update: { kind: update.kind, delayMinutes: update.delay_minutes, message: update.message },
      },
      siteUrl,
    );
    const result = await sendEmail({ to: r.email, ...email });
    if (result.status === "sent") run.sent++;
    else run.failed++;
  }
  return run;
}

type WaitlistRow = {
  trip_id: string;
  seats: number;
  seats_left: number;
  email: string;
  full_name: string;
  origin: string;
  destination: string;
  departure_at: string;
};

/** Emails everyone whose waitlisted trip now has enough free seats (one trip, or all). */
export async function sendWaitlistNotices(siteUrl: string, tripId?: string): Promise<{ sent: number; failed: number }> {
  const run = { sent: 0, failed: 0 };
  if (!emailEnabled()) return run;
  const { data, error } = await createServiceClient().rpc("claim_waitlist_notifications", { p_trip_id: tripId ?? undefined });
  if (error) throw new Error(`claim_waitlist_notifications failed: ${error.message}`);
  for (const w of (data ?? []) as WaitlistRow[]) {
    const email = waitlistEmail(
      {
        fullName: w.full_name,
        tripId: w.trip_id,
        origin: w.origin,
        destination: w.destination,
        departureAt: w.departure_at,
        seats: w.seats,
        seatsLeft: w.seats_left,
      },
      siteUrl,
    );
    const result = await sendEmail({ to: w.email, ...email });
    if (result.status === "sent") run.sent++;
    else run.failed++;
  }
  return run;
}
