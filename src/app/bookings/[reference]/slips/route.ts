import { getAccessibleBooking } from "@/lib/bookings";
import { isTicketNumber, normalizeReferenceCode } from "@/lib/codes";
import { bookingSlips, renderSlipsPdf, slipFileName } from "@/lib/tickets/slip-pdf";

/**
 * PDF boarding-pass slips for a paid booking: all seats, or ?ticket=TKT-XXXXXX
 * for one. Same access rule as the booking page: this device paid or looked
 * it up, or it is on the signed-in passenger's account.
 */
export async function GET(request: Request, ctx: RouteContext<"/bookings/[reference]/slips">) {
  const { reference: raw } = await ctx.params;
  const reference = normalizeReferenceCode(decodeURIComponent(raw));
  const booking = reference ? await getAccessibleBooking(reference) : null;
  if (!booking || booking.status !== "paid") {
    return new Response("Booking not found on this device.", { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  const ticket = new URL(request.url).searchParams.get("ticket");
  if (ticket !== null && !isTicketNumber(ticket)) return new Response("Not a ticket number.", { status: 400 });
  const slips = bookingSlips(booking, ticket ?? undefined);
  if (!slips.length) return new Response("No such ticket on this booking.", { status: 404 });

  const pdf = await renderSlipsPdf(slips);
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${slipFileName(booking.reference, ticket ? slips[0].seatNumber : undefined)}"`,
      // Personal data: never cache in shared caches.
      "Cache-Control": "private, no-store",
    },
  });
}
