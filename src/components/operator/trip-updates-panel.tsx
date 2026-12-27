"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { FormError, SubmitButton, TextField } from "./fields";
import { TRIP_UPDATE_KINDS, TRIP_UPDATE_LABELS, type TripUpdateKind } from "@/lib/trip-status";

type State = { error?: string; fieldErrors?: Partial<Record<string, string>>; values?: Record<string, string>; posted?: number };

/** Post a status update for a trip. Delays and notices are emailed to paid passengers. */
export function TripUpdateForm({ action }: { action: (prev: State, formData: FormData) => Promise<State> }) {
  const [state, formAction] = useActionState(action, {});
  const formId = useId();
  const ref = useRef<HTMLFormElement>(null);
  const [kind, setKind] = useState<TripUpdateKind>((state.values?.kind as TripUpdateKind) ?? "delayed");
  const e = state.fieldErrors ?? {};
  useEffect(() => {
    if (state.posted) ref.current?.reset();
  }, [state.posted]);

  return (
    <form ref={ref} action={formAction} noValidate className="space-y-3" data-testid="trip-update-form">
      <FormError message={state.error} />
      <fieldset>
        <legend className="mb-2 text-sm text-mist-300">Status</legend>
        <div className="flex flex-wrap gap-2">
          {TRIP_UPDATE_KINDS.map((k) => (
            <label
              key={k}
              className={`cursor-pointer rounded-full border px-3 py-1 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
                kind === k ? "border-accent/60 bg-accent/10 text-accent" : "border-white/10 text-mist-300"
              }`}
            >
              <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
              {TRIP_UPDATE_LABELS[k]}
            </label>
          ))}
        </div>
        {e.kind && <p className="mt-1.5 text-sm text-danger">{e.kind}</p>}
      </fieldset>
      <div key={`${state.posted ?? 0}-${JSON.stringify(state.values ?? null)}`} className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        {kind === "delayed" && (
          <TextField
            formId={formId}
            name="delayMinutes"
            label="Delay (minutes)"
            inputMode="numeric"
            defaultValue={state.values?.delayMinutes}
            error={e.delayMinutes}
            autoComplete="off"
          />
        )}
        <TextField
          formId={formId}
          name="message"
          label={kind === "notice" ? "Message" : "Message (optional)"}
          maxLength={280}
          placeholder={kind === "delayed" ? "Heavy traffic at Berger" : "Board at gate 3"}
          defaultValue={state.values?.message}
          error={e.message}
          autoComplete="off"
          className={kind === "delayed" ? "" : "sm:col-span-2"}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pendingText="Posting…">Post update</SubmitButton>
        <p className="text-xs text-mist-500">
          {kind === "delayed" || kind === "notice" ? "Paid passengers get this by email and on their ticket." : "Shown on passengers' tickets."}
        </p>
      </div>
      {state.posted ? (
        <p role="status" className="text-sm text-accent">
          Update posted.
        </p>
      ) : null}
    </form>
  );
}
