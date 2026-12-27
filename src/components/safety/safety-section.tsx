import { io } from "next/cache";
import { siteOrigin } from "@/lib/auth/passenger";
import type { Booking } from "@/lib/bookings";
import { getActiveShare, getMyTripLive, onTripWindow } from "@/lib/safety/data";
import { SUPPORT_CONTACT, telHref } from "@/lib/support/contact";
import { EmergencyPanel } from "./emergency-panel";
import { LiveTripCard } from "./live-trip-card";
import { ShareTrip } from "./share-trip";

/**
 * Live position, share my trip, and the help button, for the passenger who
 * booked (the database returns nothing for anyone else).
 */
export async function SafetySection({ booking }: { booking: Booking }) {
  if (!booking.passengerId) return null;
  await io(); // the windows below depend on the current time
  const live = await getMyTripLive(booking.reference);
  if (!live) return null;
  const now = new Date();
  const onTrip = onTripWindow(live.departureAt, live.durationMinutes, live.delayMinutes, now);
  const shareOpen = now.getTime() <= Date.parse(live.departureAt) + (live.durationMinutes + 360 + live.delayMinutes) * 60_000;
  const [share, origin] = await Promise.all([shareOpen ? getActiveShare(booking.bookingId) : null, siteOrigin()]);
  const firstName = (booking.passengerName ?? "").split(" ")[0] || "me";

  return (
    <>
      {onTrip && <LiveTripCard trip={live} now={now} />}
      {(onTrip || shareOpen) && (
        <div className={`grid gap-6 ${onTrip ? "lg:grid-cols-2" : ""} lg:items-start`}>
          {shareOpen && (
            <ShareTrip
              reference={booking.reference}
              existing={share ? { token: share.token, url: `${origin}/share/${share.token}` } : null}
              firstName={firstName}
              destination={live.destination}
            />
          )}
          {onTrip && <EmergencyPanel reference={booking.reference} careTel={telHref()} careDisplay={SUPPORT_CONTACT.phoneDisplay} />}
        </div>
      )}
    </>
  );
}
