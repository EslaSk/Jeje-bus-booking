import { createClient } from "@/lib/supabase/server";
import { type Company, parseCompany, parseReport, type ReportRow } from "./company";

/** The signed-in person's company, or null. */
export async function getMyCompany(): Promise<Company | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_company");
  if (error) {
    console.error("my_company failed:", error.message);
    return null;
  }
  return parseCompany(data);
}

/** Admins only: work trips between two instants. */
export async function getCompanyReport(from: string, to: string): Promise<ReportRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("company_report", { p_from: from, p_to: to });
  if (error) throw new Error(`Could not load the report: ${error.message}`);
  return parseReport(data);
}

export async function getCompanyInvite(token: string): Promise<{ company: string; expiresAt: string } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("company_invite", { p_token: token });
  if (error || !data) return null;
  const d = data as { company: string; expires_at: string };
  return { company: d.company, expiresAt: d.expires_at };
}

export async function getWorkTripStatus(code: string): Promise<{ company: string; forWork: boolean } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("work_trip_status", { p_code: code });
  if (error || !data) return null;
  const d = data as { company: string; for_work: boolean };
  return { company: d.company, forWork: d.for_work };
}
