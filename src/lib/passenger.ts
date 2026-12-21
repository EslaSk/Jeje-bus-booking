/**
 * Passenger details: one name, phone, and email per booking, printed on every ticket.
 * The database re-checks the same formats, so these rules only make errors friendlier.
 */

export type PassengerInput = { name: string; phone: string; email: string };
export type PassengerField = keyof PassengerInput;
export type PassengerErrors = Partial<Record<PassengerField, string>>;

export type PassengerResult =
  | { ok: true; value: PassengerInput }
  | { ok: false; errors: PassengerErrors };

/** Nigerian mobile numbers: 070x, 080x, 081x, 090x, 091x after the leading 0. */
const LOCAL_MOBILE = /^[789][01][0-9]{8}$/;

/**
 * Accepts 0803 123 4567, 803 123 4567, +234 803 123 4567, 234-803-123-4567
 * and returns +2348031234567, or null if it is not a Nigerian mobile number.
 */
export function normalizeNigerianPhone(input: string): string | null {
  let digits = input.replace(/[\s\-().]/g, "");
  if (digits.startsWith("+")) {
    if (!digits.startsWith("+234")) return null;
    digits = digits.slice(4);
  } else if (digits.startsWith("234") && digits.length === 13) {
    digits = digits.slice(3);
  } else if (digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  return LOCAL_MOBILE.test(digits) ? `+234${digits}` : null;
}

/** "+2348031234567" -> "+234 803 123 4567" */
export function formatNigerianPhone(e164: string): string {
  const m = /^\+234(\d{3})(\d{3})(\d{4})$/.exec(e164);
  return m ? `+234 ${m[1]} ${m[2]} ${m[3]}` : e164;
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

export function isValidEmail(input: string): boolean {
  return input.length <= 254 && EMAIL.test(input.trim());
}

export function validatePassenger(input: PassengerInput): PassengerResult {
  const errors: PassengerErrors = {};

  const name = input.name.trim().replace(/\s+/g, " ");
  if (name.length < 2) errors.name = "Enter the passenger's full name.";
  else if (name.length > 120) errors.name = "Name must be 120 characters or fewer.";

  const phone = normalizeNigerianPhone(input.phone);
  if (!input.phone.trim()) errors.phone = "Enter a phone number.";
  else if (!phone) errors.phone = "Enter a Nigerian mobile number, for example 0803 123 4567.";

  const email = input.email.trim().toLowerCase();
  if (!email) errors.email = "Enter an email address.";
  else if (!isValidEmail(email)) errors.email = "Enter a valid email address, for example ada@example.com.";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { name, phone: phone!, email } };
}
