"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { siteOrigin } from "@/lib/auth/passenger";
import { MESSAGES } from "@/lib/auth/paths";
import { sendEmail } from "@/lib/email/send";
import { supportReplyEmail } from "@/lib/email/templates";
import { requireOperator } from "@/lib/operator/auth";
import { parseReply, supportErrorMessage, type SupportStatus } from "@/lib/support/messages";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { isUuid } from "@/lib/trips";

/** Operator side of customer care: replies (emailed to the passenger) and status changes. */

export type InboxFormState = { error?: string; fieldErrors?: { body?: string }; values?: Record<string, string>; sent?: number };

export async function replyAsOperator(threadId: string, prev: InboxFormState, formData: FormData): Promise<InboxFormState> {
  await requireOperator(`/operator/inbox/${threadId}`);
  const values = { body: String(formData.get("body") ?? "") };
  if (!isUuid(threadId)) return { error: supportErrorMessage("NOT_FOUND") };
  const parsed = parseReply(values);
  if (!parsed.ok) return { fieldErrors: { body: parsed.error }, values };

  const supabase = await createClient();
  const { error } = await supabase.rpc("post_support_message", { p_thread_id: threadId, p_body: parsed.body });
  if (error) return { error: supportErrorMessage(error.message), values };

  const origin = await siteOrigin();
  after(() => emailReply(threadId, parsed.body, origin));
  refresh();
  return { sent: (prev.sent ?? 0) + 1 };
}

export async function setInboxStatus(threadId: string, status: SupportStatus): Promise<void> {
  await requireOperator(`/operator/inbox/${threadId}`);
  if (!isUuid(threadId)) return;
  const supabase = await createClient();
  await supabase.rpc("set_support_status", { p_thread_id: threadId, p_status: status });
  refresh();
}

/** The passenger's email lives in auth.users, so this needs the service role (server only). */
async function emailReply(threadId: string, reply: string, origin: string): Promise<void> {
  try {
    const admin = createServiceClient();
    const { data: thread } = await admin
      .from("support_threads")
      .select("subject, passenger_id, passengers(full_name)")
      .eq("id", threadId)
      .maybeSingle<{ subject: string; passenger_id: string; passengers: { full_name: string } | null }>();
    if (!thread) return;
    const { data: user } = await admin.auth.admin.getUserById(thread.passenger_id);
    const to = user?.user?.email;
    if (!to) return;
    const email = supportReplyEmail({
      passengerName: thread.passengers?.full_name ?? "there",
      subject: thread.subject,
      reply,
      threadUrl: `${origin}${MESSAGES}/${threadId}`,
    });
    const result = await sendEmail({ to, ...email });
    if (result.status === "failed") console.error("support reply email failed", result.error);
  } catch (e) {
    console.error("support reply email failed", (e as Error).message);
  }
}
