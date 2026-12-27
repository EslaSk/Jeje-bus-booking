/**
 * Jeje Business: pure helpers for company accounts. No I/O, so they are unit
 * tested. Money is whole naira; months are Lagos calendar months.
 */

export type CompanyRole = "admin" | "member";

export type CompanyMember = { userId: string; name: string | null; email: string | null; role: CompanyRole; joinedAt: string };
export type CompanyInvite = { token: string; createdAt: string; expiresAt: string };

export type Company = {
  id: string;
  name: string;
  rcNumber: string | null;
  billingEmail: string;
  createdAt: string;
  role: CompanyRole;
  /** Admins only. */
  members: CompanyMember[] | null;
  invites: CompanyInvite[] | null;
};

type Raw = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : null);

export function parseCompany(raw: unknown): Company | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Raw;
  if (typeof r.id !== "string" || typeof r.name !== "string") return null;
  const role: CompanyRole = r.role === "admin" ? "admin" : "member";
  return {
    id: r.id,
    name: r.name,
    rcNumber: str(r.rc_number),
    billingEmail: str(r.billing_email) ?? "",
    createdAt: str(r.created_at) ?? "",
    role,
    members: Array.isArray(r.members)
      ? (r.members as Raw[]).map((m) => ({
          userId: String(m.user_id),
          name: str(m.name),
          email: str(m.email),
          role: m.role === "admin" ? "admin" : "member",
          joinedAt: str(m.joined_at) ?? "",
        }))
      : null,
    invites: Array.isArray(r.invites)
      ? (r.invites as Raw[]).map((i) => ({ token: String(i.token), createdAt: str(i.created_at) ?? "", expiresAt: str(i.expires_at) ?? "" }))
      : null,
  };
}

// --- The sign-up form --------------------------------------------------------

export type CompanyForm = { name: string; rcNumber: string | null; billingEmail: string };
export type CompanyFormErrors = Partial<Record<keyof CompanyForm, string>>;

const RC = /^(RC|BN|IT)?[0-9]{4,8}$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function parseCompanyForm(input: { name?: unknown; rcNumber?: unknown; billingEmail?: unknown }):
  | { ok: true; value: CompanyForm }
  | { ok: false; errors: CompanyFormErrors } {
  const name = String(input.name ?? "").trim().replace(/\s+/g, " ");
  const rcRaw = String(input.rcNumber ?? "").trim().toUpperCase().replace(/[\s-]/g, "");
  const billingEmail = String(input.billingEmail ?? "").trim().toLowerCase();
  const errors: CompanyFormErrors = {};
  if (name.length < 2 || name.length > 120) errors.name = "Enter your company's name.";
  if (rcRaw && !RC.test(rcRaw)) errors.rcNumber = "Use your CAC number, for example RC123456 or BN1234567.";
  if (!EMAIL.test(billingEmail) || billingEmail.length > 200) errors.billingEmail = "Enter an email for receipts and reports.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { name, rcNumber: rcRaw || null, billingEmail } };
}

// --- Months ------------------------------------------------------------------

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** The Lagos month ("2027-01") that contains `now`. Lagos is UTC+1 all year. */
export function lagosMonth(now: Date): string {
  const lagos = new Date(now.getTime() + 60 * 60_000);
  return `${lagos.getUTCFullYear()}-${String(lagos.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function isMonth(value: unknown): value is string {
  return typeof value === "string" && MONTH.test(value);
}

export function shiftMonth(month: string, by: number): string {
  const [, y, m] = MONTH.exec(month)!;
  const d = new Date(Date.UTC(Number(y), Number(m) - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** UTC bounds of a Lagos month: from its first midnight to the next month's. */
export function monthRange(month: string): { from: string; to: string } {
  const [, y, m] = MONTH.exec(month)!;
  const start = Date.UTC(Number(y), Number(m) - 1, 1) - 60 * 60_000;
  const end = Date.UTC(Number(y), Number(m), 1) - 60 * 60_000;
  return { from: new Date(start).toISOString(), to: new Date(end).toISOString() };
}

export function monthLabel(month: string): string {
  const [, y, m] = MONTH.exec(month)!;
  return new Intl.DateTimeFormat("en-NG", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(Number(y), Number(m) - 1, 15)));
}

// --- The report --------------------------------------------------------------

export type ReportRow = {
  kind: "seat" | "charter";
  code: string;
  travelAt: string;
  origin: string;
  destination: string;
  traveller: string;
  travellerEmail: string;
  seats: number;
  status: string;
  paidNgn: number;
  refundNgn: number;
};

export function parseReport(raw: unknown): ReportRow[] {
  if (!Array.isArray(raw)) return [];
  return (raw as Raw[]).map((r) => ({
    kind: r.kind === "charter" ? "charter" : "seat",
    code: String(r.code ?? ""),
    travelAt: String(r.travel_at ?? ""),
    origin: String(r.origin ?? ""),
    destination: String(r.destination ?? ""),
    traveller: str(r.traveller) ?? "",
    travellerEmail: str(r.traveller_email) ?? "",
    seats: Number(r.seats ?? 0) || 0,
    status: String(r.status ?? ""),
    paidNgn: Math.trunc(Number(r.paid_ngn ?? 0)) || 0,
    refundNgn: Math.trunc(Number(r.refund_ngn ?? 0)) || 0,
  }));
}

export const netSpend = (r: ReportRow) => Math.max(0, r.paidNgn - r.refundNgn);

export type ReportSummary = {
  trips: number;
  seatTrips: number;
  charters: number;
  seats: number;
  spentNgn: number;
  refundedNgn: number;
  byTraveller: { name: string; email: string; trips: number; spentNgn: number }[];
};

/** Totals for the admin: cancelled trips count only for what was not refunded. */
export function summariseReport(rows: ReportRow[]): ReportSummary {
  const people = new Map<string, { name: string; email: string; trips: number; spentNgn: number }>();
  let seats = 0;
  let spentNgn = 0;
  let refundedNgn = 0;
  let seatTrips = 0;
  let charters = 0;
  for (const r of rows) {
    const cancelled = r.status === "cancelled";
    spentNgn += netSpend(r);
    refundedNgn += r.refundNgn;
    if (!cancelled) {
      seats += r.seats;
      if (r.kind === "charter") charters++;
      else seatTrips++;
    }
    const key = r.travellerEmail || r.traveller;
    const p = people.get(key) ?? { name: r.traveller, email: r.travellerEmail, trips: 0, spentNgn: 0 };
    if (!cancelled) p.trips++;
    p.spentNgn += netSpend(r);
    people.set(key, p);
  }
  const byTraveller = [...people.values()].sort((a, b) => b.spentNgn - a.spentNgn || a.name.localeCompare(b.name));
  return { trips: seatTrips + charters, seatTrips, charters, seats, spentNgn, refundedNgn, byTraveller };
}

/** RFC 4180 CSV. Cells that start with = + - @ get a leading quote so spreadsheets don't run them. */
export function csvCell(value: string | number): string {
  let s = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function reportCsv(rows: ReportRow[], formatInstant: (iso: string) => string): string {
  const header = ["Date (Lagos)", "Type", "Reference", "From", "To", "Traveller", "Email", "Seats/people", "Status", "Paid (NGN)", "Refunded (NGN)", "Net (NGN)"];
  const lines = rows.map((r) =>
    [formatInstant(r.travelAt), r.kind === "charter" ? "Charter" : "Bus seats", r.code, r.origin, r.destination, r.traveller, r.travellerEmail, r.seats, r.status, r.paidNgn, r.refundNgn, netSpend(r)]
      .map(csvCell)
      .join(","),
  );
  return [header.map(csvCell).join(","), ...lines].join("\r\n") + "\r\n";
}

export const INVITE_TOKEN = /^[0-9a-f]{32}$/;

const ERRORS: Record<string, string> = {
  ALREADY_IN_COMPANY: "You're already in a company on Jeje. Leave it first to join or start another.",
  INVITE_INVALID: "This invite link has expired or was already used. Ask your travel admin for a new one.",
  NOT_ADMIN: "Only your company's travel admins can do that.",
  LAST_ADMIN: "Your company needs at least one admin. Make someone else an admin first.",
  TOO_MANY_INVITES: "You have 20 open invite links. Cancel some before making more.",
  NOT_IN_COMPANY: "You're not in a company on Jeje.",
  NOT_FOUND: "We couldn't find that.",
};

export function businessErrorMessage(message: string): string {
  for (const [code, text] of Object.entries(ERRORS)) if (message.includes(code)) return text;
  return "Something went wrong. Please try again.";
}
