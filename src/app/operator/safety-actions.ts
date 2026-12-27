"use server";

import { refresh } from "next/cache";
import { requireOperator } from "@/lib/operator/auth";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/trips";

/** The crew phone's position reports and alert handling. */

export async function reportPosition(tripId: string, lat: number, lng: number, accuracyM: number | null): Promise<"saved" | "skipped" | "error"> {
  await requireOperator(`/operator/trips/${tripId}`);
  if (!isUuid(tripId) || !Number.isFinite(lat) || !Number.isFinite(lng)) return "error";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("report_trip_position", {
    p_trip_id: tripId,
    p_lat: lat,
    p_lng: lng,
    p_accuracy_m: accuracyM === null || !Number.isFinite(accuracyM) ? null : Math.min(100000, Math.max(0, Math.round(accuracyM))),
  });
  if (error) {
    console.error("report_trip_position failed:", error.code, error.message);
    return "error";
  }
  return data === "saved" ? "saved" : "skipped";
}

export async function acknowledgeAlert(alertId: string): Promise<void> {
  await requireOperator("/operator");
  if (!isUuid(alertId)) return;
  const supabase = await createClient();
  await supabase.rpc("acknowledge_trip_alert", { p_alert_id: alertId });
  refresh();
}
