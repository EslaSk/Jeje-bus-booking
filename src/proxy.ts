import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_CALLBACK, SIGN_IN, withNext } from "@/lib/auth/paths";
import { loginHref, OPERATOR_LOGIN } from "@/lib/operator/paths";

/**
 * Runs before operator console and passenger account requests:
 *  1. Refreshes the Supabase session so the auth cookies stay valid. Server
 *     Components can't write cookies, so this is the one place a renewed
 *     token gets saved.
 *  2. Sends signed-out visitors to the right sign-in page.
 *
 * It also rescues auth links that land on the home page (Supabase falls back
 * to the Site URL when a redirect address isn't allow-listed) by passing the
 * one-time code on to /auth/callback.
 *
 * This is a convenience, not the security boundary: every page and server
 * action checks the user again, and row-level security checks it a third
 * time in the database.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search, searchParams } = request.nextUrl;

  if (pathname === "/") {
    const code = searchParams.get("code");
    if (!code) return NextResponse.next();
    const target = new URL(AUTH_CALLBACK, request.url);
    target.searchParams.set("code", code);
    return NextResponse.redirect(target);
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // getUser() asks Supabase Auth to validate the token (and refreshes it if needed).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const signedOutTarget = user
    ? null
    : pathname.startsWith("/operator") && pathname !== OPERATOR_LOGIN
      ? loginHref(pathname + search)
      : pathname.startsWith("/account")
        ? withNext(SIGN_IN, pathname + search)
        : null;

  if (signedOutTarget) {
    const redirect = NextResponse.redirect(new URL(signedOutTarget, request.url));
    // Keep any cookie changes (for example a cleared, expired session).
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }

  return response;
}

export const config = {
  matcher: ["/", "/operator", "/operator/:path*", "/account", "/account/:path*", "/trips/:path*", "/book/:path*", "/bookings/:path*"],
};
