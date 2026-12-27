"use client";

import { useActionState, useId } from "react";
import { FormError, SubmitButton } from "@/components/operator/fields";

type State = { error?: string; joined?: boolean };

export function WaitlistForm({ action, current }: { action: (prev: State, formData: FormData) => Promise<State>; current: number | null }) {
  const [state, formAction] = useActionState(action, {});
  const id = useId();
  return (
    <form action={formAction} className="space-y-3" data-testid="waitlist-form">
      <FormError message={state.error} />
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor={`${id}-seats`} className="mb-1 block text-sm text-mist-300">
            Seats you need
          </label>
          <select id={`${id}-seats`} name="seats" defaultValue={current ?? 1} className="field w-28">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <SubmitButton pendingText="Saving…">{current ? "Update" : "Tell me when seats free up"}</SubmitButton>
      </div>
      {state.joined && (
        <p role="status" className="text-sm text-accent">
          You&apos;re on the waitlist. We&apos;ll email you if seats free up.
        </p>
      )}
    </form>
  );
}
