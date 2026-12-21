export const OPERATOR_HOME = "/operator";
export const OPERATOR_LOGIN = "/operator/login";

/**
 * Where to send an operator after signing in. Only paths inside the console
 * are allowed, so a crafted `?next=` link can't bounce someone to another site.
 */
export function safeOperatorPath(next: unknown): string {
  if (typeof next !== "string") return OPERATOR_HOME;
  if (!/^\/operator(\/[A-Za-z0-9\-/_]*)?(\?[A-Za-z0-9=&\-_%]*)?$/.test(next)) return OPERATOR_HOME;
  if (next.includes("//") || next.startsWith(OPERATOR_LOGIN)) return OPERATOR_HOME;
  return next;
}

export function loginHref(next?: string, error?: "not-operator" | "signed-out"): string {
  const params = new URLSearchParams();
  if (next && safeOperatorPath(next) !== OPERATOR_HOME) params.set("next", next);
  if (error) params.set("error", error);
  const query = params.toString();
  return query ? `${OPERATOR_LOGIN}?${query}` : OPERATOR_LOGIN;
}
