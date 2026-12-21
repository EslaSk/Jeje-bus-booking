"use client";

import { useActionState, useId, useState } from "react";
import type { FormState } from "@/app/operator/actions";
import { FormError, SubmitButton } from "./fields";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  /** "Delete route", "Delete trip", ... */
  label: string;
  /** One sentence on what goes away. */
  warning: string;
  /** Shown instead of the button when the database would refuse anyway. */
  blockedReason?: string;
};

/** Two-step delete: the first press asks for confirmation; the server has the final say. */
export function DeleteButton({ action, label, warning, blockedReason }: Props) {
  const [state, formAction] = useActionState(action, {});
  const [confirming, setConfirming] = useState(false);
  const warningId = useId();

  if (blockedReason) {
    return <p className="text-sm text-mist-400">{blockedReason}</p>;
  }

  return (
    <div className="space-y-3">
      <FormError message={state.error} />
      {confirming ? (
        <form action={formAction} className="flex flex-wrap items-center gap-3" aria-describedby={warningId}>
          <p id={warningId} className="w-full text-sm text-mist-300">
            {warning} This can&apos;t be undone.
          </p>
          <SubmitButton pendingText="Deleting…" className="btn-ghost border-danger/50 text-danger hover:border-danger hover:bg-danger/10">
            Yes, {label.toLowerCase()}
          </SubmitButton>
          <button type="button" className="btn-ghost" onClick={() => setConfirming(false)}>
            Keep it
          </button>
        </form>
      ) : (
        <button type="button" className="btn-ghost text-danger hover:border-danger/60 hover:bg-danger/10" onClick={() => setConfirming(true)}>
          {label}
        </button>
      )}
    </div>
  );
}
