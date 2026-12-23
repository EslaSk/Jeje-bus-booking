"use client";

import { useId, useState, useTransition } from "react";
import { savePassengerDetails } from "@/app/book/actions";
import { AlertIcon, CheckIcon } from "@/components/icons";
import {
  formatNigerianPhone,
  validatePassenger,
  type PassengerErrors,
  type PassengerField,
  type PassengerInput,
} from "@/lib/passenger";

type Traveller = { label: string; name: string; phone: string; email: string };

type Props = {
  initial: { name: string | null; phone: string | null; email: string | null };
  /** One-tap fills: the signed-in passenger and their saved travellers. */
  quickFill?: Traveller[];
  /** Used when the hold has no details yet (the signed-in passenger's own details). */
  prefill?: { name: string; phone: string; email: string };
};

type Status = { kind: "idle" } | { kind: "saved" } | { kind: "error"; message: string };

/**
 * Name, +234 phone, and email for the booking. Checks fields as you leave
 * them, then saves to the hold on the server (which checks them again).
 */
export function PassengerForm({ initial, quickFill = [], prefill }: Props) {
  const formId = useId();
  const [values, setValues] = useState<PassengerInput>(() => {
    const start = initial.name || initial.phone || initial.email ? initial : (prefill ?? initial);
    return {
      name: start.name ?? "",
      phone: start.phone ? formatNigerianPhone(start.phone) : "",
      email: start.email ?? "",
    };
  });
  const [touched, setTouched] = useState<Partial<Record<PassengerField, boolean>>>({});
  const [serverErrors, setServerErrors] = useState<PassengerErrors>({});
  const [status, setStatus] = useState<Status>(
    initial.name && initial.phone && initial.email ? { kind: "saved" } : { kind: "idle" },
  );
  const [saving, startSaving] = useTransition();

  const check = validatePassenger(values);
  const liveErrors: PassengerErrors = check.ok ? {} : check.errors;
  const errorFor = (field: PassengerField) => (touched[field] ? (serverErrors[field] ?? liveErrors[field]) : undefined);

  function update(field: PassengerField, value: string) {
    setValues((v) => ({ ...v, [field]: value }));
    setServerErrors((e) => ({ ...e, [field]: undefined }));
    if (status.kind !== "idle") setStatus({ kind: "idle" });
  }

  function fill(t: Traveller) {
    setValues({ name: t.name, phone: formatNigerianPhone(t.phone), email: t.email });
    setServerErrors({});
    setTouched({});
    if (status.kind !== "idle") setStatus({ kind: "idle" });
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched({ name: true, phone: true, email: true });
    if (!check.ok) {
      const first = (["name", "phone", "email"] as const).find((f) => check.errors[f]);
      if (first) document.getElementById(`${formId}-${first}`)?.focus();
      return;
    }
    startSaving(async () => {
      const result = await savePassengerDetails(check.value);
      if (result.ok) {
        setValues({ ...check.value, phone: formatNigerianPhone(check.value.phone) });
        setStatus({ kind: "saved" });
      } else if (result.reason === "invalid") {
        setServerErrors(result.errors);
      } else if (result.reason === "error") {
        setStatus({ kind: "error", message: "We couldn't save your details. Please try again." });
      }
      // "expired": the server refreshed the page, which now shows the expired state
    });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4" aria-describedby={`${formId}-help`}>
      <p id={`${formId}-help`} className="text-sm text-mist-400">
        This name goes on every ticket. We use the phone number and email only for this trip.
      </p>

      {quickFill.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" aria-label="Fill in from your account">
          <span className="text-xs text-mist-500">Who&apos;s travelling?</span>
          {quickFill.map((t) => (
            <button
              key={t.label + t.phone}
              type="button"
              onClick={() => fill(t)}
              className="rounded-full border border-white/10 px-3 py-1 text-sm text-mist-200 transition hover:border-accent/50 hover:text-accent"
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      <Field
        id={`${formId}-name`}
        label="Full name"
        autoComplete="name"
        value={values.name}
        error={errorFor("name")}
        onChange={(v) => update("name", v)}
        onBlur={() => setTouched((t) => ({ ...t, name: true }))}
      />
      <Field
        id={`${formId}-phone`}
        label="Phone (+234)"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="0803 123 4567"
        value={values.phone}
        error={errorFor("phone")}
        hint="Nigerian mobile number. We save it as +234."
        onChange={(v) => update("phone", v)}
        onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
      />
      <Field
        id={`${formId}-email`}
        label="Email"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="ada@example.com"
        value={values.email}
        error={errorFor("email")}
        onChange={(v) => update("email", v)}
        onBlur={() => setTouched((t) => ({ ...t, email: true }))}
      />

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? "Saving…" : status.kind === "saved" ? "Update details" : "Save details"}
        </button>
        <p role="status" className="text-sm">
          {status.kind === "saved" && !saving && (
            <span className="inline-flex items-center gap-1.5 text-accent">
              <CheckIcon className="size-4" /> Details saved to your tickets
            </span>
          )}
          {status.kind === "error" && (
            <span className="inline-flex items-center gap-1.5 text-danger">
              <AlertIcon className="size-4" /> {status.message}
            </span>
          )}
        </p>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  value,
  error,
  hint,
  onChange,
  onBlur,
  ...input
}: {
  id: string;
  label: string;
  value: string;
  error?: string;
  hint?: string;
  onChange: (value: string) => void;
  onBlur: () => void;
} & Pick<React.InputHTMLAttributes<HTMLInputElement>, "type" | "inputMode" | "autoComplete" | "placeholder">) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div>
      <div className="relative">
        <label
          htmlFor={id}
          className="pointer-events-none absolute top-2 left-3.5 text-[0.68rem] font-medium tracking-wider text-mist-400 uppercase"
        >
          {label}
        </label>
        <input
          id={id}
          name={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`field placeholder:text-mist-500/70 ${error ? "border-danger/60" : ""}`}
          {...input}
        />
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="mt-1.5 text-xs text-mist-500">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
