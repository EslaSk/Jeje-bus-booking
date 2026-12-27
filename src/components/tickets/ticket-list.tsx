import { TicketIcon } from "@/components/icons";
import type { Booking } from "@/lib/bookings";
import { ticketQrSvg } from "@/lib/qr";
import { slipHref } from "@/lib/tickets/slip-pdf";
import { TicketCard } from "./ticket-card";

/** One ticket card, with its own QR code, per seat in the booking. */
export async function TicketList({ booking }: { booking: Booking }) {
  const { trip } = booking;
  const qrCodes = await Promise.all(booking.tickets.map((t) => ticketQrSvg(t.ticketNumber)));
  const count = booking.tickets.length;

  return (
    <section aria-labelledby="tickets-title" className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="tickets-title" className="flex items-center gap-2 font-display text-xl font-semibold">
          <TicketIcon className="size-5 text-accent" />
          {count === 1 ? "Your ticket" : `Your ${count} tickets`}
        </h2>
        <p className="hidden text-sm text-mist-400 sm:block">One ticket and QR code per seat</p>
      </div>
      <ol className="space-y-4">
        {booking.tickets.map((ticket, i) => (
          <li key={ticket.ticketNumber} className="motion-safe:animate-fade-up" style={{ animationDelay: `${i * 80}ms` }}>
            <TicketCard
              seatNumber={ticket.seatNumber}
              ticketNumber={ticket.ticketNumber}
              qrSvg={qrCodes[i]}
              passengerName={booking.passengerName}
              status={booking.status}
              origin={trip.origin}
              originTerminal={trip.originTerminal}
              destination={trip.destination}
              destinationTerminal={trip.destinationTerminal}
              departureAt={trip.departureAt}
              vehicleTypeSlug={trip.vehicleTypeSlug}
              vehicleTypeName={trip.vehicleTypeName}
              pricePerSeatNgn={trip.pricePerSeatNgn}
              index={i + 1}
              count={count}
              slipHref={booking.status === "paid" ? slipHref(booking.reference, ticket.ticketNumber) : undefined}
            />
          </li>
        ))}
      </ol>
    </section>
  );
}
