"use server";

import { refresh } from "next/cache";
import { requireOwner } from "@/lib/operator/auth";
import { isValidEmail } from "@/lib/passenger";
import { validateName } from "@/lib/identity";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { isUuid } from "@/lib/trips";

/**
 * Owner-only team management. Role changes and removals use the owner's own
 * session, so row-level security and the "keep an owner" trigger decide.
 * Adding someone needs the service role (to create their login).
 */
export type TeamState = { error?: string; fieldErrors?: Record<string, string>; values?: Record<string, string>; done?: string; tempPassword?: string };

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
function tempPassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(14));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export async function addTeamMember(_prev: TeamState, formData: FormData): Promise<TeamState> {
  await requireOwner();
  const fullName = String(formData.get("fullName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = formData.get("role") === "owner" ? "owner" : "staff";
  const values = { fullName, email, role };
  const fieldErrors: Record<string, string> = {};
  const name = validateName(fullName);
  if (!name.ok) fieldErrors.fullName = name.error;
  if (!isValidEmail(email)) fieldErrors.email = "Enter their work email.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  let admin;
  try {
    admin = createServiceClient();
  } catch {
    return { error: "Adding team members needs the server key. Check SUPABASE_SERVICE_ROLE_KEY.", values };
  }

  // Use their existing login if they already have one (for example a passenger account).
  const { data: list, error: listError } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (listError) return { error: "We couldn't check existing accounts. Please try again.", values };
  let userId = list.users.find((u) => u.email?.toLowerCase() === email)?.id;
  let password: string | undefined;
  if (!userId) {
    password = tempPassword();
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name.ok ? name.value : fullName } });
    if (error || !data.user) return { error: "We couldn't create their login. Please try again.", values };
    userId = data.user.id;
  }

  const { error } = await admin.from("operators").insert({ user_id: userId, full_name: name.ok ? name.value : fullName, role });
  if (error) {
    if (error.code === "23505") return { error: "This person is already on the team.", values };
    console.error("add operator failed:", error.code, error.message);
    return { error: "We couldn't add them. Please try again.", values };
  }
  refresh();
  return password
    ? { done: `${fullName} can now sign in at /operator/login with ${email}.`, tempPassword: password }
    : { done: `${fullName} can now sign in at /operator/login with their existing password.` };
}

export async function setTeamRole(userId: string, role: "owner" | "staff"): Promise<TeamState> {
  await requireOwner();
  if (!isUuid(userId)) return { error: "Unknown team member." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("operators").update({ role }).eq("user_id", userId).select("user_id");
  if (error) return { error: /at least one owner/.test(error.message) ? "Jeje needs at least one owner. Make someone else an owner first." : "We couldn't change their role." };
  if (!data?.length) return { error: "Unknown team member." };
  refresh();
  return { done: "Role updated." };
}

export async function removeTeamMember(userId: string): Promise<TeamState> {
  const me = await requireOwner();
  if (!isUuid(userId)) return { error: "Unknown team member." };
  if (userId === me.userId) return { error: "You can't remove yourself." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("operators").delete().eq("user_id", userId).select("user_id");
  if (error) return { error: /at least one owner/.test(error.message) ? "Jeje needs at least one owner." : "We couldn't remove them." };
  if (!data?.length) return { error: "Unknown team member." };
  refresh();
  return { done: "Removed from the team. Their login still exists but can no longer open the console." };
}
