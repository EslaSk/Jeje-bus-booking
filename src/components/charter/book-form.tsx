"use client";

import { useActionState } from "react";
import { bookCharter, type BookCharterState } from "@/app/charter/actions";
import { CheckboxField, FormError, SubmitButton, TextAreaField, TextField } from "@/components/operator/fields";
import { CHARTER_TERMS } from "@/lib/charter/charters";

type Props = {
  /** Quote fields carried through from the price list. */
  hidden: Record<string, string>;
  defaults: { pickupPoint: string; contactName: string; contactPhone: string };
  totalLabel: string;
  doorToDoor?: boolean;
};

export function CharterBookForm({ hidden, defaults, totalLabel, doorToDoor = false }: Props) {
  const [state, action] = useActionState<BookCharterState, FormData>(bookCharter, {});
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  const f = "charter";
  return (
    <form action={action} className="space-y-5" data-testid="charter-book-form" noValidate>
      {Object.entries(hidden).map(([k, val]) => (
        <input key={k} type="hidden" name={k} value={val} />
      ))}
      <FormError message={state.error} />
      <TextField
        formId={f}
        name="pickupPoint"
        label={doorToDoor ? "Pickup address" : "Pickup point"}
        defaultValue={v.pickupPoint ?? defaults.pickupPoint}
        error={e.pickupPoint}
        hint={doorToDoor ? "Your door: home, office or hotel." : "A Jeje terminal, or an address: church, hotel, school, home."}
        maxLength={200}
        required
      />
      {doorToDoor && (
        <TextField formId={f} name="dropoffPoint" label="Drop-off address" defaultValue={v.dropoffPoint} error={e.dropoffPoint} hint="Where the driver leaves you at the other end." maxLength={200} required />
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField formId={f} name="contactName" label="Contact on the day" autoComplete="name" defaultValue={v.contactName ?? defaults.contactName} error={e.contactName} required />
        <TextField formId={f} name="contactPhone" label="Their phone" type="tel" inputMode="tel" autoComplete="tel" defaultValue={v.contactPhone ?? defaults.contactPhone} error={e.contactPhone} required />
      </div>
      <TextAreaField formId={f} name="notes" label="Notes for the driver (optional)" defaultValue={v.notes} error={e.notes} placeholder="Stops on the way, luggage, a wheelchair…" />

      <div className="rounded-2xl border border-white/10 p-4 text-sm">
        <p className="font-medium">Charter terms</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-mist-300">
          {CHARTER_TERMS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>
      <CheckboxField formId={f} name="agree" label="I accept the charter terms" error={e.agree} />
      <SubmitButton pendingText="Booking…">Continue to payment · {totalLabel}</SubmitButton>
    </form>
  );
}
