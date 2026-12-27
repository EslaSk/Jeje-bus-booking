/**
 * Customer care rules that don't need the database: topics, form checks, and
 * the messages for errors the database raises. The database enforces the same
 * limits (support_threads / support_messages and their functions).
 */
import { normalizeReferenceCode } from "../codes";

export const SUPPORT_TOPICS = ["booking", "lost_item", "payment", "feedback", "other"] as const;
export type SupportTopic = (typeof SUPPORT_TOPICS)[number];

export const TOPIC_LABELS: Record<SupportTopic, string> = {
  booking: "A booking or trip",
  lost_item: "Lost property",
  payment: "Payment or refund",
  feedback: "Feedback or a complaint",
  other: "Something else",
};

export type SupportStatus = "open" | "answered" | "closed";
export const STATUS_LABELS: Record<SupportStatus, string> = {
  open: "Waiting for Jeje",
  answered: "Jeje replied",
  closed: "Closed",
};

export const MAX_BODY = 2000;
export const MAX_SUBJECT = 120;

export type NewThreadField = "topic" | "subject" | "body" | "bookingReference";
export type NewThread = { topic: SupportTopic; subject: string; body: string; bookingReference: string | null };

const isTopic = (v: string): v is SupportTopic => (SUPPORT_TOPICS as readonly string[]).includes(v);
const clean = (v: unknown) => String(v ?? "").replace(/\r\n/g, "\n").trim();

export function parseNewThread(input: Record<string, unknown>):
  | { ok: true; value: NewThread }
  | { ok: false; errors: Partial<Record<NewThreadField, string>> } {
  const errors: Partial<Record<NewThreadField, string>> = {};
  const topic = clean(input.topic);
  const subject = clean(input.subject).replace(/\s+/g, " ");
  const body = clean(input.body);
  const refRaw = clean(input.bookingReference);
  const bookingReference = refRaw ? normalizeReferenceCode(refRaw) : null;

  if (!isTopic(topic)) errors.topic = "Choose what this is about.";
  if (subject.length < 3 || subject.length > MAX_SUBJECT) errors.subject = `Give it a short title, 3 to ${MAX_SUBJECT} characters.`;
  if (body.length < 1) errors.body = "Write your message.";
  else if (body.length > MAX_BODY) errors.body = `Keep it under ${MAX_BODY.toLocaleString("en-NG")} characters.`;
  if (refRaw && !bookingReference) errors.bookingReference = "Booking references look like JJ-4KQ9TX.";
  if (topic === "lost_item" && body.length >= 1 && body.length < 15) {
    errors.body = "Describe the item and where you sat, so the crew can find it.";
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { topic: topic as SupportTopic, subject, body, bookingReference } };
}

export function parseReply(input: Record<string, unknown>): { ok: true; body: string } | { ok: false; error: string } {
  const body = clean(input.body);
  if (!body) return { ok: false, error: "Write a reply first." };
  if (body.length > MAX_BODY) return { ok: false, error: `Keep it under ${MAX_BODY.toLocaleString("en-NG")} characters.` };
  return { ok: true, body };
}

/** Database error text -> what to tell the person. */
export function supportErrorMessage(message: string | undefined): string {
  const m = message ?? "";
  if (m.includes("TOO_MANY_MESSAGES")) return "You've sent a lot of messages. Please wait a little, or call or WhatsApp us.";
  if (m.includes("BOOKING_NOT_FOUND")) return "We couldn't find that booking on your account. Check the reference.";
  if (m.includes("PROFILE_INCOMPLETE")) return "Finish your profile before sending messages.";
  if (m.includes("NOT_FOUND")) return "This conversation no longer exists.";
  return "We couldn't send your message. Please try again.";
}

/** A thread has unread replies when the team wrote after the passenger last looked. */
export function hasUnreadReply(t: { lastFromOperator: boolean; lastMessageAt: string; passengerSeenAt: string }): boolean {
  return t.lastFromOperator && Date.parse(t.lastMessageAt) > Date.parse(t.passengerSeenAt);
}
