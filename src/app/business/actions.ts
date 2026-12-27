"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requirePassenger } from "@/lib/auth/passenger";
import { businessErrorMessage, type CompanyFormErrors, INVITE_TOKEN, parseCompanyForm } from "@/lib/business/company";
import { isCharterCode, normalizeCharterCode, normalizeReferenceCode } from "@/lib/codes";
import { createClient } from "@/lib/supabase/server";

/** Jeje Business. Every rule (who may do what) is checked again in the database. */

export type CompanyFormState = { error?: string; fieldErrors?: CompanyFormErrors; values?: Record<string, string> };

export async function createCompany(_prev: CompanyFormState, formData: FormData): Promise<CompanyFormState> {
  await requirePassenger("/business");
  const values = { name: String(formData.get("name") ?? ""), rcNumber: String(formData.get("rcNumber") ?? ""), billingEmail: String(formData.get("billingEmail") ?? "") };
  const parsed = parseCompanyForm(values);
  if (!parsed.ok) return { fieldErrors: parsed.errors, values };
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_company", {
    p_name: parsed.value.name,
    p_rc_number: parsed.value.rcNumber,
    p_billing_email: parsed.value.billingEmail,
  });
  if (error) {
    console.error("create_company failed:", error.code, error.message);
    return { error: businessErrorMessage(error.message), values };
  }
  redirect("/business?notice=created");
}

export type SimpleState = { error?: string };

export async function createInvite(): Promise<SimpleState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_company_invite");
  if (error) return { error: businessErrorMessage(error.message) };
  refresh();
  return {};
}

export async function revokeInvite(token: string): Promise<void> {
  if (!INVITE_TOKEN.test(token)) return;
  const supabase = await createClient();
  await supabase.rpc("revoke_company_invite", { p_token: token });
  refresh();
}

export async function joinCompany(token: string): Promise<SimpleState> {
  if (!INVITE_TOKEN.test(token)) return { error: businessErrorMessage("INVITE_INVALID") };
  await requirePassenger(`/business/join/${token}`);
  const supabase = await createClient();
  const { error } = await supabase.rpc("join_company", { p_token: token });
  if (error) return { error: businessErrorMessage(error.message) };
  redirect("/business?notice=joined");
}

export async function setMemberRole(userId: string, role: "admin" | "member"): Promise<SimpleState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_company_member_role", { p_user_id: userId, p_role: role });
  if (error) return { error: businessErrorMessage(error.message) };
  refresh();
  return {};
}

export async function removeMember(userId: string): Promise<SimpleState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_company_member", { p_user_id: userId });
  if (error) return { error: businessErrorMessage(error.message) };
  refresh();
  return {};
}

export async function leaveCompany(userId: string): Promise<SimpleState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_company_member", { p_user_id: userId });
  if (error) return { error: businessErrorMessage(error.message) };
  redirect("/business?notice=left");
}

/** Tag a booking (JJ-) or charter (CH-) as a work trip, or take the tag off. */
export async function setWorkTrip(code: string, forWork: boolean): Promise<SimpleState> {
  const clean = isCharterCode(code.trim().toUpperCase()) ? normalizeCharterCode(code) : normalizeReferenceCode(code);
  if (!clean) return { error: businessErrorMessage("NOT_FOUND") };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_work_trip", { p_code: clean, p_for_work: forWork });
  if (error) return { error: businessErrorMessage(error.message) };
  refresh();
  return {};
}
