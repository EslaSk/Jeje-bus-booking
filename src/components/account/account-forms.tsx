"use client";

import { useActionState, useId, useState } from "react";
import { addSavedPassenger, cancelBooking, deleteAccount, type AuthFormState } from "@/app/account/actions";
import { FormError, SubmitButton, TextField } from "@/components/operator/fields";

export function SavedPassengerForm() {
  const [state, action] = useActionState<AuthFormState, FormData>(addSavedPassenger, {});
  const formId = useId();
  const e = state.fieldErrors ?? {};
  const v = state.values ?? {};
  return (
    <form action={action} noValidate className="space-y-3">
      <FormError message={state.error} />
      {state.done && (
        <p role="status" className="text-sm text-accent">
          {state.done}
        </p>
      )}
      {/* A successful save clears the fields (new key), a failed one keeps what was typed. */}
      <div key={state.done ?? `${v.fullName}|${v.phone}|${v.email}`} className="grid gap-3 sm:grid-cols-3">
        <TextField formId={formId} name="fullName" label="Name" autoComplete="off" defaultValue={state.done ? "" : v.fullName} error={e.fullName} />
        <TextField formId={formId} name="phone" label="Phone (+234)" type="tel" inputMode="tel" autoComplete="off" defaultValue={state.done ? "" : v.phone} error={e.phone} />
        <TextField formId={formId} name="email" label="Email (optional)" type="email" inputMode="email" autoComplete="off" defaultValue={state.done ? "" : v.email} error={e.email} />
      </div>
      <SubmitButton pendingText="Saving…" className="btn-ghost px-4 py-2 text-sm">
        Save traveller
      </SubmitButton>
    </form>
  );
}

export function CancelBookingForm({ reference, refundLabel }: { reference: string; refundLabel: string }) {
  const [state, action] = useActionState<AuthFormState, FormData>(cancelBooking, {});
  return (
    <form action={action} className="space-y-3">
      <FormError message={state.error} />
      <input type="hidden" name="reference" value={reference} />
      <SubmitButton pendingText="Cancelling…" className="btn-ghost w-full border-danger/50 py-3 font-semibold text-danger hover:border-danger hover:bg-danger/10">
        Cancel booking and refund {refundLabel}
      </SubmitButton>
    </form>
  );
}

export function DeleteAccountForm() {
  const [state, action] = useActionState<AuthFormState, FormData>(deleteAccount, {});
  const formId = useId();
  return (
    <form action={action} noValidate className="space-y-3">
      <FormError message={state.error} />
      <TextField
        formId={formId}
        name="confirm"
        label="Type DELETE to confirm"
        autoComplete="off"
        error={state.fieldErrors?.confirm}
        hint="This removes your login, your ID number, and saved travellers. Your tickets stay valid with the operator."
      />
      <SubmitButton pendingText="Deleting…" className="btn-ghost border-danger/40 px-4 py-2 text-sm text-danger hover:bg-danger/10">
        Delete my account
      </SubmitButton>
    </form>
  );
}

/** Copies text (the referral link) to the clipboard, and says so. */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn-ghost shrink-0 px-3 py-1.5 text-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          window.prompt("Copy this link:", text);
        }
      }}
    >
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}
