/** A plain GET form: the quote lives in the URL, so it works without JavaScript and can be shared. */
export function CharterQuoteForm({
  cities,
  values,
  errors,
  minDate,
}: {
  cities: { origins: string[]; destinations: string[] };
  values: Record<string, string>;
  errors: Partial<Record<string, string>>;
  minDate: string;
}) {
  const label = "mb-1 block text-xs font-medium tracking-wider text-mist-400 uppercase";
  const err = (k: string) =>
    errors[k] ? (
      <p id={`c-${k}-error`} className="mt-1.5 text-sm text-danger">
        {errors[k]}
      </p>
    ) : null;
  const aria = (k: string) => ({ "aria-invalid": errors[k] ? true : undefined, "aria-describedby": errors[k] ? `c-${k}-error` : undefined });
  return (
    <form method="get" action="/charter" className="space-y-4" data-testid="charter-quote-form">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="c-from" className={label}>
            From
          </label>
          <select id="c-from" name="from" defaultValue={values.from ?? ""} className="field" {...aria("from")}>
            <option value="" disabled>
              Pickup city
            </option>
            {cities.origins.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          {err("from")}
        </div>
        <div>
          <label htmlFor="c-to" className={label}>
            To
          </label>
          <select id="c-to" name="to" defaultValue={values.to ?? ""} className="field" {...aria("to")}>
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

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="c-date" className={label}>
            Pickup date
          </label>
          <input id="c-date" name="date" type="date" min={minDate} defaultValue={values.date ?? ""} className="field" {...aria("date")} />
          {err("date")}
        </div>
        <div>
          <label htmlFor="c-time" className={label}>
            Pickup time
          </label>
          <input id="c-time" name="time" type="time" min="05:00" max="21:00" step={900} defaultValue={values.time ?? "08:00"} className="field" {...aria("time")} />
          {err("time")}
        </div>
        <div>
          <label htmlFor="c-pax" className={label}>
            People
          </label>
          <input id="c-pax" name="pax" inputMode="numeric" defaultValue={values.pax ?? ""} placeholder="12" className="field" {...aria("pax")} />
          {err("pax")}
        </div>
      </div>

      <fieldset>
        <legend className={label}>Trip</legend>
        <div className="grid grid-cols-2 gap-2">
          {[
            ["oneway", "One way"],
            ["return", "Return"],
          ].map(([v, l]) => (
            <label
              key={v}
              className="flex cursor-pointer items-center justify-center rounded-2xl border border-white/10 p-3 text-sm has-[:checked]:border-accent/60 has-[:checked]:bg-accent/10 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent"
            >
              <input type="radio" name="trip" value={v} defaultChecked={(values.trip ?? "oneway") === v} className="sr-only" />
              {l}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="c-back" className={label}>
            Return date (return trips)
          </label>
          <input id="c-back" name="back" type="date" min={minDate} defaultValue={values.back ?? ""} className="field" {...aria("back")} />
          {err("back")}
        </div>
        <div>
          <label htmlFor="c-backTime" className={label}>
            Return pickup time
          </label>
          <input id="c-backTime" name="backTime" type="time" min="05:00" max="21:00" step={900} defaultValue={values.backTime ?? "16:00"} className="field" {...aria("backTime")} />
          {err("backTime")}
        </div>
      </div>

      <button type="submit" className="btn-primary">
        See prices
      </button>
    </form>
  );
}
