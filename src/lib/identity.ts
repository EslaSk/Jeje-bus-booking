import { normalizeNigerianPhone } from "./passenger";

/**
 * Passenger profile rules: name, phone, and an identity number.
 *
 * Nigerians give their NIN (National Identification Number, 11 digits).
 * Everyone else gives a passport number and the issuing country. Only the
 * format is checked here and in the database; there is no paid verification
 * yet. The number is personal data, so it is shown masked (last 4 only) and
 * never printed on tickets or emails.
 */

export type Nationality = "nigerian" | "foreign";

export type ProfileInput = {
  fullName: string;
  phone: string;
  nationality: string;
  nin?: string;
  passportNumber?: string;
  passportCountry?: string;
};

export type ProfileField = "fullName" | "phone" | "nationality" | "nin" | "passportNumber" | "passportCountry";
export type ProfileErrors = Partial<Record<ProfileField, string>>;

export type Profile = {
  fullName: string;
  phone: string;
  nationality: Nationality;
  idType: "nin" | "passport";
  idNumber: string;
  passportCountry: string | null;
};

const NIN = /^[0-9]{11}$/;
const PASSPORT = /^[A-Z0-9]{6,12}$/;

/** "1234 5678 901" or "12345678901" -> "12345678901" */
export function normalizeNin(input: string): string {
  return input.replace(/[\s-]/g, "");
}

/** "a12 345 678" -> "A12345678" */
export function normalizePassport(input: string): string {
  return input.replace(/[\s-]/g, "").toUpperCase();
}

export function validateName(input: string): { ok: true; value: string } | { ok: false; error: string } {
  const name = input.trim().replace(/\s+/g, " ");
  if (name.length < 2) return { ok: false, error: "Enter your full name." };
  if (name.length > 120) return { ok: false, error: "Name must be 120 characters or fewer." };
  return { ok: true, value: name };
}

/** Checks a full profile (first time) or, with `identity: false`, just name and phone (later edits). */
export function validateProfile(
  input: ProfileInput,
  options: { identity?: boolean } = {},
): { ok: true; value: Profile } | { ok: false; errors: ProfileErrors } {
  const identity = options.identity ?? true;
  const errors: ProfileErrors = {};

  const name = validateName(input.fullName);
  if (!name.ok) errors.fullName = name.error;

  const phone = normalizeNigerianPhone(input.phone);
  if (!input.phone.trim()) errors.phone = "Enter your phone number.";
  else if (!phone) errors.phone = "Enter a Nigerian mobile number, for example 0803 123 4567.";

  let nationality: Nationality = "nigerian";
  let idNumber = "";
  let passportCountry: string | null = null;

  if (identity) {
    if (input.nationality !== "nigerian" && input.nationality !== "foreign") {
      errors.nationality = "Tell us whether you are Nigerian.";
    } else {
      nationality = input.nationality;
    }

    if (nationality === "nigerian" && !errors.nationality) {
      idNumber = normalizeNin(input.nin ?? "");
      if (!idNumber) errors.nin = "Enter your NIN.";
      else if (!NIN.test(idNumber)) errors.nin = "Your NIN is 11 digits.";
    }
    if (nationality === "foreign") {
      idNumber = normalizePassport(input.passportNumber ?? "");
      if (!idNumber) errors.passportNumber = "Enter your passport number.";
      else if (!PASSPORT.test(idNumber)) errors.passportNumber = "Enter the passport number as printed: 6 to 12 letters and numbers.";
      const country = (input.passportCountry ?? "").trim().replace(/\s+/g, " ");
      if (country.length < 2 || country.length > 56) errors.passportCountry = "Enter the country that issued your passport.";
      else passportCountry = country;
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      fullName: name.ok ? name.value : "",
      phone: phone!,
      nationality,
      idType: nationality === "nigerian" ? "nin" : "passport",
      idNumber,
      passportCountry,
    },
  };
}

/** Only the last four characters are ever shown: "*******8901". */
export function maskId(idNumber: string): string {
  if (idNumber.length <= 4) return "*".repeat(idNumber.length);
  return "*".repeat(idNumber.length - 4) + idNumber.slice(-4);
}
