"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import type { FormState } from "@/app/operator/actions";
import type { OperatorRoute } from "@/lib/operator/data";
import { FormError, SubmitButton, TextField } from "./fields";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  route?: OperatorRoute;
};

export function RouteForm({ action, route }: Props) {
  const [state, formAction] = useActionState(action, {});
  const formId = useId();
  const v = state.values;
  const e = state.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate className="space-y-4">
      <FormError message={state.error} />
      {/* Re-mount after each response so fields show what the server echoed back. */}
      <div key={JSON.stringify(v ?? null)} className="grid gap-4 sm:grid-cols-2">
        <TextField formId={formId} name="origin" label="From (city)" defaultValue={v?.origin ?? route?.origin} error={e.origin} autoComplete="off" />
        <TextField
          formId={formId}
          name="originTerminal"
          label="Departure terminal"
          defaultValue={v?.originTerminal ?? route?.originTerminal}
          error={e.originTerminal}
          autoComplete="off"
        />
        <TextField
          formId={formId}
          name="destination"
          label="To (city)"
          defaultValue={v?.destination ?? route?.destination}
          error={e.destination}
          autoComplete="off"
        />
        <TextField
          formId={formId}
          name="destinationTerminal"
          label="Arrival terminal"
          defaultValue={v?.destinationTerminal ?? route?.destinationTerminal}
          error={e.destinationTerminal}
          autoComplete="off"
        />
        <TextField
          formId={formId}
          name="distanceKm"
          label="Distance (km)"
          inputMode="numeric"
          defaultValue={v?.distanceKm ?? route?.distanceKm}
          error={e.distanceKm}
          hint="Road distance, whole kilometres."
          autoComplete="off"
        />
        <TextField
          formId={formId}
          name="durationMinutes"
          label="Driving time (minutes)"
          inputMode="numeric"
          defaultValue={v?.durationMinutes ?? route?.durationMinutes}
          error={e.durationMinutes}
          hint="Without breaks. Leave blank to estimate at 70 km/h. Driver rest rules use this."
          autoComplete="off"
        />
      </div>
      <div className="flex flex-wrap gap-3 pt-1">
        <SubmitButton pendingText="Saving…">{route ? "Save changes" : "Add route"}</SubmitButton>
        <Link href="/operator/routes" className="btn-ghost">
          Cancel
        </Link>
      </div>
    </form>
  );
}
