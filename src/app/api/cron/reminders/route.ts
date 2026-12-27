import { sendDueReminders } from "@/lib/email/booking-emails";
import { sendWaitlistNotices } from "@/lib/email/trip-emails";

/**
 * Daily trip reminders and waitlist alerts (for seats freed by expired holds), run by Vercel Cron (see vercel.json). Vercel sends
 * "Authorization: Bearer <CRON_SECRET>"; anything else is refused, so the
 * public can't trigger emails.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "unauthorised" }, { status: 401 });
  }
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin).replace(/\/$/, "");
  try {
    const run = await sendDueReminders(new Date(), siteUrl);
    const waitlist = await sendWaitlistNotices(siteUrl);
    return Response.json({ ...run, waitlist }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("reminder job failed:", (e as Error).message);
    return Response.json({ error: "reminder job failed" }, { status: 500 });
  }
}
