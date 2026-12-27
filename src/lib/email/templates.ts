import type { Booking } from "../bookings";
import { formatNaira } from "../money";
import { PAYMENT_METHOD_LABELS } from "../payments/types";
import { addDays, formatLongDate, formatTime, lagosDateString, lagosLocalToUtc } from "../time";

/**
 * Booking emails as plain functions of the booking, so they are easy to test.
 * They never include the passenger's ID number or card details.
 */
export type RenderedEmail = { subject: string; html: string; text: string };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

function layout(title: string, intro: string, rows: [string, string][], seats: Booking["tickets"], cta: { href: string; label: string }, footer: string): string {
  const rowHtml = rows
    .map(([k, v]) => `<tr><td style="padding:4px 0;color:#5b6474;font-size:13px;width:120px">${esc(k)}</td><td style="padding:4px 0;font-size:14px;color:#0b0f19">${esc(v)}</td></tr>`)
    .join("");
  const seatHtml = seats
    .map((t) => `<tr><td style="padding:6px 0;font-size:15px;font-weight:600">Seat ${esc(t.seatNumber)}</td><td style="padding:6px 0;font-family:monospace;font-size:13px;color:#5b6474">${esc(t.ticketNumber)}</td></tr>`)
    .join("");
  return `<!doctype html><html><body style="margin:0;background:#f3f5f8;font-family:Helvetica,Arial,sans-serif;color:#0b0f19">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f5f8;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;padding:28px">
<tr><td style="font-size:18px;font-weight:700;color:#13b884;letter-spacing:1px">JEJE</td></tr>
<tr><td style="padding-top:16px;font-size:22px;font-weight:700">${esc(title)}</td></tr>
<tr><td style="padding-top:8px;font-size:15px;line-height:1.5;color:#2b3240;white-space:pre-line">${esc(intro)}</td></tr>
<tr><td style="padding-top:16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rowHtml}</table></td></tr>
${seatHtml ? `<tr><td style="padding-top:16px;border-top:1px solid #e6e9ef"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${seatHtml}</table></td></tr>` : ""}
<tr><td style="padding-top:20px"><a href="${esc(cta.href)}" style="display:inline-block;background:#13b884;color:#04060c;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:12px">${esc(cta.label)}</a></td></tr>
<tr><td style="padding-top:20px;font-size:12px;line-height:1.5;color:#5b6474">${esc(footer)}</td></tr>
</table></td></tr></table></body></html>`;
}

function textBody(title: string, intro: string, rows: [string, string][], seats: Booking["tickets"], cta: { href: string; label: string }, footer: string): string {
  return [
    title,
    "",
    intro,
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    ...seats.map((t) => `Seat ${t.seatNumber}: ${t.ticketNumber}`),
    "",
    `${cta.label}: ${cta.href}`,
    "",
    footer,
  ].join("\n");
}

function tripRows(b: Booking): [string, string][] {
  return [
    ["Booking", b.reference],
    ["Route", `${b.trip.origin} to ${b.trip.destination}`],
    ["Departs", `${formatTime(b.trip.departureAt)}, ${formatLongDate(b.trip.departureAt)}`],
    ["From", b.trip.originTerminal],
    ["To", b.trip.destinationTerminal],
    ["Vehicle", `${b.trip.vehicleTypeName} (${b.trip.plateNumber})`],
  ];
}

const DEMO_NOTE = "Jeje is a demo: no real money was charged. Times are Lagos time (WAT).";

export function confirmationEmail(b: Booking, siteUrl: string): RenderedEmail {
  const seats = b.tickets.length;
  const title = "You're booked";
  const intro = `Hi ${b.passengerName ?? "there"}, your ${seats === 1 ? "seat is" : `${seats} seats are`} confirmed. Your boarding passes are attached as a PDF, one slip per seat.`;
  const rows: [string, string][] = [
    ...tripRows(b),
    ["Paid", `${formatNaira(b.amountPaidNgn ?? 0)}${b.paymentMethod ? ` by ${PAYMENT_METHOD_LABELS[b.paymentMethod].toLowerCase()} (demo)` : ""}`],
  ];
  const cta = { href: `${siteUrl}/bookings/${b.reference}`, label: "View your tickets" };
  const footer = `Arrive 30 minutes before departure. You can cancel from your account up to departure: 100% back 24 hours or more before, 80% up to 2 hours before, 50% after that. ${DEMO_NOTE}`;
  return {
    subject: `Booking confirmed: ${b.trip.origin} to ${b.trip.destination}, ${formatLongDate(b.trip.departureAt)} (${b.reference})`,
    html: layout(title, intro, rows, b.tickets, cta, footer),
    text: textBody(title, intro, rows, b.tickets, cta, footer),
  };
}

export function reminderEmail(b: Booking, siteUrl: string): RenderedEmail {
  const title = "Your trip is tomorrow";
  const intro = `Hi ${b.passengerName ?? "there"}, a reminder that you travel tomorrow at ${formatTime(b.trip.departureAt)} from ${b.trip.originTerminal}. Please arrive 30 minutes early with your boarding pass.`;
  const cta = { href: `${siteUrl}/bookings/${b.reference}`, label: "Open your boarding passes" };
  const footer = `Plans changed? You can still cancel from your account for an 80% refund up to 2 hours before departure. ${DEMO_NOTE}`;
  return {
    subject: `Reminder: ${b.trip.origin} to ${b.trip.destination} tomorrow at ${formatTime(b.trip.departureAt)} (${b.reference})`,
    html: layout(title, intro, tripRows(b), b.tickets, cta, footer),
    text: textBody(title, intro, tripRows(b), b.tickets, cta, footer),
  };
}

/** The reminder job runs once a day: it reminds every trip leaving "tomorrow", Lagos time. */
export function reminderWindow(now: Date): { from: string; to: string } {
  const tomorrow = addDays(lagosDateString(now), 1);
  return { from: lagosLocalToUtc(tomorrow, "00:00")!, to: lagosLocalToUtc(addDays(tomorrow, 1), "00:00")! };
}

/** Customer care replied to a passenger's message. The reply is quoted in full. */
export function supportReplyEmail(m: { passengerName: string; subject: string; reply: string; threadUrl: string }): RenderedEmail {
  const title = "Jeje customer care replied";
  const intro = `Hi ${m.passengerName.split(" ")[0]}, here is our reply about "${m.subject}":\n\n${m.reply}`;
  const cta = { href: m.threadUrl, label: "Reply in your account" };
  const footer = "Please reply from your account so the whole conversation stays in one place.";
  return {
    subject: `Re: ${m.subject}`,
    html: layout(title, intro, [], [], cta, footer),
    text: textBody(title, intro, [], [], cta, footer),
  };
}

export type TripUpdateEmailInput = {
  passengerName: string | null;
  reference: string;
  origin: string;
  destination: string;
  originTerminal: string;
  departureAt: string;
  update: { kind: "delayed" | "notice"; delayMinutes: number | null; message: string | null };
};

/** A delay or notice from the terminal, sent to every paid passenger on the trip. */
export function tripUpdateEmail(m: TripUpdateEmailInput, siteUrl: string): RenderedEmail {
  const delayed = m.update.kind === "delayed" && m.update.delayMinutes;
  const newTime = delayed ? new Date(Date.parse(m.departureAt) + (m.update.delayMinutes ?? 0) * 60_000).toISOString() : m.departureAt;
  const title = delayed ? `Your bus is delayed ${m.update.delayMinutes} minutes` : "An update on your trip";
  const intro = [
    `Hi ${m.passengerName?.split(" ")[0] ?? "there"},`,
    delayed
      ? `your ${m.origin} to ${m.destination} bus on ${formatLongDate(m.departureAt)} now leaves at about ${formatTime(newTime)} instead of ${formatTime(m.departureAt)}.`
      : `there is an update on your ${m.origin} to ${m.destination} trip on ${formatLongDate(m.departureAt)}.`,
    m.update.message ? `\n"${m.update.message}"` : "",
  ].join(" ");
  const rows: [string, string][] = [
    ["Booking", m.reference],
    ["From", m.originTerminal],
    ["Leaves", `${formatTime(newTime)}, ${formatLongDate(newTime)}`],
  ];
  const cta = { href: `${siteUrl}/bookings/${m.reference}`, label: "See the latest on your trip" };
  const footer = "Please still arrive at the terminal in good time: delays can get shorter. Times are Lagos time (WAT).";
  return {
    subject: delayed ? `Delayed: ${m.origin} to ${m.destination}, now about ${formatTime(newTime)} (${m.reference})` : `Trip update: ${m.origin} to ${m.destination} (${m.reference})`,
    html: layout(title, intro, rows, [], cta, footer),
    text: textBody(title, intro, rows, [], cta, footer),
  };
}

export type WaitlistEmailInput = { fullName: string; tripId: string; origin: string; destination: string; departureAt: string; seats: number; seatsLeft: number };

/** Seats came free on a trip the passenger was waiting for. */
export function waitlistEmail(m: WaitlistEmailInput, siteUrl: string): RenderedEmail {
  const title = "Seats are free on your trip";
  const intro = `Hi ${m.fullName.split(" ")[0]}, ${m.seatsLeft} ${m.seatsLeft === 1 ? "seat is" : "seats are"} now free on the ${m.origin} to ${m.destination} bus at ${formatTime(m.departureAt)} on ${formatLongDate(m.departureAt)}. You asked for ${m.seats}. Seats go to whoever books first, so book soon.`;
  const cta = { href: `${siteUrl}/trips/${m.tripId}`, label: "Choose your seats" };
  const footer = "You got this email because you joined the waitlist for this trip. We only email once.";
  return {
    subject: `Seats free: ${m.origin} to ${m.destination}, ${formatTime(m.departureAt)} ${formatLongDate(m.departureAt)}`,
    html: layout(title, intro, [], [], cta, footer),
    text: textBody(title, intro, [], [], cta, footer),
  };
}

export type ParcelEmailInput = {
  code: string;
  senderName: string;
  receiverName: string;
  contents: string;
  collectionCode: string;
  origin: string;
  originTerminal: string;
  destination: string;
  destinationTerminal: string;
  departureAt: string;
  priceNgn: number;
};

/** Jeje Express: booked and paid. Carries the collection code the sender passes to the receiver. */
export function parcelConfirmationEmail(p: ParcelEmailInput, siteUrl: string): RenderedEmail {
  const dropBy = new Date(Date.parse(p.departureAt) - 2 * 3_600_000).toISOString();
  const title = "Your parcel is booked";
  const intro = `Hi ${p.senderName.split(" ")[0]}, bring your parcel to ${p.originTerminal} by ${formatTime(dropBy)} on ${formatLongDate(dropBy)} (2 hours before the bus leaves). Write ${p.code} on it. Send ${p.receiverName} the collection code below: they need it, and their ID, to collect.`;
  const rows: [string, string][] = [
    ["Parcel", p.code],
    ["Collection code", p.collectionCode],
    ["Contents", p.contents],
    ["Route", `${p.origin} to ${p.destination}`],
    ["Bus leaves", `${formatTime(p.departureAt)}, ${formatLongDate(p.departureAt)}`],
    ["Collect at", p.destinationTerminal],
    ["Paid", `${formatNaira(p.priceNgn)} (demo)`],
  ];
  const cta = { href: `${siteUrl}/express/parcels/${p.code}`, label: "Track your parcel" };
  const footer = `Anyone with the parcel code can see its progress at ${siteUrl}/express/track, but only the collection code releases it. ${DEMO_NOTE}`;
  return {
    subject: `Parcel booked: ${p.origin} to ${p.destination} (${p.code})`,
    html: layout(title, intro, rows, [], cta, footer),
    text: textBody(title, intro, rows, [], cta, footer),
  };
}

/** Jeje Express: arrived at the destination terminal. */
export function parcelArrivedEmail(p: ParcelEmailInput, siteUrl: string): RenderedEmail {
  const title = "Your parcel has arrived";
  const intro = `Hi ${p.senderName.split(" ")[0]}, ${p.code} is at ${p.destinationTerminal}. ${p.receiverName} can collect it with the collection code ${p.collectionCode} and a photo ID. We keep parcels for 7 days.`;
  const cta = { href: `${siteUrl}/express/parcels/${p.code}`, label: "See parcel details" };
  return {
    subject: `Arrived: your parcel ${p.code} is ready to collect in ${p.destination}`,
    html: layout(title, intro, [], [], cta, DEMO_NOTE),
    text: textBody(title, intro, [], [], cta, DEMO_NOTE),
  };
}

export type CharterEmailInput = {
  code: string;
  contactName: string;
  vehicleTypeName: string;
  origin: string;
  destination: string;
  pickupAt: string;
  returnAt: string | null;
  pickupPoint: string;
  passengerCount: number;
  priceNgn: number;
};

/** Jeje Charter: booked and paid. The vehicle and driver come in a second email. */
export function charterConfirmationEmail(c: CharterEmailInput, siteUrl: string): RenderedEmail {
  const title = "Your charter is booked";
  const intro = `Hi ${c.contactName.split(" ")[0]}, your ${c.vehicleTypeName} from ${c.origin} to ${c.destination} is booked. We'll email you the vehicle and driver once they're assigned, at least a day before pickup.`;
  const rows: [string, string][] = [
    ["Charter", c.code],
    ["Vehicle", c.vehicleTypeName],
    ["Pickup", `${formatTime(c.pickupAt)}, ${formatLongDate(c.pickupAt)}`],
    ["From", c.pickupPoint],
    ["Route", `${c.origin} to ${c.destination}${c.returnAt ? " and back" : ""}`],
  ];
  if (c.returnAt) rows.push(["Return pickup", `${formatTime(c.returnAt)}, ${formatLongDate(c.returnAt)}`]);
  rows.push(["Passengers", String(c.passengerCount)], ["Paid", `${formatNaira(c.priceNgn)} (demo)`]);
  const cta = { href: `${siteUrl}/charter/${c.code}`, label: "See your charter" };
  return {
    subject: `Charter booked: ${c.origin} to ${c.destination} (${c.code})`,
    html: layout(title, intro, rows, [], cta, DEMO_NOTE),
    text: textBody(title, intro, rows, [], cta, DEMO_NOTE),
  };
}

/** Jeje Charter: a vehicle and driver are assigned. */
export function charterAssignedEmail(c: CharterEmailInput, crew: { vehicleName: string; plateNumber: string; driverFirstName: string }, siteUrl: string): RenderedEmail {
  const title = "Your driver is confirmed";
  const intro = `Hi ${c.contactName.split(" ")[0]}, ${crew.driverFirstName} will pick you up at ${c.pickupPoint} at ${formatTime(c.pickupAt)} on ${formatLongDate(c.pickupAt)}, in ${crew.vehicleName} (${crew.plateNumber}). Check the plate before you board.`;
  const cta = { href: `${siteUrl}/charter/${c.code}`, label: "See your charter" };
  return {
    subject: `Confirmed: ${crew.driverFirstName} is driving your charter ${c.code}`,
    html: layout(title, intro, [], [], cta, DEMO_NOTE),
    text: textBody(title, intro, [], [], cta, DEMO_NOTE),
  };
}
