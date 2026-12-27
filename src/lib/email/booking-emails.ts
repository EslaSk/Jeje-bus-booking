import { getBooking } from "../bookings";
import { createServiceClient } from "../supabase/service";
import { bookingSlips, renderSlipsPdf, slipFileName } from "../tickets/slip-pdf";
import { emailEnabled, sendEmail } from "./send";
import { confirmationEmail, reminderEmail, reminderWindow } from "./templates";

/**
 * Sends booking emails exactly once each. A booking is "claimed" first by
 * setting its *_sent_at column where it is still empty: if two requests race,
 * only one update matches. A failed send releases the claim so it can retry.
 * Server only (service role).
 */
type Column = "confirmation_sent_at" | "reminder_sent_at";

async function claim(bookingId: string, column: Column): Promise<boolean> {
  const { data, error } = await createServiceClient()
    .from("bookings")
    .update({ [column]: new Date().toISOString() })
    .eq("id", bookingId)
    .eq("status", "paid")
    .is(column, null)
    .select("id");
  if (error) throw new Error(`claim ${column} failed: ${error.message}`);
  return (data?.length ?? 0) > 0;
}

async function release(bookingId: string, column: Column): Promise<void> {
  const { error } = await createServiceClient().from("bookings").update({ [column]: null }).eq("id", bookingId);
  if (error) console.error(`release ${column} failed:`, error.message);
}

export type EmailOutcome = "sent" | "skipped" | "already-sent" | "failed";

export async function sendBookingConfirmation(bookingId: string, siteUrl: string): Promise<EmailOutcome> {
  if (!emailEnabled()) return "skipped";
  if (!(await claim(bookingId, "confirmation_sent_at"))) return "already-sent";
  try {
    const booking = await getBooking(bookingId);
    if (!booking?.email || booking.status !== "paid") {
      await release(bookingId, "confirmation_sent_at");
      return "failed";
    }
    const pdf = await renderSlipsPdf(bookingSlips(booking));
    const result = await sendEmail({
      to: booking.email,
      ...confirmationEmail(booking, siteUrl),
      attachments: [{ filename: slipFileName(booking.reference), content: pdf }],
    });
    if (result.status === "sent") return "sent";
    console.error(`confirmation email for ${booking.reference} failed:`, result.status === "failed" ? result.error : result.status);
    await release(bookingId, "confirmation_sent_at");
    return "failed";
  } catch (e) {
    console.error("confirmation email failed:", (e as Error).message);
    await release(bookingId, "confirmation_sent_at");
    return "failed";
  }
}

export type ReminderRun = { due: number; sent: number; failed: number; confirmationsRetried: number };

/** Daily job: remind everyone travelling tomorrow (Lagos), and retry any confirmation that didn't go out. */
export async function sendDueReminders(now: Date, siteUrl: string): Promise<ReminderRun> {
  const run: ReminderRun = { due: 0, sent: 0, failed: 0, confirmationsRetried: 0 };
  if (!emailEnabled()) return run;
  const client = createServiceClient();
  const { from, to } = reminderWindow(now);

  const { data, error } = await client
    .from("bookings")
    .select("id, trips!inner(departure_at)")
    .eq("status", "paid")
    .is("reminder_sent_at", null)
    .gte("trips.departure_at", from)
    .lt("trips.departure_at", to)
    .limit(500)
    .returns<{ id: string }[]>();
  if (error) throw new Error(`reminder lookup failed: ${error.message}`);
  run.due = data?.length ?? 0;

  for (const { id } of data ?? []) {
    if (!(await claim(id, "reminder_sent_at"))) continue;
    const booking = await getBooking(id);
    const result = booking?.email ? await sendEmail({ to: booking.email, ...reminderEmail(booking, siteUrl) }) : null;
    if (result?.status === "sent") run.sent++;
    else {
      run.failed++;
      await release(id, "reminder_sent_at");
    }
  }

  // Confirmations that failed in the last two days and whose trip hasn't left yet.
  const { data: missed } = await client
    .from("bookings")
    .select("id, trips!inner(departure_at)")
    .eq("status", "paid")
    .is("confirmation_sent_at", null)
    .gte("paid_at", new Date(now.getTime() - 2 * 86_400_000).toISOString())
    .gt("trips.departure_at", now.toISOString())
    .limit(100)
    .returns<{ id: string }[]>();
  for (const { id } of missed ?? []) {
    if ((await sendBookingConfirmation(id, siteUrl)) === "sent") run.confirmationsRetried++;
  }
  return run;
}
