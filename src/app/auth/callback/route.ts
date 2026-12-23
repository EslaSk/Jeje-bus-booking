import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { ACCOUNT, PROFILE, safeNext, SIGN_IN, withNext } from "@/lib/auth/paths";
import { createClient } from "@/lib/supabase/server";

/**
 * Where Supabase sends people back to after an email link (confirm sign-up,
 * reset password) or Google/Apple sign-in. Swaps the one-time code for a
 * session cookie, then continues to `next`. Someone without a passenger
 * profile yet (a new Google user, say) finishes it first.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeNext(url.searchParams.get("next"), ACCOUNT);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url));

  const supabase = await createClient();
  let failed = true;
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) console.error("exchangeCodeForSession failed:", error.message);
    failed = Boolean(error);
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (error) console.error("verifyOtp failed:", error.message);
    failed = Boolean(error);
  }
  if (failed) return to(withNext(SIGN_IN, next, { notice: "link-expired" }));

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return to(withNext(SIGN_IN, next, { notice: "link-expired" }));

  // The profile page itself (or a password reset) needs no profile check.
  if (next.startsWith(PROFILE) || next.startsWith("/account/password")) return to(next);
  const { data } = await supabase.from("passengers").select("user_id").eq("user_id", user.id).maybeSingle();
  return to(data ? next : withNext(PROFILE, next));
}
