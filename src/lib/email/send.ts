/**
 * Sends email through Resend's HTTP API (https://resend.com/docs/api-reference/emails/send-email).
 * Server only: the API key is read from RESEND_API_KEY and never reaches the
 * browser. Without a key (local dev, previews) nothing is sent and the
 * function reports "skipped", so the app works the same either way.
 */
export type EmailAttachment = { filename: string; content: Uint8Array };

export type Email = {
  to: string;
  subject: string;
  html: string;
  text: string;
  attachments?: EmailAttachment[];
};

export type SendResult = { status: "sent"; id: string } | { status: "skipped" } | { status: "failed"; error: string };

const RESEND_URL = "https://api.resend.com/emails";
/** Resend's shared test sender. Set EMAIL_FROM to an address on your verified domain for real use. */
const DEFAULT_FROM = "Jeje <onboarding@resend.dev>";

export function emailEnabled(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

export async function sendEmail(email: Email, fetcher: typeof fetch = fetch): Promise<SendResult> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.info(`email skipped (no RESEND_API_KEY): "${email.subject}"`);
    return { status: "skipped" };
  }
  try {
    const res = await fetcher(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || DEFAULT_FROM,
        to: [email.to],
        reply_to: process.env.EMAIL_REPLY_TO || undefined,
        subject: email.subject,
        html: email.html,
        text: email.text,
        attachments: email.attachments?.map((a) => ({ filename: a.filename, content: Buffer.from(a.content).toString("base64") })),
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok || !body.id) return { status: "failed", error: `${res.status} ${body.message ?? "no id"}` };
    return { status: "sent", id: body.id };
  } catch (e) {
    return { status: "failed", error: (e as Error).message };
  }
}
