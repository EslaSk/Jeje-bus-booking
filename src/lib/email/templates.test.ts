import { describe, expect, it } from "vitest";
import type { Booking } from "../bookings";
import { charterAssignedEmail, charterConfirmationEmail, confirmationEmail, parcelArrivedEmail, parcelConfirmationEmail, reminderEmail, reminderWindow, supportReplyEmail, tripUpdateEmail, waitlistEmail } from "./templates";

const booking = {
  bookingId: "b1",
  reference: "JJ-4KQ9TX",
  status: "paid",
  expiresAt: null,
  paidAt: "2026-12-27T10:00:00Z",
  passengerName: "Ada <Obi>",
  phone: "+2348031234567",
  email: "ada@example.com",
  paymentMethod: "opay",
  paymentReference: "MOCK-AAAAAAAAAA",
  amountPaidNgn: 33_300,
  passengerId: "p1",
  cancelledAt: null,
  refundNgn: null,
  cancelledSeats: [],
  pricing: { subtotalNgn: 37_000, loyaltyPercent: 10, promoPercent: 0, discountNgn: 3_700, upgradeDiscountNgn: 0 },
  promo: null,
  trip: {
    id: "t1",
    departureAt: "2026-12-30T06:30:00.000Z",
    pricePerSeatNgn: 18_500,
    origin: "Lagos",
    originTerminal: "Jibowu Terminal",
    destination: "Abuja",
    destinationTerminal: "Utako Park",
    vehicleTypeSlug: "coach",
    vehicleTypeName: "Long-distance coach",
    vehicleName: "Coach 3",
    plateNumber: "KJA-214HA",
    durationMinutes: 540,
    driver: null,
    updates: [],
  },
  rating: null,
  tickets: [
    { seatNumber: "4A", ticketNumber: "TKT-AAAAA2" },
    { seatNumber: "4B", ticketNumber: "TKT-BBBBB2" },
  ],
} satisfies Booking;

describe("confirmationEmail", () => {
  const e = confirmationEmail(booking, "https://jejebus.vercel.app");
  it("has the route, Lagos time, both seats, the amount, and a link", () => {
    expect(e.subject).toBe("Booking confirmed: Lagos to Abuja, Wednesday, 30 December 2026 (JJ-4KQ9TX)");
    for (const part of ["07:30", "Seat 4A", "TKT-BBBBB2", "₦33,300 by opay (demo)", "https://jejebus.vercel.app/bookings/JJ-4KQ9TX"]) {
      expect(e.text).toContain(part);
    }
    expect(e.html).toContain("2 seats are");
  });
  it("escapes HTML in names", () => {
    expect(e.html).toContain("Ada &lt;Obi&gt;");
    expect(e.html).not.toContain("<Obi>");
  });
  it("never contains the phone number", () => {
    expect(e.html + e.text).not.toContain("8031234567");
  });
});

describe("reminderEmail", () => {
  it("says tomorrow with the time and terminal", () => {
    const e = reminderEmail(booking, "https://jejebus.vercel.app");
    expect(e.subject).toBe("Reminder: Lagos to Abuja tomorrow at 07:30 (JJ-4KQ9TX)");
    expect(e.text).toContain("tomorrow at 07:30 from Jibowu Terminal");
  });
});

describe("reminderWindow", () => {
  it("covers all of tomorrow in Lagos", () => {
    // 08:00 Lagos on 29 Dec -> departures on 30 Dec, Lagos midnight to midnight.
    expect(reminderWindow(new Date("2026-12-29T07:00:00Z"))).toEqual({ from: "2026-12-29T23:00:00.000Z", to: "2026-12-30T23:00:00.000Z" });
    // Just before midnight in Lagos is still "today" there.
    expect(reminderWindow(new Date("2026-12-29T22:30:00Z")).from).toBe("2026-12-29T23:00:00.000Z");
  });
});

describe("supportReplyEmail", () => {
  it("quotes the reply, escapes HTML, and links back to the thread", () => {
    const e = supportReplyEmail({ passengerName: "Ada Obi", subject: "Lost <bag>", reply: "Found it at Jibowu & kept it safe.", threadUrl: "https://jeje.test/account/messages/1" });
    expect(e.subject).toBe("Re: Lost <bag>");
    expect(e.html).toContain("Lost &lt;bag&gt;");
    expect(e.html).toContain("Jibowu &amp; kept");
    expect(e.text).toContain("Hi Ada,");
    expect(e.text).toContain("https://jeje.test/account/messages/1");
  });
});

describe("tripUpdateEmail", () => {
  const base = { passengerName: "Ada Obi", reference: "JJ-4KQ9TX", origin: "Lagos", destination: "Abuja", originTerminal: "Jibowu", departureAt: "2026-12-30T06:30:00.000Z" };
  it("gives the new departure time for a delay", () => {
    const e = tripUpdateEmail({ ...base, update: { kind: "delayed", delayMinutes: 45, message: "Traffic at Berger" } }, "https://jeje.test");
    expect(e.subject).toBe("Delayed: Lagos to Abuja, now about 08:15 (JJ-4KQ9TX)");
    expect(e.text).toContain("instead of 07:30");
    expect(e.text).toContain('"Traffic at Berger"');
    expect(e.text).toContain("https://jeje.test/bookings/JJ-4KQ9TX");
  });
  it("words a notice without a time change", () => {
    const e = tripUpdateEmail({ ...base, update: { kind: "notice", delayMinutes: null, message: "Board at gate 3" } }, "https://jeje.test");
    expect(e.subject).toBe("Trip update: Lagos to Abuja (JJ-4KQ9TX)");
    expect(e.html).toContain("Board at gate 3");
  });
});

describe("waitlistEmail", () => {
  it("links to the trip and says how many seats are free", () => {
    const e = waitlistEmail({ fullName: "Wale Ade", tripId: "t1", origin: "Lagos", destination: "Ibadan", departureAt: "2026-12-30T06:30:00.000Z", seats: 2, seatsLeft: 3 }, "https://jeje.test");
    expect(e.text).toContain("Hi Wale, 3 seats are now free");
    expect(e.text).toContain("https://jeje.test/trips/t1");
  });
});

describe("parcel emails", () => {
  const p = {
    code: "JX-4KQ9TX",
    senderName: "Sade Ade",
    receiverName: "Bayo Ade",
    contents: "Two pairs of shoes",
    collectionCode: "4821",
    origin: "Lagos",
    originTerminal: "Jibowu",
    destination: "Ibadan",
    destinationTerminal: "Iwo Road",
    departureAt: "2026-12-30T06:00:00.000Z",
    priceNgn: 2_800,
  };
  it("gives the drop-off deadline and the collection code", () => {
    const e = parcelConfirmationEmail(p, "https://jeje.test");
    expect(e.subject).toBe("Parcel booked: Lagos to Ibadan (JX-4KQ9TX)");
    expect(e.text).toContain("by 05:00"); // 2 hours before 07:00 Lagos
    expect(e.text).toContain("Collection code: 4821");
    expect(e.text).toContain("https://jeje.test/express/parcels/JX-4KQ9TX");
  });
  it("says where to collect on arrival", () => {
    expect(parcelArrivedEmail(p, "https://jeje.test").text).toContain("JX-4KQ9TX is at Iwo Road");
  });
});

describe("charter emails", () => {
  const c = {
    code: "CH-4KQ9TX",
    contactName: "Chika Obi",
    vehicleTypeName: "Long-distance coach",
    origin: "Lagos",
    destination: "Ibadan",
    pickupAt: "2026-12-30T07:00:00.000Z",
    returnAt: "2027-01-01T15:00:00.000Z",
    pickupPoint: "12 Allen Avenue, Ikeja",
    passengerCount: 40,
    priceNgn: 795_000,
  };
  it("confirms the booking with both pickups", () => {
    const e = charterConfirmationEmail(c, "https://jeje.test");
    expect(e.subject).toBe("Charter booked: Lagos to Ibadan (CH-4KQ9TX)");
    expect(e.text).toContain("Pickup: 08:00");
    expect(e.text).toContain("Return pickup: 16:00");
    expect(e.text).toContain("https://jeje.test/charter/CH-4KQ9TX");
  });
  it("names the driver and plate once assigned", () => {
    const e = charterAssignedEmail(c, { vehicleName: "Charter Coach 1", plateNumber: "LND-301CH", driverFirstName: "Emeka" }, "https://jeje.test");
    expect(e.text).toContain("Emeka will pick you up at 12 Allen Avenue, Ikeja at 08:00");
    expect(e.text).toContain("LND-301CH");
  });
});
