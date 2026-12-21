import QRCode from "qrcode";
import { isTicketNumber } from "./codes";

/**
 * Renders a ticket's QR code as an SVG string on the server. The code holds
 * the ticket number only (e.g. "TKT-7F3K2Q"): no passenger data, so a photo of
 * the ticket leaks nothing beyond what is printed next to it.
 */
export async function ticketQrSvg(ticketNumber: string): Promise<string> {
  if (!isTicketNumber(ticketNumber)) throw new Error(`Not a ticket number: ${ticketNumber}`);
  return QRCode.toString(ticketNumber, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 0,
    color: { dark: "#04060c", light: "#ffffff" },
  });
}
