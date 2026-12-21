"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import type { FormState } from "@/app/operator/actions";
import type { OperatorVehicle, OperatorVehicleType } from "@/lib/operator/data";
import { CheckboxField, FormError, SelectField, SubmitButton, TextField } from "./fields";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  vehicleTypes: OperatorVehicleType[];
  vehicle?: OperatorVehicle;
  /** Trips using this vehicle; changing its type is then likely to be refused. */
  tripCount?: number;
};

export function VehicleForm({ action, vehicleTypes, vehicle, tripCount = 0 }: Props) {
  const [state, formAction] = useActionState(action, {});
  const formId = useId();
  const v = state.values;
  const e = state.fieldErrors ?? {};
  const toiletChecked = v ? v.hasToilet === "on" : vehicle?.hasToilet;

  return (
    <form action={formAction} noValidate className="space-y-4">
      <FormError message={state.error} />
      <div key={JSON.stringify(v ?? null)} className="grid gap-4 sm:grid-cols-2">
        <SelectField
          formId={formId}
          name="vehicleTypeId"
          label="Vehicle type"
          placeholder="Choose a type"
          defaultValue={v?.vehicleTypeId ?? vehicle?.vehicleType.id}
          options={vehicleTypes.map((t) => ({ value: t.id, label: `${t.name} (${t.seatCount} seats)` }))}
          error={e.vehicleTypeId}
          hint={tripCount > 0 ? "This vehicle has trips. A new type must still have every booked seat." : "Sets the seat map passengers see."}
          className="sm:col-span-2"
        />
        <TextField formId={formId} name="name" label="Name" placeholder="Coach 12" defaultValue={v?.name ?? vehicle?.name} error={e.name} autoComplete="off" />
        <TextField
          formId={formId}
          name="plateNumber"
          label="Plate number"
          placeholder="KJA-214HA"
          defaultValue={v?.plateNumber ?? vehicle?.plateNumber}
          error={e.plateNumber}
          hint="Saved in capitals; spaces become hyphens."
          autoComplete="off"
        />
        <div className="sm:col-span-2">
          <CheckboxField
            formId={formId}
            name="hasToilet"
            label="On-board toilet (long-distance coaches only)"
            defaultChecked={toiletChecked}
            error={e.hasToilet}
          />
        </div>
      </div>
      <div className="flex flex-wrap gap-3 pt-1">
        <SubmitButton pendingText="Saving…">{vehicle ? "Save changes" : "Add vehicle"}</SubmitButton>
        <Link href="/operator/vehicles" className="btn-ghost">
          Cancel
        </Link>
      </div>
    </form>
  );
}
