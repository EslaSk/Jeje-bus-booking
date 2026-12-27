import { CHARTER_COLUMNS, toCharter, type Charter } from "../charter/data";
import { createServiceClient } from "../supabase/service";
import { emailEnabled, sendEmail } from "./send";
import { charterAssignedEmail, charterConfirmationEmail, type CharterEmailInput } from "./templates";

/**
 * Charter emails to the customer, each sent once: the *_sent_at column is
 * claimed first and released if the send fails. Server only (service role).
 */
type Kind = "confirmation" | "assigned";
const COLUMN: Record<Kind, "confirmation_sent_at" | "assigned_sent_at"> = { confirmation: "confirmation_sent_at", assigned: "assigned_sent_at" };

const input = (c: Charter): CharterEmailInput => ({
  code: c.code,
  contactName: c.contactName,
  vehicleTypeName: c.vehicleType.name,
  origin: c.origin,
  destination: c.destination,
  pickupAt: c.pickupAt,
  returnAt: c.returnAt,
  pickupPoint: c.pickupPoint,
  passengerCount: c.passengerCount,
  priceNgn: c.priceNgn,
});

export async function sendCharterEmail(charterId: string, kind: Kind, siteUrl: string): Promise<"sent" | "skipped" | "already-sent" | "failed"> {
  if (!emailEnabled()) return "skipped";
  const admin = createServiceClient();
  const column = COLUMN[kind];
  const { data: claimed, error } = await admin
    .from("charters")
    .update({ [column]: new Date().toISOString() })
    .eq("id", charterId)
    .is(column, null)
    .select(`customer_id, ${CHARTER_COLUMNS}`)
    .maybeSingle();
  if (error) throw new Error(`charter email claim failed: ${error.message}`);
  if (!claimed) return "already-sent";
  const row = claimed as unknown as Parameters<typeof toCharter>[0] & { customer_id: string };
  const charter = toCharter(row);
  const { data: user } = await admin.auth.admin.getUserById(row.customer_id);
  const to = user?.user?.email;

  let email;
  if (kind === "confirmation") email = charterConfirmationEmail(input(charter), siteUrl);
  else {
    const [{ data: vehicle }, { data: driver }] = await Promise.all([
      admin.from("vehicles").select("name, plate_number").eq("id", charter.vehicleId ?? "").maybeSingle(),
      admin.from("drivers").select("full_name").eq("id", charter.driverId ?? "").maybeSingle(),
    ]);
    if (!vehicle || !driver) {
      await admin.from("charters").update({ [column]: null }).eq("id", charterId);
      return "failed";
    }
    email = charterAssignedEmail(input(charter), { vehicleName: vehicle.name, plateNumber: vehicle.plate_number, driverFirstName: String(driver.full_name).split(" ")[0] }, siteUrl);
  }
  const result = to ? await sendEmail({ to, ...email }) : { status: "failed" as const, error: "no email" };
  if (result.status === "sent") return "sent";
  await admin.from("charters").update({ [column]: null }).eq("id", charterId);
  return "failed";
}
