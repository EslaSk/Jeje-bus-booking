export const SIGN_IN = "/sign-in";
export const REGISTER = "/register";
export const ACCOUNT = "/account";
export const PROFILE = "/account/profile";
export const MESSAGES = "/account/messages";
export const AUTH_CALLBACK = "/auth/callback";

/**
 * Where to send a passenger after signing in. Only paths on this site are
 * allowed (no "//host" or "https://..."), so a crafted `?next=` link can't
 * bounce someone to another website.
 */
export function safeNext(next: unknown, fallback: string = ACCOUNT): string {
  if (typeof next !== "string" || next.length > 300) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  if (!/^\/[A-Za-z0-9\-._~/?=&%,+]*$/.test(next)) return fallback;
  // Signing in again or a callback loop is never a useful destination.
  if ([SIGN_IN, REGISTER, AUTH_CALLBACK].some((p) => next === p || next.startsWith(`${p}?`) || next.startsWith(`${p}/`))) return fallback;
  return next;
}

export function withNext(path: string, next?: string | null, extra?: Record<string, string>): string {
  const params = new URLSearchParams(extra);
  const safe = next ? safeNext(next, "") : "";
  if (safe) params.set("next", safe);
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

/** The seat page with a selection kept for after sign-in: /trips/<id>?seats=4B,4C */
export function tripWithSeats(tripId: string, seats: string[]): string {
  return seats.length ? `/trips/${tripId}?seats=${seats.join(",")}` : `/trips/${tripId}`;
}

const SEAT = /^[1-9][0-9]?[A-Z]$/;

/** Reads "?seats=4B,4C" back, keeping only well-formed seat numbers (at most 6). */
export function parseSeatsParam(value: unknown): string[] {
  if (typeof value !== "string") return [];
  return [...new Set(value.toUpperCase().split(",").map((s) => s.trim()))].filter((s) => SEAT.test(s)).slice(0, 6);
}
