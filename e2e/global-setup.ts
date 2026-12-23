import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { E2E_PASSENGER } from "./passenger";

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
}
