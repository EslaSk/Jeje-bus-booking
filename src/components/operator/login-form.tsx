"use client";

import { useActionState, useId } from "react";
import { signIn } from "@/app/operator/actions";
import { FormError, SubmitButton, TextField } from "./fields";

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, formAction] = useActionState(signIn, {});
  const formId = useId();
  const e = state.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate className="space-y-4">
      {notice && !state.error && (
        <p role="status" className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-mist-300">
          {notice}
        </p>
      )}
      <FormError message={state.error} />
      {next && <input type="hidden" name="next" value={next} />}
      <div key={state.values?.email ?? ""} className="space-y-4">
        <TextField
          formId={formId}
          name="email"
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="username"
          defaultValue={state.values?.email}
          error={e.email}
          autoFocus
        />
        <TextField formId={formId} name="password" label="Password" type="password" autoComplete="current-password" error={e.password} />
      </div>
      <SubmitButton pendingText="Signing in…" className="btn-primary w-full">
        Sign in
      </SubmitButton>
    </form>
  );
}
