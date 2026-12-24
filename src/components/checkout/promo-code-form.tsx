"use client";

import { useActionState, useId } from "react";
import { applyPromoCode, type PromoState } from "@/app/book/actions";
import { SubmitButton } from "@/components/operator/fields";

/** "Have a promo code?" on the payment page. The server checks the code and the page re-prices. */
export function PromoCodeForm({ reference, applied }: { reference: string; applied: { code: string; percent: number } | null }) {
  const [state, action] = useActionState<PromoState, FormData>(applyPromoCode.bind(null, reference), {});
  const id = useId();

  if (applied) {
    return (
      <form action={action} className="flex items-center justify-between gap-3 rounded-xl border border-accent/30 bg-accent/5 px-4 py-3 text-sm">
        <p role="status">
          Promo <span className="font-mono font-semibold text-accent" data-testid="promo-applied">{applied.code}</span> applied ({applied.percent}% off)
        </p>
        <input type="hidden" name="intent" value="remove" />
        <SubmitButton pendingText="Removing…" className="btn-ghost px-3 py-1.5 text-xs">
          Remove
        </SubmitButton>
      </form>
    );
  }

  return (
    <form action={action} noValidate className="space-y-2" aria-label="Promo code">
      <label htmlFor={`${id}-code`} className="text-sm font-medium">
        Have a promo code?
      </label>
      <div className="flex gap-2">
        <input
          id={`${id}-code`}
          name="code"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={24}
          placeholder="e.g. DETTY2026"
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? `${id}-error` : `${id}-hint`}
          className="field min-w-0 flex-1 uppercase"
        />
        <SubmitButton pendingText="Checking…" className="btn-ghost shrink-0 px-4 py-2 text-sm">
          Apply
        </SubmitButton>
      </div>
      {state.error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : (
        <p id={`${id}-hint`} className="text-xs text-mist-400">
          Codes add to your loyalty discount, up to 20% off in total. One use per passenger.
        </p>
      )}
    </form>
  );
}
