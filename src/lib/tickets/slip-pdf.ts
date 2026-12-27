import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import type { Booking } from "../bookings";
import { isTicketNumber } from "../codes";
import { formatLongDate, formatTime } from "../time";
import { toPdfText } from "./pdf-text";

/**
 * Boarding-pass slips: one small page (6 x 3 in) per seat, each with its own
 * QR code. Like the on-screen ticket, the QR code holds only the ticket number.
 * The ID number, phone, and email are never printed.
 */
export type Slip = {
  reference: string;
  passengerName: string;
  origin: string;
  originTerminal: string;
  destination: string;
  destinationTerminal: string;
  departureAt: string;
  vehicleTypeName: string;
  plateNumber: string;
  seatNumber: string;
  ticketNumber: string;
  index: number;
  count: number;
};

/** Slips for a paid booking: all seats, or just `ticketNumber`. */
export function bookingSlips(booking: Booking, ticketNumber?: string): Slip[] {
  const all = booking.tickets.map((t, i) => ({
    reference: booking.reference,
    passengerName: booking.passengerName ?? "Passenger",
    origin: booking.trip.origin,
    originTerminal: booking.trip.originTerminal,
    destination: booking.trip.destination,
    destinationTerminal: booking.trip.destinationTerminal,
    departureAt: booking.trip.departureAt,
    vehicleTypeName: booking.trip.vehicleTypeName,
    plateNumber: booking.trip.plateNumber,
    seatNumber: t.seatNumber,
    ticketNumber: t.ticketNumber,
    index: i + 1,
    count: booking.tickets.length,
  }));
  return ticketNumber ? all.filter((s) => s.ticketNumber === ticketNumber) : all;
}

/** Where a paid booking's slips download from: all seats, or one. */
export function slipHref(reference: string, ticketNumber?: string): string {
  return `/bookings/${reference}/slips${ticketNumber ? `?ticket=${ticketNumber}` : ""}`;
}

export function slipFileName(reference: string, seat?: string): string {
  return seat ? `Jeje-${reference}-seat-${seat}.pdf` : `Jeje-${reference}-boarding-passes.pdf`;
}

const W = 432;
const H = 216;
const INK = rgb(0.016, 0.024, 0.047);
const MUTED = rgb(0.38, 0.42, 0.5);
const ACCENT = rgb(0.075, 0.722, 0.518);
const STUB = 150;

export async function renderSlipsPdf(slips: Slip[]): Promise<Uint8Array> {
  if (!slips.length) throw new Error("No slips to render");
  const pdf = await PDFDocument.create();
  pdf.setTitle(toPdfText(`Jeje boarding pass ${slips[0].reference}`));
  pdf.setAuthor("Jeje");
  pdf.setCreator("Jeje");
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const mono = await pdf.embedFont(StandardFonts.CourierBold);

  for (const slip of slips) {
    if (!isTicketNumber(slip.ticketNumber)) throw new Error(`Not a ticket number: ${slip.ticketNumber}`);
    const page = pdf.addPage([W, H]);
    drawSlip(page, slip, { regular, bold, mono });
  }
  return pdf.save();
}

type Fonts = { regular: PDFFont; bold: PDFFont; mono: PDFFont };

function text(page: PDFPage, value: string, x: number, y: number, font: PDFFont, size: number, color = INK, maxWidth?: number) {
  let t = toPdfText(value);
  // Too long for the slip: shorten and end with "...".
  if (maxWidth && font.widthOfTextAtSize(t, size) > maxWidth) {
    while (t.length > 1 && font.widthOfTextAtSize(`${t}...`, size) > maxWidth) t = t.slice(0, -1);
    t = `${t.trimEnd()}...`;
  }
  page.drawText(t, { x, y, size, font, color });
}

function drawSlip(page: PDFPage, s: Slip, f: Fonts) {
  const main = W - STUB;
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(1, 1, 1) });
  page.drawRectangle({ x: 0, y: 0, width: 6, height: H, color: ACCENT });

  // Header
  text(page, "JEJE", 20, H - 28, f.bold, 14, ACCENT);
  text(page, "BOARDING PASS", 62, H - 27, f.regular, 8, MUTED);
  text(page, `${s.index} of ${s.count}`, main - 50, H - 27, f.regular, 8, MUTED);

  // Route
  text(page, `${s.origin}  ->  ${s.destination}`, 20, H - 58, f.bold, 18, INK, main - 36);
  text(page, `${s.originTerminal}  to  ${s.destinationTerminal}`, 20, H - 74, f.regular, 8, MUTED, main - 36);

  // Details grid
  const rows: [string, string][] = [
    ["DEPARTS", `${formatTime(s.departureAt)}, ${formatLongDate(s.departureAt)}`],
    ["PASSENGER", s.passengerName],
    ["VEHICLE", `${s.vehicleTypeName} · ${s.plateNumber}`.replace("·", "-")],
    ["BOOKING", s.reference],
  ];
  rows.forEach(([label, value], i) => {
    const y = H - 102 - i * 24;
    text(page, label, 20, y + 9, f.regular, 6.5, MUTED);
    text(page, value, 20, y - 2, label === "BOOKING" ? f.mono : f.bold, 9.5, INK, main - 36);
  });
  text(page, "Arrive 30 minutes early. Show this slip or the QR code at boarding.", 20, 12, f.regular, 6.5, MUTED, main - 30);

  // Perforation
  for (let y = 6; y < H - 6; y += 8) page.drawLine({ start: { x: main, y }, end: { x: main, y: y + 4 }, thickness: 0.8, color: MUTED });

  // Stub: seat + QR
  const sx = main + 16;
  text(page, "SEAT", sx, H - 28, f.regular, 7, MUTED);
  text(page, s.seatNumber, sx, H - 56, f.bold, 26, INK);
  drawQr(page, s.ticketNumber, sx, 30, STUB - 32);
  text(page, s.ticketNumber, sx, 16, f.mono, 8.5, INK);
}

/** Draws the QR code as vector squares, so it prints sharp at any size. */
function drawQr(page: PDFPage, value: string, x: number, y: number, size: number) {
  const qr = QRCode.create(value, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const cell = size / n;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.modules.get(r, c)) {
        page.drawRectangle({ x: x + c * cell, y: y + (n - 1 - r) * cell, width: cell + 0.05, height: cell + 0.05, color: INK });
      }
    }
  }
}
