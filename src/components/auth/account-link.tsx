"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { UserIcon } from "@/components/icons";
import { createClient } from "@/lib/supabase/client";

/**
 * "Sign in" or "My account" in the header. Decided in the browser from the
 * Supabase session so every page can stay static; the account pages check
 * the session properly on the server.
 */
export function AccountLink() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    const supabase = createClient();
    let live = true;
    supabase.auth.getSession().then(({ data }) => live && setSignedIn(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(Boolean(session)));
    return () => {
      live = false;
      data.subscription.unsubscribe();
    };
    // Re-check after navigations: server actions sign in and out without a browser event.
  }, [pathname]);

  if (pathname.startsWith("/operator")) return null;
  const href = signedIn ? "/account" : "/sign-in";
  return (
    <Link href={href} className="btn-ghost px-3 py-1.5 text-sm" data-testid="account-link">
      <UserIcon className="size-4 text-accent" />
      {signedIn ? "My account" : "Sign in"}
    </Link>
  );
}
