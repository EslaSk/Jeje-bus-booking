"use client";

import { useActionState, useId } from "react";
import { addTeamMember, removeTeamMember, setTeamRole, type TeamState } from "@/app/operator/team-actions";
import { FormError, SelectField, SubmitButton, TextField } from "./fields";

export function AddTeamMemberForm() {
  const [state, action] = useActionState<TeamState, FormData>(addTeamMember, {});
  const formId = useId();
  const e = state.fieldErrors ?? {};
  const v = state.values ?? {};
  return (
    <form action={action} noValidate className="space-y-4">
      <FormError message={state.error} />
      {state.done && (
        <div role="status" className="rounded-xl border border-accent/30 bg-accent/10 p-3 text-sm">
          <p>{state.done}</p>
          {state.tempPassword && (
            <p className="mt-2">
              Temporary password (shown once, give it to them in person):{" "}
              <span className="font-mono font-semibold text-accent" data-testid="temp-password">
                {state.tempPassword}
              </span>
            </p>
          )}
        </div>
      )}
      <div key={state.done ?? JSON.stringify(v)} className="grid gap-4 sm:grid-cols-3">
        <TextField formId={formId} name="fullName" label="Full name" autoComplete="off" defaultValue={state.done ? "" : v.fullName} error={e.fullName} />
        <TextField formId={formId} name="email" label="Work email" type="email" autoComplete="off" defaultValue={state.done ? "" : v.email} error={e.email} />
        <SelectField
          formId={formId}
          name="role"
          label="Role"
          placeholder="Choose a role"
          defaultValue={state.done ? "staff" : (v.role ?? "staff")}
          options={[
            { value: "staff", label: "Staff: trips and bookings" },
            { value: "owner", label: "Owner: everything, including money" },
          ]}
        />
      </div>
      <SubmitButton pendingText="Adding…">Add to team</SubmitButton>
    </form>
  );
}

export function TeamMemberActions({ userId, role, name }: { userId: string; role: "owner" | "staff"; name: string }) {
  const [state, change] = useActionState<TeamState>(() => setTeamRole(userId, role === "owner" ? "staff" : "owner"), {});
  const [removed, remove] = useActionState<TeamState>(() => removeTeamMember(userId), {});
  const message = state.error ?? removed.error;
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {message && <p className="w-full text-right text-xs text-danger">{message}</p>}
      <form action={change}>
        <SubmitButton pendingText="Saving…" className="btn-ghost px-3 py-1.5 text-xs">
          {role === "owner" ? "Make staff" : "Make owner"}
        </SubmitButton>
      </form>
      <form action={remove}>
        <button type="submit" className="px-2 py-1.5 text-xs text-mist-400 hover:text-danger" aria-label={`Remove ${name} from the team`}>
          Remove
        </button>
      </form>
    </div>
  );
}
