import { formatNaira } from "@/lib/money";
import type { CharterPrice } from "@/lib/pricing";

export function CharterPriceBreakdown({ price, distanceKm }: { price: CharterPrice; distanceKm: number }) {
  const rows: [string, number][] = [[`Outward (${distanceKm} km)`, price.outwardNgn]];
  if (price.returnNgn) rows.push(["Return (10% off)", price.returnNgn]);
  if (price.doorToDoorNgn) rows.push(["Door-to-door pickup and drop-off", price.doorToDoorNgn]);
  if (price.discountNgn) rows.push(["Jeje Concierge 10% off", -price.discountNgn]);
  if (price.waitingNgn) rows.push([`Vehicle and driver waiting (${price.nights} night${price.nights === 1 ? "" : "s"})`, price.waitingNgn]);
  return (
    <dl className="space-y-1.5 text-sm" data-testid="charter-price">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4">
          <dt className="text-mist-400">{k}</dt>
          <dd className="tabular-nums">{formatNaira(v)}</dd>
        </div>
      ))}
      <div className="flex justify-between gap-4 border-t border-white/10 pt-2 font-semibold">
        <dt>Total</dt>
        <dd className="tabular-nums" data-testid="charter-total">
          {formatNaira(price.totalNgn)}
        </dd>
      </div>
    </dl>
  );
}
