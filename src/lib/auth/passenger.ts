import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Nationality } from "../identity";
import { createClient } from "../supabase/server";
import { PROFILE, SIGN_IN, withNext } from "./paths";

export type PassengerProfile = {
  userId: string;
  email: string;
  fullName: string;
  phone: string;
  nationality: Nationality;
  idType: "nin" | "passport";
  idNumber: string;
  passportCountry: string | null;
  memberSince: string;
  /** The code this passenger shares with friends. */
  referralCode: string;
};

export type PassengerSession =
  | { status: "signed-out" }
  | { status: "no-profile"; userId: string; email: string; suggestedName: string; suggestedReferral: string; termsVersion: string | null }
  | { status: "passenger"; profile: PassengerProfile };

type PassengerRow = {
  user_id: string;
  full_name: string;
  phone: string;
  nationality: Nationality;
  id_type: "nin" | "passport";
  id_number: string;
  passport_country: string | null;
  created_at: string;
  referral_code: string;
};

/**
 * Who is signed in, checked with Supabase Auth (getUser validates the token),
 * plus their passenger profile. Cached for one request. Row-level security
 * lets a user read only their own profile.
 */
export const getPassengerSession = cache(async (): Promise<PassengerSession> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "signed-out" };

  const { data, error } = await supabase
    .from("passengers")
    .select("user_id, full_name, phone, nationality, id_type, id_number, passport_country, created_at, referral_code")
    .eq("user_id", user.id)
    .maybeSingle<PassengerRow>();
  if (error) throw new Error(`Could not load your account: ${error.message}`);

  const email = user.email ?? "";
  if (!data) {
    const meta = user.user_metadata ?? {};
    const suggestedName = String(meta.full_name ?? meta.name ?? "").slice(0, 120);
    const suggestedReferral = typeof meta.referral_code === "string" ? meta.referral_code.slice(0, 6) : "";
    const termsVersion = typeof meta.terms_version === "string" ? meta.terms_version : null;
    return { status: "no-profile", userId: user.id, email, suggestedName, suggestedReferral, termsVersion };
  }
  return {
    status: "passenger",
    profile: {
      userId: data.user_id,
      email,
      fullName: data.full_name,
      phone: data.phone,
      nationality: data.nationality,
      idType: data.id_type,
      idNumber: data.id_number,
      passportCountry: data.passport_country,
      memberSince: data.created_at,
      referralCode: data.referral_code,
    },
  };
});

/**
 * For pages and actions that need a registered passenger. Signed-out visitors
 * go to sign in; signed-in users without a profile go to finish it. Both come
 * back to `next` afterwards.
 */
export async function requirePassenger(next: string): Promise<PassengerProfile> {
  const session = await getPassengerSession();
  if (session.status === "signed-out") redirect(withNext(SIGN_IN, next));
  if (session.status === "no-profile") redirect(withNext(PROFILE, next));
  return session.profile;
}

/** This site's origin, for links in auth emails and OAuth redirects. */
export async function siteOrigin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}
