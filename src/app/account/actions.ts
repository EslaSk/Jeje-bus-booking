"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getPassengerSession, requirePassenger, siteOrigin } from "@/lib/auth/passenger";
import { ACCOUNT, AUTH_CALLBACK, PROFILE, safeNext, SIGN_IN, withNext } from "@/lib/auth/paths";
import { getAccessibleBooking } from "@/lib/bookings";
import { sendWaitlistNotices } from "@/lib/email/trip-emails";
import { normalizeReferenceCode } from "@/lib/codes";
import { validateName, validateProfile, type ProfileErrors } from "@/lib/identity";
import { isValidEmail, normalizeNigerianPhone } from "@/lib/passenger";
import { normalizeReferralCode, referralErrorMessage } from "@/lib/referral";
import { quoteRefund } from "@/lib/refunds";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { isUuid } from "@/lib/trips";
import { TERMS_VERSION } from "@/lib/legal";

/**
 * Passenger account actions. Each one works with the passenger's own session,
 * so row-level security limits it to their own rows. Two steps need the
 * service role and run only here on the server: cancelling a paid booking
 * (the refund amount must not come from the browser) and deleting the account.
 */

export type AuthFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
  /** Shown instead of the form after a successful step (e.g. "check your email"). */
  done?: string;
};

const MIN_PASSWORD = 8;

const text = (formData: FormData, name: string) => String(formData.get(name) ?? "");

// --- Sign in, register, sign out -------------------------------------------------

export async function signInPassenger(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = text(formData, "email").trim().toLowerCase();
  const password = text(formData, "password");
  const next = safeNext(formData.get("next"));
  const values = { email };

  const fieldErrors: Record<string, string> = {};
  if (!isValidEmail(email)) fieldErrors.email = "Enter the email you registered with.";
  if (!password) fieldErrors.password = "Enter your password.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (/not confirmed/i.test(error.message)) {
      return { error: "Please confirm your email first. We sent you a link when you registered.", values };
    }
    // Same message for an unknown email and a wrong password.
    return { error: "Email or password is incorrect.", values };
  }

  const session = await getPassengerSession();
  if (session.status === "no-profile") redirect(withNext(PROFILE, next));
  redirect(next);
}

export async function registerPassenger(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const fullName = text(formData, "fullName");
  const email = text(formData, "email").trim().toLowerCase();
  const password = text(formData, "password");
  const agreed = formData.get("agree") === "on";
  const next = safeNext(formData.get("next"));
  const referralCode = normalizeReferralCode(formData.get("ref"));
  const values = { fullName, email };

  const fieldErrors: Record<string, string> = {};
  const name = validateName(fullName);
  if (!name.ok) fieldErrors.fullName = name.error;
  if (!isValidEmail(email)) fieldErrors.email = "Enter a valid email address, for example ada@example.com.";
  if (password.length < MIN_PASSWORD) fieldErrors.password = `Use at least ${MIN_PASSWORD} characters.`;
  else if (password.length > 72) fieldErrors.password = "Use 72 characters or fewer.";
  if (!agreed) fieldErrors.agree = "Please read and agree to the Terms and Privacy Policy to create an account.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  const supabase = await createClient();
  const origin = await siteOrigin();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // The friend's referral code rides along until the profile is saved.
      data: { full_name: name.ok ? name.value : "", terms_version: TERMS_VERSION, ...(referralCode ? { referral_code: referralCode } : {}) },
      // After the email link: finish the profile, then carry on where they were.
      emailRedirectTo: `${origin}${withNext(AUTH_CALLBACK, withNext(PROFILE, next))}`,
    },
  });
  if (error) {
    if (/already registered|already exists/i.test(error.message)) {
      return { error: "An account with this email already exists. Sign in instead.", values };
    }
    if (/rate limit/i.test(error.message)) {
      return { error: "Too many sign-ups just now. Please wait a few minutes and try again.", values };
    }
    if (/password/i.test(error.message)) return { fieldErrors: { password: error.message }, values };
    console.error("signUp failed:", error.message);
    return { error: "We couldn't create your account just now. Please try again.", values };
  }

  // Registration done: show it, then ask them to sign in. With email confirmation on, they confirm first.
  if (data.session) {
    await supabase.auth.signOut();
    redirect(withNext(SIGN_IN, next, { notice: "registered" }));
  }
  redirect(withNext(SIGN_IN, next, { notice: "registered-confirm" }));
}

export async function signOutPassenger(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/?signed-out=1");
}

// --- Passwords -------------------------------------------------------------------

export async function requestPasswordReset(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = text(formData, "email").trim().toLowerCase();
  if (!isValidEmail(email)) return { fieldErrors: { email: "Enter the email you registered with." }, values: { email } };

  const supabase = await createClient();
  const origin = await siteOrigin();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}${withNext(AUTH_CALLBACK, "/account/password")}`,
  });
  if (error && /rate limit/i.test(error.message)) {
    return { error: "Too many reset emails just now. Please wait a few minutes and try again.", values: { email } };
  }
  if (error) console.error("resetPasswordForEmail failed:", error.message);
  // The same answer whether or not the email has an account.
  return { done: `If ${email} has a Jeje account, we've sent it a link to choose a new password.` };
}

export async function updatePassword(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const password = text(formData, "password");
  const confirm = text(formData, "confirm");
  const fieldErrors: Record<string, string> = {};
  if (password.length < MIN_PASSWORD) fieldErrors.password = `Use at least ${MIN_PASSWORD} characters.`;
  else if (password.length > 72) fieldErrors.password = "Use 72 characters or fewer.";
  if (confirm !== password) fieldErrors.confirm = "The two passwords don't match.";
  if (Object.keys(fieldErrors).length) return { fieldErrors };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(withNext(SIGN_IN, "/account/password"));

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (/different from the old/i.test(error.message)) return { fieldErrors: { password: "Choose a password you haven't used here before." } };
    console.error("updateUser(password) failed:", error.message);
    return { error: "We couldn't change your password just now. Please try again." };
  }
  redirect(`${ACCOUNT}?notice=password`);
}

// --- Profile -----------------------------------------------------------------------

export async function saveProfile(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const next = safeNext(formData.get("next"));
  const session = await getPassengerSession();
  if (session.status === "signed-out") redirect(withNext(SIGN_IN, withNext(PROFILE, next)));

  const input = {
    fullName: text(formData, "fullName"),
    phone: text(formData, "phone"),
    nationality: text(formData, "nationality"),
    nin: text(formData, "nin"),
    passportNumber: text(formData, "passportNumber"),
    passportCountry: text(formData, "passportCountry"),
  };
  const rawReferral = text(formData, "referralCode").trim();
  // Never echo the identity number back into the page.
  const values = { fullName: input.fullName, phone: input.phone, nationality: input.nationality, passportCountry: input.passportCountry, referralCode: rawReferral };
  const firstTime = session.status === "no-profile";
  // Everyone agrees to the terms before their profile exists: at registration, or here after Google sign-in.
  const agreedTerms = firstTime && (session.termsVersion === TERMS_VERSION || formData.get("agreeTerms") === "on");
  const checked = validateProfile(input, { identity: firstTime });
  const referralCode = firstTime && rawReferral ? normalizeReferralCode(rawReferral) : null;
  const referralError = firstTime && rawReferral && !referralCode ? referralErrorMessage("UNKNOWN_CODE") : undefined;
  const termsError = firstTime && !agreedTerms ? "Please agree to the Terms and Privacy Policy to continue." : undefined;
  if (!checked.ok || referralError || termsError) {
    return {
      fieldErrors: {
        ...(checked.ok ? {} : (checked.errors as Record<string, string>)),
        ...(referralError ? { referralCode: referralError } : {}),
        ...(termsError ? { agreeTerms: termsError } : {}),
      },
      values,
    };
  }
  const p = checked.value;

  // Check the friend's code before saving, so a typo can be fixed on the spot.
  if (referralCode) {
    const problem = await checkReferralCode(referralCode, firstTime ? session.userId : "");
    if (problem) return { fieldErrors: { referralCode: referralErrorMessage(problem) }, values };
  }

  const supabase = await createClient();
  if (firstTime) {
    const { error } = await supabase.from("passengers").insert({
      user_id: session.userId,
      full_name: p.fullName,
      phone: p.phone,
      nationality: p.nationality,
      id_type: p.idType,
      id_number: p.idNumber,
      passport_country: p.passportCountry,
      terms_version: TERMS_VERSION,
      terms_accepted_at: new Date().toISOString(),
    });
    if (error) {
      if (error.code === "23505") {
        const field: keyof ProfileErrors = p.idType === "nin" ? "nin" : "passportNumber";
        return {
          fieldErrors: { [field]: `This ${p.idType === "nin" ? "NIN" : "passport number"} is already linked to another Jeje account. Contact support if this is you.` },
          values,
        };
      }
      console.error("passenger insert failed:", error.code, error.message);
      return { error: "We couldn't save your details just now. Please try again.", values };
    }
    if (referralCode) await claimReferral(session.userId, referralCode);
  } else {
    const { error } = await supabase
      .from("passengers")
      .update({ full_name: p.fullName, phone: p.phone })
      .eq("user_id", session.profile.userId);
    if (error) {
      console.error("passenger update failed:", error.code, error.message);
      return { error: "We couldn't save your details just now. Please try again.", values };
    }
  }
  redirect(firstTime ? next : `${ACCOUNT}?notice=profile`);
}

/** null when the code belongs to another passenger, else the refusal code. */
async function checkReferralCode(code: string, userId: string): Promise<string | null> {
  try {
    const { data, error } = await createServiceClient()
      .from("passengers")
      .select("user_id")
      .eq("referral_code", code)
      .maybeSingle<{ user_id: string }>();
    if (error) throw new Error(error.message);
    if (!data) return "UNKNOWN_CODE";
    return data.user_id === userId ? "OWN_CODE" : null;
  } catch (e) {
    // Referrals are a bonus: never block sign-up on them.
    console.error("referral check failed:", (e as Error).message);
    return null;
  }
}

async function claimReferral(userId: string, code: string): Promise<void> {
  try {
    const { data, error } = await createServiceClient().rpc("claim_referral", { p_user_id: userId, p_code: code });
    if (error) throw new Error(error.message);
    if (data !== "ok") console.warn("claim_referral:", data);
  } catch (e) {
    console.error("claim_referral failed:", (e as Error).message);
  }
}

// --- Saved travellers --------------------------------------------------------------

export async function addSavedPassenger(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const profile = await requirePassenger(ACCOUNT);
  const fullName = text(formData, "fullName");
  const rawPhone = text(formData, "phone");
  const rawEmail = text(formData, "email").trim().toLowerCase();
  const values = { fullName, phone: rawPhone, email: rawEmail };

  const fieldErrors: Record<string, string> = {};
  const name = validateName(fullName);
  if (!name.ok) fieldErrors.fullName = name.error;
  const phone = normalizeNigerianPhone(rawPhone);
  if (!phone) fieldErrors.phone = "Enter a Nigerian mobile number, for example 0803 123 4567.";
  if (rawEmail && !isValidEmail(rawEmail)) fieldErrors.email = "Enter a valid email address, or leave it empty.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  const supabase = await createClient();
  const { error } = await supabase.from("saved_passengers").insert({
    owner_id: profile.userId,
    full_name: name.ok ? name.value : "",
    phone,
    email: rawEmail || null,
  });
  if (error) {
    if (error.code === "23505") return { error: "That traveller is already saved.", values };
    if (/SAVED_LIMIT/.test(error.message)) return { error: "You can save up to 10 travellers. Remove one first.", values };
    console.error("saved passenger insert failed:", error.code, error.message);
    return { error: "We couldn't save that traveller just now. Please try again.", values };
  }
  refresh();
  return { done: `${name.ok ? name.value : "Traveller"} saved.` };
}

export async function removeSavedPassenger(formData: FormData): Promise<void> {
  await requirePassenger(ACCOUNT);
  const id = text(formData, "id");
  if (!isUuid(id)) return;
  const supabase = await createClient();
  const { error } = await supabase.from("saved_passengers").delete().eq("id", id);
  if (error) console.error("saved passenger delete failed:", error.message);
  refresh();
}

// --- Cancel a booking (mock refund) ----------------------------------------------

export async function cancelBooking(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const reference = normalizeReferenceCode(text(formData, "reference"));
  if (!reference) return { error: "That booking reference isn't valid." };
  const profile = await requirePassenger(`/bookings/${reference}/cancel`);

  const booking = await getAccessibleBooking(reference);
  if (!booking || booking.passengerId !== profile.userId) {
    return { error: "Only the account that made this booking can cancel it." };
  }
  if (booking.status === "cancelled") redirect(`/bookings/${reference}?cancelled=1`);
  if (booking.status !== "paid" || !booking.amountPaidNgn) return { error: "Only paid bookings can be cancelled." };

  // The refund is worked out here on the server, never taken from the form.
  const quote = quoteRefund({ paidNgn: booking.amountPaidNgn, departureAt: booking.trip.departureAt });
  if (!quote.cancellable) {
    return { error: "This bus has already left, so the booking can't be cancelled or refunded." };
  }

  let client;
  try {
    client = createServiceClient();
  } catch (e) {
    console.error((e as Error).message);
    return { error: "Cancellations aren't available just now. Please try again later." };
  }
  // Mock refund: no real money moves. One reference per booking makes a retry harmless.
  const refundReference = `MOCK-RFD-${booking.reference.slice(3)}`;
  const { data, error } = await client.rpc("cancel_booking", {
    p_booking_id: booking.bookingId,
    p_user_id: profile.userId,
    p_refund_ngn: quote.refundNgn,
    p_refund_reference: refundReference,
  });
  if (error) {
    console.error("cancel_booking failed:", error.message);
    return { error: "We couldn't cancel this booking just now. Please try again." };
  }
  const outcome = data as { ok: boolean; error?: string };
  if (!outcome.ok) {
    if (outcome.error === "DEPARTED") return { error: "This bus has already left, so the booking can't be cancelled or refunded." };
    return { error: "This booking can't be cancelled. It may already be cancelled." };
  }
  // The seats are free again: tell anyone waiting for this trip.
  const origin = await siteOrigin();
  after(() => sendWaitlistNotices(origin, booking.trip.id).catch((e) => console.error("waitlist notices failed:", (e as Error).message)));
  redirect(`/bookings/${reference}?cancelled=1`);
}

// --- Delete the account ------------------------------------------------------------

export async function deleteAccount(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  if (text(formData, "confirm").trim().toUpperCase() !== "DELETE") {
    return { fieldErrors: { confirm: "Type DELETE to confirm." } };
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(withNext(SIGN_IN, ACCOUNT));

  // Never delete an operator login from the passenger side.
  const { data: operator } = await supabase.from("operators").select("user_id").eq("user_id", user.id).maybeSingle();
  if (operator) return { error: "This login is also an operator account, so it can't be deleted here." };

  let admin;
  try {
    admin = createServiceClient();
  } catch (e) {
    console.error((e as Error).message);
    return { error: "Account deletion isn't available just now. Please try again later." };
  }
  // Removes the login, the profile (with the NIN or passport), and saved travellers.
  // Bookings stay for the operator's records but are no longer linked to anyone.
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("deleteUser failed:", error.message);
    return { error: "We couldn't delete your account just now. Please try again." };
  }
  await supabase.auth.signOut().catch(() => {});
  redirect("/?account-deleted=1");
}
