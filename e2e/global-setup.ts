import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { E2E_PASSENGER, E2E_PROMO } from "./passenger";

/**
 * Booking needs a passenger account, so the tests use one ready-made,
 * confirmed account. It is created (or reset) with the service role from the
 * same environment the app uses. Its NIN is a made-up test number, never a
 * real one.
 */
export default async function globalSetup() {
  loadEnvConfig(process.cwd());
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("e2e setup needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (server env).");
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: list, error: listError } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (listError) throw listError;
  let user = list.users.find((u) => u.email === E2E_PASSENGER.email);
  if (user) {
    const { error } = await admin.auth.admin.updateUserById(user.id, { password: E2E_PASSENGER.password, email_confirm: true });
    if (error) throw error;
  } else {
    const { data, error } = await admin.auth.admin.createUser({
      email: E2E_PASSENGER.email,
      password: E2E_PASSENGER.password,
      email_confirm: true,
      user_metadata: { full_name: E2E_PASSENGER.name },
    });
    if (error) throw error;
    user = data.user;
  }

  const { error: profileError } = await admin.from("passengers").upsert(
    {
      user_id: user.id,
      full_name: E2E_PASSENGER.name,
      phone: E2E_PASSENGER.phone,
      nationality: "nigerian",
      id_type: "nin",
      id_number: E2E_PASSENGER.nin,
    },
    { onConflict: "user_id", ignoreDuplicates: true },
  );
  if (profileError) throw profileError;

  // Start every run as a new Starter member: earlier test bookings are kept for
  // the operator but unlinked, so they don't earn loyalty or use up promo codes.
  const { error: unlinkError } = await admin.from("bookings").update({ passenger_id: null }).eq("passenger_id", user.id);
  if (unlinkError) throw unlinkError;

  // Customer care allows 5 new conversations a day, so start each run with none.
  const { error: threadError } = await admin.from("support_threads").delete().eq("passenger_id", user.id);
  if (threadError) throw threadError;

  // Jeje Express allows 3 unpaid parcels per sender: start each run with none.
  const { error: parcelError } = await admin.from("parcels").delete().eq("sender_id", user.id);
  if (parcelError) throw parcelError;

  // Charters hold a vehicle for days and allow 2 unpaid per customer: start each run with none.
  const { error: charterError } = await admin.from("charters").delete().eq("customer_id", user.id);
  if (charterError) throw charterError;

  // Jeje Business: one company per person, so start each run outside any company.
  const { error: memberError } = await admin.from("company_members").delete().eq("user_id", user.id);
  if (memberError) throw memberError;
  const { error: companyError } = await admin.from("companies").delete().eq("created_by", user.id);
  if (companyError) throw companyError;

  // A test promo code that never runs out.
  const { error: promoError } = await admin.from("promo_codes").upsert(
    E2E_PROMO.codes.map((code) => ({
      code,
      description: "Automated test code",
      percent: E2E_PROMO.percent,
      starts_at: "2026-01-01T00:00:00Z",
      ends_at: "2099-01-01T00:00:00Z",
      max_uses: null,
      active: true,
    })),
    { onConflict: "code" },
  );
  if (promoError) throw promoError;
}
