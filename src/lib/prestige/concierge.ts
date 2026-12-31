import { createClient } from "../supabase/server";

/** Jeje Concierge reads (RLS: members see their own; operators see all). */

export type ConciergeMembership = {
  id: string;
  code: string;
  status: "pending" | "active" | "expired";
  priceNgn: number;
  expiresAt: string | null;
  startsAt: string | null;
  endsAt: string | null;
};

type Row = { id: string; code: string; status: ConciergeMembership["status"]; price_ngn: number; expires_at: string | null; starts_at: string | null; ends_at: string | null };
const COLUMNS = "id, code, status, price_ngn, expires_at, starts_at, ends_at";

/** Call after `await io()`: a pending membership past its 30 minutes reads as expired. */
const toMembership = (r: Row): ConciergeMembership => ({
  id: r.id,
  code: r.code,
  status: r.status === "pending" && r.expires_at && Date.parse(r.expires_at) <= Date.now() ? "expired" : r.status,
  priceNgn: r.price_ngn,
  expiresAt: r.expires_at,
  startsAt: r.starts_at,
  endsAt: r.ends_at,
});

/** The signed-in member's running membership (the one that ends last), or null. */
export async function getActiveConcierge(userId: string): Promise<ConciergeMembership | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("concierge_memberships")
    .select(COLUMNS)
    .eq("user_id", userId)
    .eq("status", "active")
    .gt("ends_at", new Date().toISOString())
    .lte("starts_at", new Date().toISOString())
    .order("ends_at", { ascending: false })
    .limit(1)
    .maybeSingle<Row>();
  if (error) throw new Error(`Could not load your membership: ${error.message}`);
  return data ? toMembership(data) : null;
}

export async function getConciergeByCode(code: string): Promise<ConciergeMembership | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("concierge_memberships").select(COLUMNS).eq("code", code).maybeSingle<Row>();
  if (error) throw new Error(`Could not load this membership: ${error.message}`);
  return data ? toMembership(data) : null;
}

export const CONCIERGE_BENEFITS = [
  "10% off every Prestige V-Class hire",
  "A named concierge on WhatsApp who books, changes and tracks your trips",
  "First pick of the V-Class fleet at busy times (Christmas, Easter, Sallah)",
  "Prestige lounge access in every city, with a guest",
];
