import { type NextRequest, NextResponse } from "next/server";
import { isMonth, monthRange, reportCsv } from "@/lib/business/company";
import { getCompanyReport, getMyCompany } from "@/lib/business/data";
import { formatShortDate, formatTime } from "@/lib/time";

/** CSV of a month's work trips, for the company's travel admins only. */
export async function GET(request: NextRequest) {
  const month = request.nextUrl.searchParams.get("month");
  if (!isMonth(month)) return new NextResponse("Choose a month, for example ?month=2027-01", { status: 400 });
  const company = await getMyCompany();
  if (!company || company.role !== "admin") return new NextResponse("Only travel admins can download the report.", { status: 403 });
  const { from, to } = monthRange(month);
  const rows = await getCompanyReport(from, to);
  const csv = reportCsv(rows, (iso) => `${formatShortDate(iso)} ${formatTime(iso)}`);
  const slug = company.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "company";
  return new NextResponse(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="jeje-${slug}-${month}.csv"`,
      "cache-control": "private, no-store",
    },
  });
}
