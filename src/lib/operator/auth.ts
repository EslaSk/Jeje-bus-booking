import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "../supabase/server";
import { loginHref } from "./paths";

export type OperatorRole = "owner" | "staff";
export type Operator = { userId: string; email: string; fullName: string; role: OperatorRole };

type Session =
  | { status: "signed-out" }
  | { status: "not-operator"; email: string }
  | { status: "operator"; operator: Operator };

/**
 * Who is signed in, checked against Supabase Auth (getUser validates the
 * token; getSession would trust the cookie). Cached for one request.
 */
export const getOperatorSession = cache(async (): Promise<Session> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "signed-out" };

  // RLS lets a user read only their own operator row.
  const { data, error } = await supabase.from("operators").select("full_name, role").eq("user_id", user.id).maybeSingle();
  if (error) throw new Error(`Could not check operator access: ${error.message}`);
  if (!data) return { status: "not-operator", email: user.email ?? "" };
  return {
    status: "operator",
    operator: { userId: user.id, email: user.email ?? "", fullName: data.full_name, role: data.role === "owner" ? "owner" : "staff" },
  };
});

/**
 * Call at the top of every operator page's data component and every operator
 * server action. Redirects anyone who isn't an operator to the login page.
 */
export async function requireOperator(next?: string): Promise<Operator> {
  const session = await getOperatorSession();
  if (session.status === "signed-out") redirect(loginHref(next));
  if (session.status === "not-operator") redirect(loginHref(undefined, "not-operator"));
  return session.operator;
}

/**
 * Owner-only pages and actions (money, promo codes, settings, team). The
 * database enforces the same rule; this sends staff back with a clear note.
 */
export async function requireOwner(next?: string): Promise<Operator> {
  const operator = await requireOperator(next);
  if (operator.role !== "owner") redirect("/operator?notice=owner-only");
  return operator;
}
