import { PARCEL_COLUMNS, toParcel, type Parcel } from "../express/data";
import { createServiceClient } from "../supabase/service";
import { emailEnabled, sendEmail } from "./send";
import { parcelArrivedEmail, parcelConfirmationEmail, type ParcelEmailInput } from "./templates";

/**
 * Parcel emails to the sender, each sent once: the *_sent_at column is
 * claimed with a conditional update first, and released if the send fails.
 * The sender's email comes from their account (auth.users), so this is
 * server only (service role).
 */
type Kind = "confirmation" | "arrival";
const COLUMN: Record<Kind, "confirmation_sent_at" | "arrival_sent_at"> = { confirmation: "confirmation_sent_at", arrival: "arrival_sent_at" };

const input = (p: Parcel): ParcelEmailInput => ({
  code: p.code,
  senderName: p.senderName,
  receiverName: p.receiverName,
  contents: p.contents,
  collectionCode: p.collectionCode,
  origin: p.trip.origin,
  originTerminal: p.trip.originTerminal,
  destination: p.trip.destination,
  destinationTerminal: p.trip.destinationTerminal,
  departureAt: p.trip.departureAt,
  priceNgn: p.priceNgn,
});

export async function sendParcelEmail(parcelId: string, kind: Kind, siteUrl: string): Promise<"sent" | "skipped" | "already-sent" | "failed"> {
  if (!emailEnabled()) return "skipped";
  const admin = createServiceClient();
  const column = COLUMN[kind];
  const { data: claimed, error } = await admin
    .from("parcels")
    .update({ [column]: new Date().toISOString() })
    .eq("id", parcelId)
    .is(column, null)
    .select(`sender_id, ${PARCEL_COLUMNS}`)
    .maybeSingle();
  if (error) throw new Error(`parcel email claim failed: ${error.message}`);
  if (!claimed) return "already-sent";
  const row = claimed as unknown as Parameters<typeof toParcel>[0] & { sender_id: string };
  const { data: user } = await admin.auth.admin.getUserById(row.sender_id);
  const to = user?.user?.email;
  const parcel = toParcel(row);
  const email = kind === "confirmation" ? parcelConfirmationEmail(input(parcel), siteUrl) : parcelArrivedEmail(input(parcel), siteUrl);
  const result = to ? await sendEmail({ to, ...email }) : { status: "failed" as const, error: "no email" };
  if (result.status === "sent") return "sent";
  await admin.from("parcels").update({ [column]: null }).eq("id", parcelId);
  return "failed";
}
