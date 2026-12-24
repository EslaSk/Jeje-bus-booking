"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import type { FormState } from "@/app/operator/actions";
import type { OperatorPromo } from "@/lib/operator/data";
import { CheckboxField, FormError, SubmitButton, TextField } from "./fields";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  promo?: OperatorPromo;
  /** Lagos dates for the inputs (yyyy-mm-dd). */
  dates?: { start: string; end: string };
};

export function PromoForm({ action, promo, dates }: Props) {
  const [state, formAction] = useActionState(action, {});
  const formId = useId();
  const v = state.values;
  const e = state.fieldErrors ?? {};
  const locked = (promo?.uses ?? 0) > 0;

  return (
    <form action={formAction} noValidate className="space-y-4">
      <FormError message={state.error} />
      <div key={JSON.stringify(v ?? null)} className="grid gap-4 sm:grid-cols-2">
        <TextField
          formId={formId}
          name="code"
          label="Code"
          defaultValue={v?.code ?? promo?.code}
          error={e.code}
          hint={locked ? "Used on bookings, so the code and percent stay as they are." : "Letters and numbers, e.g. SALLAH27."}
          autoComplete="off"
        />
        <TextField
          formId={formId}
          name="percent"
          label="Discount (%)"
          inputMode="numeric"
          defaultValue={v?.percent ?? promo?.percent}
          error={e.percent}
          hint="1 to 20. Added to loyalty, capped at 20% in total."
          autoComplete="off"
        />
        <div className="sm:col-span-2">
          <TextField
            formId={formId}
            name="description"
            label="What passengers see"
            defaultValue={v?.description ?? promo?.description}
            error={e.description}
            autoComplete="off"
          />
        </div>
        <TextField formId={formId} name="startDate" label="First day" type="date" defaultValue={v?.startDate ?? dates?.start} error={e.startDate} />
        <TextField formId={formId} name="endDate" label="Last day" type="date" defaultValue={v?.endDate ?? dates?.end} error={e.endDate} hint="Ends at midnight, Lagos time." />
        <TextField
          formId={formId}
          name="maxUses"
          label="Use limit (optional)"
          inputMode="numeric"
          defaultValue={v?.maxUses ?? promo?.maxUses ?? ""}
          error={e.maxUses}
          hint={promo ? `Used ${promo.uses} time${promo.uses === 1 ? "" : "s"} so far. Empty means no limit.` : "Empty means no limit. Each passenger can use a code once."}
          autoComplete="off"
        />
        <div className="self-end pb-2">
          <CheckboxField formId={formId} name="active" label="Switched on" defaultChecked={v ? v.active === "on" : (promo?.active ?? true)} />
        </div>
      </div>
      <div className="flex flex-wrap gap-3 pt-1">
        <SubmitButton pendingText="Saving…">{promo ? "Save changes" : "Add promo code"}</SubmitButton>
        <Link href="/operator/promos" className="btn-ghost">
          Cancel
        </Link>
      </div>
    </form>
  );
}
