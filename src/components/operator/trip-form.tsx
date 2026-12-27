"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import type { FormState } from "@/app/operator/actions";
import type { OperatorDriver, OperatorRoute, OperatorVehicle } from "@/lib/operator/data";
import { FormError, SelectField, SubmitButton, TextField } from "./fields";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  routes: OperatorRoute[];
  vehicles: OperatorVehicle[];
  /** Active drivers, plus the trip's current driver. */
  drivers: OperatorDriver[];
  /** Lagos date and time inputs, route, vehicle, and price for an existing trip or a preset. */
  initial?: { routeId?: string; vehicleId?: string; driverId?: string; date?: string; time?: string; pricePerSeatNgn?: number };
  editing?: boolean;
  /** Where Cancel goes. */
  backHref: string;
  /** Seats already sold or held: changing the vehicle must keep them. */
  bookedSeats?: number;
};

export function TripForm({ action, routes, vehicles, drivers, initial, editing = false, backHref, bookedSeats = 0 }: Props) {
  const [state, formAction] = useActionState(action, {});
  const formId = useId();
  const v = state.values;
  const e = state.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate className="space-y-4">
      <FormError message={state.error} />
      <div key={JSON.stringify(v ?? null)} className="grid gap-4 sm:grid-cols-2">
        <SelectField
          formId={formId}
          name="routeId"
          label="Route"
          placeholder="Choose a route"
          defaultValue={v?.routeId ?? initial?.routeId}
          options={routes.map((r) => ({ value: r.id, label: `${r.origin} → ${r.destination}` }))}
          error={e.routeId}
          className="sm:col-span-2"
        />
        <SelectField
          formId={formId}
          name="vehicleId"
          label="Vehicle"
          placeholder="Choose a vehicle"
          defaultValue={v?.vehicleId ?? initial?.vehicleId}
          options={vehicles.map((x) => ({ value: x.id, label: `${x.name} · ${x.plateNumber} · ${x.vehicleType.name}` }))}
          error={e.vehicleId}
          hint={bookedSeats > 0 ? `${bookedSeats} seat${bookedSeats === 1 ? " is" : "s are"} booked or held. A new vehicle must have the same seats.` : undefined}
          className="sm:col-span-2"
        />
        <SelectField
          formId={formId}
          name="driverId"
          label="Driver"
          placeholder="No driver yet"
          allowEmpty
          defaultValue={v?.driverId ?? initial?.driverId}
          options={drivers.map((d) => ({ value: d.id, label: `${d.fullName} · ${d.yearsDriving} yrs` }))}
          error={e.driverId}
          hint="Checked against the rest and driving-time rules in Settings."
          className="sm:col-span-2"
        />
        <TextField formId={formId} name="date" label="Departure date" type="date" defaultValue={v?.date ?? initial?.date} error={e.date} />
        <TextField
          formId={formId}
          name="time"
          label="Departure time (Lagos)"
          type="time"
          defaultValue={v?.time ?? initial?.time}
          error={e.time}
          hint="West Africa Time (Lagos)."
        />
        <TextField
          formId={formId}
          name="pricePerSeatNgn"
          label="Price per seat (₦)"
          inputMode="numeric"
          placeholder="18500"
          defaultValue={v?.pricePerSeatNgn ?? initial?.pricePerSeatNgn}
          error={e.pricePerSeatNgn}
          hint={editing ? "Whole naira. Paid bookings keep the price they paid." : "Whole naira, no kobo."}
          autoComplete="off"
        />
      </div>
      <div className="flex flex-wrap gap-3 pt-1">
        <SubmitButton pendingText="Saving…">{editing ? "Save changes" : "Add trip"}</SubmitButton>
        <Link href={backHref} className="btn-ghost">
          Cancel
        </Link>
      </div>
    </form>
  );
}
