"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requirePassenger } from "@/lib/auth/passenger";
import { MESSAGES } from "@/lib/auth/paths";
import { parseNewThread, parseReply, supportErrorMessage } from "@/lib/support/messages";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/trips";

/** Passenger side of customer care. Everything runs as the passenger; the database functions check ownership. */

export type SupportFormState = { error?: string; fieldErrors?: Partial<Record<string, string>>; values?: Record<string, string> };

const typed = (formData: FormData) =>
  Object.fromEntries([...formData.entries()].filter(([k]) => !k.startsWith("$")).map(([k, v]) => [k, String(v)]));

export async function startThread(_prev: SupportFormState, formData: FormData): Promise<SupportFormState> {
  await requirePassenger(`${MESSAGES}/new`);
  const values = typed(formData);
  const parsed = parseNewThread(values);
  if (!parsed.ok) return { fieldErrors: parsed.errors, values };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_support_thread", {
    p_topic: parsed.value.topic,
    p_subject: parsed.value.subject,
    p_body: parsed.value.body,
    p_booking_reference: parsed.value.bookingReference ?? undefined,
  });
  if (error || !data) {
    if (error?.message.includes("BOOKING_NOT_FOUND")) {
      return { fieldErrors: { bookingReference: supportErrorMessage(error.message) }, values };
    }
    return { error: supportErrorMessage(error?.message), values };
  }
  redirect(`${MESSAGES}/${data}?sent=1`);
}

export async function replyToThread(threadId: string, _prev: SupportFormState, formData: FormData): Promise<SupportFormState> {
  await requirePassenger(`${MESSAGES}/${threadId}`);
  const values = typed(formData);
  if (!isUuid(threadId)) return { error: supportErrorMessage("NOT_FOUND") };
  const parsed = parseReply(values);
  if (!parsed.ok) return { fieldErrors: { body: parsed.error }, values };

  const supabase = await createClient();
  const { error } = await supabase.rpc("post_support_message", { p_thread_id: threadId, p_body: parsed.body });
  if (error) return { error: supportErrorMessage(error.message), values };
  refresh();
  return {};
}

export async function closeThread(threadId: string): Promise<void> {
  await requirePassenger(`${MESSAGES}/${threadId}`);
  if (!isUuid(threadId)) return;
  const supabase = await createClient();
  await supabase.rpc("set_support_status", { p_thread_id: threadId, p_status: "closed" });
  refresh();
}
