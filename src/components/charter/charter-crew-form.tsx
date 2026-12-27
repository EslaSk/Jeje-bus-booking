"use client";

import { useActionState } from "react";
import { assignCharter, setCharterStatus, type CharterActionState } from "@/app/operator/charter-actions";
import { SubmitButton } from "@/components/operator/fields";

type Option = { id: string; label: string };

export function CharterCrewForm({
  charterId,
  code,
  vehicles,
  drivers,
  current,
}: {
  charterId: string;
  code: string;
  vehicles: Option[];
  drivers: Option[];
  current: { vehicleId: string | null; driverId: string | null };
}) {
  const [state, action] = useActionState<CharterActionState, FormData>(assignCharter.bind(null, charterId), {});
  const id = (k: string) => `${k}-${charterId}`;
  return (
    <form action={action} className="flex flex-wrap items-end gap-2" aria-label={`Crew for ${code}`}>
      <div>
        <label htmlFor={id("vehicle")} className="mb-1 block text-xs text-mist-400">
          Vehicle
        </label>
        <select id={id("vehicle")} name="vehicleId" defaultValue={current.vehicleId ?? ""} className="field py-2 text-sm" required>
          <option value="" disabled>
            Choose
          </option>
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={id("driver")} className="mb-1 block text-xs text-mist-400">
          Driver
        </label>
        <select id={id("driver")} name="driverId" defaultValue={current.driverId ?? ""} className="field py-2 text-sm" required>
          <option value="" disabled>
            Choose
          </option>
          {drivers.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </select>
      </div>
      <SubmitButton pendingText="Saving…" className="btn-ghost px-3 py-2 text-sm">
        {current.vehicleId ? "Change crew" : "Assign crew"}
      </SubmitButton>
      {state.error && (
        <p role="alert" className="w-full text-xs text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}

export function CharterStatusButton({ charterId, status, label }: { charterId: string; status: "completed" | "cancelled"; label: string }) {
  const [state, action] = useActionState<CharterActionState, FormData>(setCharterStatus.bind(null, charterId, status), {});
  return (
    <form action={action} className="inline-flex flex-col items-end gap-1">
      <SubmitButton pendingText="Saving…" className={`btn-ghost px-3 py-2 text-sm ${status === "cancelled" ? "text-danger" : ""}`}>
        {label}
      </SubmitButton>
      {state.error && (
        <p role="alert" className="text-xs text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}
