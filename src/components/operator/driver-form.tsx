"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import type { FormState } from "@/app/operator/actions";
import type { OperatorDriver } from "@/lib/operator/data";
import { CheckboxField, FormError, SubmitButton, TextField } from "./fields";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  driver?: OperatorDriver;
};

export function DriverForm({ action, driver }: Props) {
  const [state, formAction] = useActionState(action, {});
  const formId = useId();
  const v = state.values;
  const e = state.fieldErrors ?? {};
  const active = v ? v.active === "on" : (driver?.active ?? true);

  return (
    <form action={formAction} noValidate className="space-y-4">
      <FormError message={state.error} />
      <div key={JSON.stringify(v ?? null)} className="grid gap-4 sm:grid-cols-2">
        <TextField formId={formId} name="fullName" label="Full name" defaultValue={v?.fullName ?? driver?.fullName} error={e.fullName} autoComplete="off" />
        <TextField
          formId={formId}
          name="phone"
          label="Phone"
          type="tel"
          inputMode="tel"
          placeholder="0803 123 4567"
          defaultValue={v?.phone ?? driver?.phone}
          error={e.phone}
          autoComplete="off"
        />
        <TextField
          formId={formId}
          name="licenceNumber"
          label="Driver's licence number"
          defaultValue={v?.licenceNumber ?? driver?.licenceNumber}
          error={e.licenceNumber}
          hint="As printed on the FRSC licence. Saved in capitals."
          autoComplete="off"
        />
        <TextField
          formId={formId}
          name="yearsDriving"
          label="Years driving"
          inputMode="numeric"
          defaultValue={v?.yearsDriving ?? driver?.yearsDriving ?? 0}
          error={e.yearsDriving}
          hint="Passengers see this and the first name on their ticket."
          autoComplete="off"
        />
        <div className="sm:col-span-2">
          <CheckboxField formId={formId} name="active" label="Available for new trips" defaultChecked={active} />
        </div>
      </div>
      <div className="flex flex-wrap gap-3 pt-1">
        <SubmitButton pendingText="Saving…">{driver ? "Save changes" : "Add driver"}</SubmitButton>
        <Link href="/operator/drivers" className="btn-ghost">
          Cancel
        </Link>
      </div>
    </form>
  );
}
