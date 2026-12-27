"use client";

import { useActionState, useId } from "react";
import type { FormState } from "@/app/operator/actions";
import type { ScheduleLimits } from "@/lib/operator/schedule";
import { FormError, SubmitButton, TextField } from "./fields";

const FIELDS: { name: keyof ScheduleLimits; label: string; hint: string }[] = [
  { name: "maxContinuousDrivingMinutes", label: "Longest continuous drive", hint: "FRSC: no more than 5 hours (300)." },
  { name: "breakEveryMinutes", label: "Break every", hint: "Driving minutes between breaks. Default 180." },
  { name: "breakMinutes", label: "Break length", hint: "Added to the trip time. Default 30." },
  { name: "minRestMinutes", label: "Rest in any 24 hours", hint: "Off duty in one stretch. Default 480 (8 hours)." },
  { name: "maxDailyDrivingMinutes", label: "Driving in any 24 hours", hint: "Default 750 (12½ hours)." },
  { name: "vehicleTurnaroundMinutes", label: "Vehicle turnaround", hint: "Cleaning and fuel between trips. Default 60." },
];

export function SettingsForm({ action, limits }: { action: (prev: FormState, formData: FormData) => Promise<FormState>; limits: ScheduleLimits }) {
  const [state, formAction] = useActionState(action, {});
  const formId = useId();
  const v = state.values;
  const e = (state.fieldErrors ?? {}) as Partial<Record<keyof ScheduleLimits, string>>;

  return (
    <form action={formAction} noValidate className="space-y-4">
      <FormError message={state.error} />
      <div key={JSON.stringify(v ?? null)} className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <TextField
            key={f.name}
            formId={formId}
            name={f.name}
            label={`${f.label} (minutes)`}
            inputMode="numeric"
            defaultValue={v?.[f.name] ?? limits[f.name]}
            error={e[f.name]}
            hint={f.hint}
            autoComplete="off"
          />
        ))}
      </div>
      <SubmitButton pendingText="Saving…">Save rules</SubmitButton>
    </form>
  );
}
