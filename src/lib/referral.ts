/** Referral codes: 6 characters from the same no-mix-ups alphabet as booking references. */
const REFERRAL_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;

export function normalizeReferralCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const code = raw.replace(/[\s-]+/g, "").toUpperCase();
  return REFERRAL_PATTERN.test(code) ? code : null;
}

const CLAIM_MESSAGES: Record<string, string> = {
  UNKNOWN_CODE: "We don't recognise that referral code. Check it with your friend, or leave it empty.",
  OWN_CODE: "That's your own code. Share it with friends instead.",
};

export function referralErrorMessage(code: string): string {
  return CLAIM_MESSAGES[code] ?? "That referral code can't be used.";
}
