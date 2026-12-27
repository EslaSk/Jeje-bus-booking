import { createClient } from "../supabase/server";
import type { SupportStatus, SupportTopic } from "./messages";

/** Customer care reads, through the signed-in user's session (RLS limits passengers to their own). */

export type SupportThread = {
  id: string;
  topic: SupportTopic;
  subject: string;
  status: SupportStatus;
  createdAt: string;
  lastMessageAt: string;
  passengerSeenAt: string;
  bookingReference: string | null;
  lastFromOperator: boolean;
};

export type SupportMessage = { id: string; fromOperator: boolean; body: string; createdAt: string };

type ThreadRow = {
  id: string;
  topic: SupportTopic;
  subject: string;
  status: SupportStatus;
  created_at: string;
  last_message_at: string;
  passenger_seen_at: string;
  bookings: { reference_code: string } | null;
  support_messages: { from_operator: boolean; created_at: string }[];
};

const THREAD_COLUMNS =
  "id, topic, subject, status, created_at, last_message_at, passenger_seen_at, bookings(reference_code), support_messages(from_operator, created_at)";

const toThread = (r: ThreadRow): SupportThread => {
  const last = [...r.support_messages].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];
  return {
    id: r.id,
    topic: r.topic,
    subject: r.subject,
    status: r.status,
    createdAt: r.created_at,
    lastMessageAt: r.last_message_at,
    passengerSeenAt: r.passenger_seen_at,
    bookingReference: r.bookings?.reference_code ?? null,
    lastFromOperator: last?.from_operator ?? false,
  };
};

export async function listMyThreads(): Promise<SupportThread[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("support_threads")
    .select(THREAD_COLUMNS)
    .order("last_message_at", { ascending: false })
    .limit(50)
    .returns<ThreadRow[]>();
  if (error) throw new Error(`Could not load messages: ${error.message}`);
  return (data ?? []).map(toThread);
}

export async function getThread(id: string): Promise<{ thread: SupportThread; messages: SupportMessage[] } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("support_threads").select(THREAD_COLUMNS).eq("id", id).maybeSingle<ThreadRow>();
  if (error) throw new Error(`Could not load this conversation: ${error.message}`);
  if (!data) return null;
  const { data: messages, error: mErr } = await supabase
    .from("support_messages")
    .select("id, from_operator, body, created_at")
    .eq("thread_id", id)
    .order("created_at")
    .returns<{ id: string; from_operator: boolean; body: string; created_at: string }[]>();
  if (mErr) throw new Error(`Could not load this conversation: ${mErr.message}`);
  return {
    thread: toThread(data),
    messages: (messages ?? []).map((m) => ({ id: m.id, fromOperator: m.from_operator, body: m.body, createdAt: m.created_at })),
  };
}

export type InboxThread = {
  id: string;
  topic: SupportTopic;
  subject: string;
  status: SupportStatus;
  createdAt: string;
  lastMessageAt: string;
  passengerName: string;
  passengerPhone: string;
  bookingReference: string | null;
  messageCount: number;
  lastFromOperator: boolean;
};

type InboxRow = {
  id: string;
  topic: SupportTopic;
  subject: string;
  status: SupportStatus;
  created_at: string;
  last_message_at: string;
  passenger_name: string;
  passenger_phone: string;
  booking_reference: string | null;
  message_count: number;
  last_from_operator: boolean | null;
};

export async function listInbox(status: SupportStatus | null): Promise<InboxThread[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("operator_support_threads", { p_status: status ?? undefined });
  if (error) throw new Error(`Could not load the inbox: ${error.message}`);
  return ((data ?? []) as InboxRow[]).map((r) => ({
    id: r.id,
    topic: r.topic,
    subject: r.subject,
    status: r.status,
    createdAt: r.created_at,
    lastMessageAt: r.last_message_at,
    passengerName: r.passenger_name,
    passengerPhone: r.passenger_phone,
    bookingReference: r.booking_reference,
    messageCount: r.message_count,
    lastFromOperator: r.last_from_operator ?? false,
  }));
}

/** The passenger has read the thread: clears the unread badge. */
export async function markThreadSeen(threadId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.rpc("mark_support_seen", { p_thread_id: threadId });
}
