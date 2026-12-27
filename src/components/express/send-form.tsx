"use client";

import { useActionState } from "react";
import { sendParcel, type SendParcelState } from "@/app/express/actions";
import { CheckboxField, FormError, SubmitButton, TextField } from "@/components/operator/fields";
import { PROHIBITED } from "@/lib/express/parcels";

type Props = {
  /** Quote fields carried through from the departure list. */
  hidden: Record<string, string>;
  defaults: { senderName: string; senderPhone: string };
  totalLabel: string;
};

export function ParcelSendForm({ hidden, defaults, totalLabel }: Props) {
  const [state, action] = useActionState<SendParcelState, FormData>(sendParcel, {});
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  const f = "parcel";
  return (
    <form action={action} className="space-y-5" data-testid="parcel-send-form" noValidate>
      {Object.entries(hidden).map(([k, val]) => (
        <input key={k} type="hidden" name={k} value={val} />
      ))}
      <FormError message={state.error} />
      <TextField formId={f} name="contents" label="What's inside" placeholder="2 pairs of shoes and a bag of garri" defaultValue={v.contents} error={e.contents} maxLength={200} required />

      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-medium text-mist-300">Sender (you)</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField formId={f} name="senderName" label="Your name" autoComplete="name" defaultValue={v.senderName ?? defaults.senderName} error={e.senderName} required />
          <TextField formId={f} name="senderPhone" label="Your phone" type="tel" inputMode="tel" autoComplete="tel" defaultValue={v.senderPhone ?? defaults.senderPhone} error={e.senderPhone} required />
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-medium text-mist-300">Receiver</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField formId={f} name="receiverName" label="Receiver's name" defaultValue={v.receiverName} error={e.receiverName} hint="Must match their photo ID at collection." required />
          <TextField formId={f} name="receiverPhone" label="Receiver's phone" type="tel" inputMode="tel" defaultValue={v.receiverPhone} error={e.receiverPhone} required />
        </div>
      </fieldset>

      <div className="rounded-2xl border border-held/30 bg-held/5 p-4 text-sm">
        <p className="font-medium">We can&apos;t carry:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-mist-300">
          {PROHIBITED.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-mist-400">Staff may check the parcel at drop-off and refuse it.</p>
      </div>
      <CheckboxField formId={f} name="agree" label="My parcel has none of these items" error={e.agree} />

      <SubmitButton pendingText="Booking…">Continue to payment · {totalLabel}</SubmitButton>
    </form>
  );
}
