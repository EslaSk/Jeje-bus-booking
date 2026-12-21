"use client";

import { useActionState } from "react";
import { lookupBooking, type LookupState } from "@/app/book/actions";
import { AlertIcon, SearchIcon } from "@/components/icons";

/** Works without JavaScript too: it is a plain form posting to a server action. */
export function LookupForm({ initialReference }: { initialReference: string }) {
  const [state, action, pending] = useActionState<LookupState, FormData>(lookupBooking, {});

  return (
    <form action={action} className="space-y-4" aria-describedby={state.error ? "lookup-error" : undefined}>
      <div className="relative">
        <label
          htmlFor="lookup-reference"
          className="pointer-events-none absolute top-2 left-3.5 text-[0.68rem] font-medium tracking-wider text-mist-400 uppercase"
        >
          Booking reference
        </label>
        <input
          id="lookup-reference"
          name="reference"
          required
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="JJ-4KQ9TX"
          defaultValue={state.values?.reference ?? initialReference}
          className="field font-mono tracking-wider uppercase placeholder:text-mist-500/60"
        />
      </div>
      <div className="relative">
        <label
          htmlFor="lookup-contact"
          className="pointer-events-none absolute top-2 left-3.5 text-[0.68rem] font-medium tracking-wider text-mist-400 uppercase"
        >
          Email or phone
        </label>
        <input
          id="lookup-contact"
          name="contact"
          required
          autoComplete="email"
          placeholder="ada@example.com or 0803 123 4567"
          defaultValue={state.values?.contact ?? ""}
          className="field placeholder:text-mist-500/60"
        />
      </div>

      {state.error && (
        <p id="lookup-error" role="alert" className="flex items-start gap-2 text-sm text-danger">
          <AlertIcon className="mt-0.5 size-4 shrink-0" />
          {state.error}
        </p>
      )}

      <button type="submit" className="btn-primary h-12 w-full" disabled={pending}>
        <SearchIcon className="size-5" />
        {pending ? "Searching…" : "Find booking"}
      </button>
    </form>
  );
}
