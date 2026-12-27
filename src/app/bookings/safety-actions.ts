"use server";

import { refresh } from "next/cache";
import { siteOrigin } from "@/lib/auth/passenger";
import { normalizeReferenceCode } from "@/lib/codes";
import { createClient } from "@/lib/supabase/server";

/** Share my trip and the help button. The database checks the booking is the signed-in passenger's. */

export type ShareState = { error?: string; url?: string };

export async function createShare(reference: string): Promise<ShareState> {
  const ref = normalizeReferenceCode(reference);
  if (!ref) return { error: "This booking can't be shared." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_trip_share", { p_reference: ref });
  if (error) {
    if (error.message.includes("TRIP_OVER")) return { error: "This trip is over, so it can't be shared." };
    if (error.message.includes("TOO_MANY_LINKS")) return { error: "You already have 5 links for this trip. Stop one first." };
    if (error.message.includes("NOT_FOUND")) return { error: "Sign in with the account that booked this trip to share it." };
    console.error("create_trip_share failed:", error.code, error.message);
    return { error: "We couldn't make a link. Please try again." };
  }
  refresh();
  return { url: `${await siteOrigin()}/share/${(data as { token: string }).token}` };
}

export async function revokeShare(token: string): Promise<void> {
  if (!/^[0-9a-f]{32}$/.test(token)) return;
  const supabase = await createClient();
  await supabase.rpc("revoke_trip_share", { p_token: token });
  refresh();
}

export type AlertState = { error?: string; sent?: boolean };

const coord = (v: FormDataEntryValue | null, min: number, max: number) => {
  const n = Number(v);
  return v !== null && v !== "" && Number.isFinite(n) && n >= min && n <= max ? n : null;
};

export async function raiseAlert(reference: string, _prev: AlertState, formData: FormData): Promise<AlertState> {
  const ref = normalizeReferenceCode(reference);
  if (!ref) return { error: "We couldn't find this booking." };
  const kind = formData.get("kind") === "concern" ? "concern" : "emergency";
  const message = String(formData.get("message") ?? "").trim().slice(0, 500);
  const lat = coord(formData.get("lat"), 4, 14);
  const lng = coord(formData.get("lng"), 2.5, 15);
  const supabase = await createClient();
  const { error } = await supabase.rpc("raise_trip_alert", {
    p_reference: ref,
    p_kind: kind,
    p_message: message || null,
    p_lat: lat !== null && lng !== null ? lat : null,
    p_lng: lat !== null && lng !== null ? lng : null,
  });
  if (error) {
    if (error.message.includes("NOT_ON_TRIP")) return { error: "Alerts open 2 hours before departure. For anything urgent, call 112." };
    if (error.message.includes("TOO_MANY_ALERTS")) return { error: "We've had several alerts from you. The team is on it. If you're in danger, call 112." };
    if (error.message.includes("NOT_FOUND")) return { error: "Sign in with the account that booked this trip. If you're in danger, call 112." };
    console.error("raise_trip_alert failed:", error.code, error.message);
    return { error: "We couldn't send the alert. Call 112 if you're in danger, or call Jeje." };
  }
  return { sent: true };
}
