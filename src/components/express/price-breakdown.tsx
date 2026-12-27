import { formatNaira } from "@/lib/money";
import { PARCEL_BANDS, type ParcelPrice } from "@/lib/pricing";

export function ParcelPriceBreakdown({ price, distanceKm }: { price: ParcelPrice; distanceKm: number }) {
  const rows: [string, number][] = [
    [`${PARCEL_BANDS[price.size].label} parcel`, price.baseNgn],
    [`Distance (${distanceKm} km)`, price.distanceNgn],
  ];
  if (price.fragileNgn) rows.push(["Fragile handling", price.fragileNgn]);
  if (price.coverNgn) rows.push(["Cover", price.coverNgn]);
  return (
    <dl className="space-y-1.5 text-sm" data-testid="parcel-price">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4">
          <dt className="text-mist-400">{k}</dt>
          <dd className="tabular-nums">{formatNaira(v)}</dd>
        </div>
      ))}
      <div className="flex justify-between gap-4 border-t border-white/10 pt-2 font-semibold">
        <dt>Total</dt>
        <dd className="font-display text-lg tabular-nums" data-testid="parcel-total">
          {formatNaira(price.totalNgn)}
        </dd>
      </div>
    </dl>
  );
}
