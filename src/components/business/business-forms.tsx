"use client";

import { useActionState } from "react";
import { createCompany, type CompanyFormState, type SimpleState } from "@/app/business/actions";
import { FormError, SubmitButton, TextField } from "@/components/operator/fields";

export function CompanyForm({ defaultEmail }: { defaultEmail: string }) {
  const [state, action] = useActionState<CompanyFormState, FormData>(createCompany, {});
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  const f = "company";
  return (
    <form action={action} className="space-y-4" data-testid="company-form" noValidate>
      <FormError message={state.error} />
      <TextField formId={f} name="name" label="Company name" autoComplete="organization" defaultValue={v.name} error={e.name} maxLength={120} required />
      <TextField formId={f} name="rcNumber" label="CAC number (optional)" defaultValue={v.rcNumber} error={e.rcNumber} hint="RC, BN or IT number. We check the format only." maxLength={14} />
      <TextField
        formId={f}
        name="billingEmail"
        label="Email for receipts and reports"
        type="email"
        autoComplete="email"
        defaultValue={v.billingEmail ?? defaultEmail}
        error={e.billingEmail}
        maxLength={200}
        required
      />
      <SubmitButton pendingText="Setting up…">Create company account</SubmitButton>
    </form>
  );
}

/** A one-button form for a server action that takes no input. */
export function ActionButton({
  action,
  children,
  pendingText,
  className = "btn-ghost",
  confirm,
}: {
  action: () => Promise<SimpleState | void>;
  children: React.ReactNode;
  pendingText: string;
  className?: string;
  confirm?: string;
}) {
  const [state, run] = useActionState<SimpleState, FormData>(async () => (await action()) ?? {}, {});
  return (
    <form
      action={run}
      className="inline-flex flex-col items-start gap-1"
      onSubmit={(ev) => {
        if (confirm && !window.confirm(confirm)) ev.preventDefault();
      }}
    >
      <SubmitButton pendingText={pendingText} className={className}>
        {children}
      </SubmitButton>
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}
