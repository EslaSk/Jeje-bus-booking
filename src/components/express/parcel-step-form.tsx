"use client";

import { useActionState } from "react";
import { advanceParcel, type AdvanceParcelState } from "@/app/operator/parcel-actions";
import { SubmitButton } from "@/components/operator/fields";
import type { ParcelStatus } from "@/lib/express/parcels";

export function ParcelStepForm({ parcelId, code, status, action: label }: { parcelId: string; code: string; status: ParcelStatus; action: string }) {
  const [state, action] = useActionState<AdvanceParcelState, FormData>(advanceParcel.bind(null, parcelId, status), {});
  const id = `collect-${parcelId}`;
  return (
    <form action={action} className="flex flex-wrap items-center justify-end gap-2" aria-label={`${label}: ${code}`}>
      {status === "collected" && (
        <>
          <label htmlFor={id} className="sr-only">
            Collection code for {code}
          </label>
          <input id={id} name="collectionCode" inputMode="numeric" maxLength={4} placeholder="Code" autoComplete="off" className="field w-24 py-2 text-center font-mono tracking-widest" required />
        </>
      )}
      <SubmitButton pendingText="Saving…" className="btn-ghost px-3 py-2 text-sm">
        {label}
      </SubmitButton>
      {state.error && (
        <p role="alert" className="w-full text-right text-xs text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}
