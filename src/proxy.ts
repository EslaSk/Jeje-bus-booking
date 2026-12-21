import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { loginHref, OPERATOR_LOGIN } from "@/lib/operator/paths";

/**
 * Runs before every operator console request:
 *  1. Refreshes the Supabase session so the auth cookies stay valid. Server
 *     Components can't write cookies, so this is the one place a renewed
 *     token gets saved.
 *  2. Sends signed-out visitors to the login page.
 *
 * This is a convenience, not the security boundary: every operator page and
 * server action checks the operator again (requireOperator), and row-level
 * security checks it a third time in the database.
 */
export async function proxy(request: NextRequest) {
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

  const { pathname, search } = request.nextUrl;
  if (!user && pathname !== OPERATOR_LOGIN) {
    const target = new URL(loginHref(pathname + search), request.url);
    const redirect = NextResponse.redirect(target);
    // Keep any cookie changes (for example a cleared, expired session).
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }

  return response;
}

export const config = {
  matcher: ["/operator", "/operator/:path*"],
};
