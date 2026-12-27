import { PARCEL_BANDS, PARCEL_MAX_DECLARED_NGN, PARCEL_SIZES } from "@/lib/pricing";

/** A plain GET form: the quote lives in the URL, so it works without JavaScript and can be shared. */
export function ParcelQuoteForm({
  cities,
  values,
  errors,
}: {
  cities: { origins: string[]; destinations: string[] };
  values: Record<string, string>;
  errors: Partial<Record<string, string>>;
}) {
  const err = (k: string) =>
    errors[k] ? (
      <p id={`q-${k}-error`} className="mt-1.5 text-sm text-danger">
        {errors[k]}
      </p>
    ) : null;
  const label = "mb-1 block text-xs font-medium tracking-wider text-mist-400 uppercase";
  return (
    <form method="get" action="/express" className="space-y-4" data-testid="parcel-quote-form">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="q-from" className={label}>
            From
          </label>
          <select id="q-from" name="from" defaultValue={values.from ?? ""} className="field" aria-invalid={errors.from ? true : undefined} aria-describedby={errors.from ? "q-from-error" : undefined}>
            <option value="" disabled>
              Departure city
            </option>
            {cities.origins.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          {err("from")}
        </div>
        <div>
          <label htmlFor="q-to" className={label}>
            To
          </label>
          <select id="q-to" name="to" defaultValue={values.to ?? ""} className="field" aria-invalid={errors.to ? true : undefined} aria-describedby={errors.to ? "q-to-error" : undefined}>
            <option value="" disabled>
              Destination city
            </option>
            {cities.destinations.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          {err("to")}
        </div>
      </div>

      <fieldset>
        <legend className={label}>Size</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {PARCEL_SIZES.map((s) => (
            <label
              key={s}
              className="flex cursor-pointer flex-col rounded-2xl border border-white/10 p-3 text-sm has-[:checked]:border-accent/60 has-[:checked]:bg-accent/10 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent"
            >
              <input type="radio" name="size" value={s} defaultChecked={values.size === s} className="sr-only" />
              <span className="font-semibold">{PARCEL_BANDS[s].label}</span>
              <span className="text-xs text-mist-400">
                Up to {PARCEL_BANDS[s].maxKg} kg, {PARCEL_BANDS[s].dimensions}
              </span>
            </label>
          ))}
        </div>
        {err("size")}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="q-kg" className={label}>
            Weight (kg)
          </label>
          <input id="q-kg" name="kg" inputMode="numeric" defaultValue={values.kg ?? ""} className="field" aria-invalid={errors.weightKg ? true : undefined} aria-describedby={errors.weightKg ? "q-weightKg-error" : undefined} />
          {err("weightKg")}
        </div>
        <div>
          <label htmlFor="q-value" className={label}>
            Value for cover (₦, optional)
          </label>
          <input
            id="q-value"
            name="value"
            inputMode="numeric"
            placeholder="0"
            defaultValue={values.value ?? ""}
            className="field"
            aria-invalid={errors.declaredValueNgn ? true : undefined}
            aria-describedby={errors.declaredValueNgn ? "q-declaredValueNgn-error" : "q-value-hint"}
          />
          {err("declaredValueNgn") ?? (
            <p id="q-value-hint" className="mt-1.5 text-xs text-mist-500">
              Up to ₦{PARCEL_MAX_DECLARED_NGN.toLocaleString("en-NG")}. Cover costs 1.5%.
            </p>
          )}
        </div>
        <label className="flex cursor-pointer items-center gap-3 self-end rounded-2xl border border-white/10 px-4 py-3 text-sm">
          <input type="checkbox" name="fragile" value="1" defaultChecked={values.fragile === "1"} className="size-4 accent-[var(--color-accent)]" />
          Fragile (handle with care)
        </label>
      </div>
      <button type="submit" className="btn-primary">
        Get a price
      </button>
    </form>
  );
}
