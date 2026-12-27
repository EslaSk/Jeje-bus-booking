import { describe, expect, it } from "vitest";
import { rebookHref, splitAccountTrips } from "./account";
import type { AccountBooking } from "./bookings";

const now = Date.parse("2026-12-24T12:00:00Z");
const b = (reference: string, status: AccountBooking["status"], departureAt: string): AccountBooking => ({
  bookingId: reference,
  tripId: `trip-${reference}`,
  reference,
  status,
  amountPaidNgn: 14_000,
  refundNgn: status === "cancelled" ? 14_000 : null,
  seats: ["4B"],
  departureAt,
  origin: "Abuja",
  destination: "Lagos",
  originTerminal: "Utako Terminal",
  vehicleTypeSlug: "minibus",
  vehicleTypeName: "Standard minibus",
});

describe("splitAccountTrips", () => {
  it("sorts trips into upcoming, past, and cancelled", () => {
    const trips = splitAccountTrips(
      [
        b("JJ-PAST01", "paid", "2026-12-20T07:00:00Z"),
        b("JJ-SOON01", "paid", "2026-12-25T07:00:00Z"),
        b("JJ-LATE01", "paid", "2027-01-05T07:00:00Z"),
        b("JJ-CANC01", "cancelled", "2026-12-28T07:00:00Z"),
        b("JJ-PAST02", "paid", "2026-12-22T07:00:00Z"),
        b("JJ-HELD01", "held", "2026-12-26T07:00:00Z"),
      ],
      now,
    );
    expect(trips.upcoming.map((t) => t.reference)).toEqual(["JJ-SOON01", "JJ-LATE01"]);
    expect(trips.past.map((t) => t.reference)).toEqual(["JJ-PAST02", "JJ-PAST01"]);
    expect(trips.cancelled.map((t) => t.reference)).toEqual(["JJ-CANC01"]);
    expect(trips.tripsTaken).toBe(2);
  });

  it("counts a trip as taken once it departs", () => {
    const at = "2026-12-24T12:00:00Z";
    expect(splitAccountTrips([b("JJ-NOW001", "paid", at)], now).tripsTaken).toBe(1);
    expect(splitAccountTrips([b("JJ-NOW001", "paid", at)], now - 1).upcoming).toHaveLength(1);
  });
});

describe("rebookHref", () => {
  it("searches the same route and vehicle again", () => {
    expect(rebookHref({ origin: "Abuja", destination: "Lagos", vehicleTypeSlug: "minibus" }, "2026-12-24")).toBe(
      "/search?from=Abuja&to=Lagos&date=2026-12-24&vehicle=minibus",
    );
  });
});
