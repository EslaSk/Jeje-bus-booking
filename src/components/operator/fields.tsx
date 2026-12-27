"use client";

import { useFormStatus } from "react-dom";
import { AlertIcon } from "@/components/icons";

/**
 * Form pieces for the operator console. Plain HTML forms submitted to server
 * actions with useActionState, so they work before JavaScript loads too.
 * Inputs use `defaultValue` keyed on the server's echo, so a failed save keeps
 * what the operator typed.
 */

const LABEL = "pointer-events-none absolute top-2 left-3.5 text-[0.68rem] font-medium tracking-wider text-mist-400 uppercase";

type Base = { name: string; label: string; error?: string; hint?: string; formId: string };

function Message({ id, error, hint }: { id: string; error?: string; hint?: string }) {
  if (error)
    return (
      <p id={`${id}-error`} className="mt-1.5 text-sm text-danger">
        {error}
      </p>
    );
  if (hint)
    return (
      <p id={`${id}-hint`} className="mt-1.5 text-xs text-mist-500">
        {hint}
      </p>
    );
  return null;
}

const describedBy = (id: string, error?: string, hint?: string) => (error ? `${id}-error` : hint ? `${id}-hint` : undefined);

export function TextField({
  name,
  label,
  error,
  hint,
  formId,
  defaultValue,
  className = "",
  ...input
}: Base & { defaultValue?: string | number; className?: string } & Pick<
    React.InputHTMLAttributes<HTMLInputElement>,
    "type" | "inputMode" | "autoComplete" | "placeholder" | "required" | "min" | "max" | "maxLength" | "autoFocus"
  >) {
  const id = `${formId}-${name}`;
  return (
    <div className={className}>
      <div className="relative">
        <label htmlFor={id} className={LABEL}>
          {label}
        </label>
        <input
          id={id}
          name={name}
          defaultValue={defaultValue}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          className={`field placeholder:text-mist-500/70 ${error ? "border-danger/60" : ""}`}
          {...input}
        />
      </div>
      <Message id={id} error={error} hint={hint} />
    </div>
  );
}

export function SelectField({
  name,
  label,
  error,
  hint,
  formId,
  defaultValue,
  options,
  placeholder,
  allowEmpty = false,
  className = "",
}: Base & {
  defaultValue?: string;
  options: { value: string; label: string }[];
  placeholder: string;
  /** The placeholder can be chosen, for optional fields. */
  allowEmpty?: boolean;
  className?: string;
}) {
  const id = `${formId}-${name}`;
  return (
    <div className={className}>
      <div className="relative">
        <label htmlFor={id} className={LABEL}>
          {label}
        </label>
        <select
          id={id}
          name={name}
          defaultValue={defaultValue ?? ""}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          className={`field pr-9 ${error ? "border-danger/60" : ""}`}
        >
          <option value="" disabled={!allowEmpty}>
            {placeholder}
          </option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-mist-500" aria-hidden="true">
          ▾
        </span>
      </div>
      <Message id={id} error={error} hint={hint} />
    </div>
  );
}

export function TextAreaField({
  name,
  label,
  error,
  hint,
  formId,
  defaultValue,
  rows = 5,
  maxLength,
  placeholder,
  className = "",
}: Base & { defaultValue?: string; rows?: number; maxLength?: number; placeholder?: string; className?: string }) {
  const id = `${formId}-${name}`;
  return (
    <div className={className}>
      <div className="relative">
        <label htmlFor={id} className={LABEL}>
          {label}
        </label>
        <textarea
          id={id}
          name={name}
          rows={rows}
          maxLength={maxLength}
          placeholder={placeholder}
          defaultValue={defaultValue}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          className={`field min-h-28 resize-y pt-7 placeholder:text-mist-500/70 ${error ? "border-danger/60" : ""}`}
        />
      </div>
      <Message id={id} error={error} hint={hint} />
    </div>
  );
}

export function CheckboxField({ name, label, error, hint, formId, defaultChecked }: Base & { defaultChecked?: boolean }) {
  const id = `${formId}-${name}`;
  return (
    <div>
      <label htmlFor={id} className="flex cursor-pointer items-center gap-3 rounded-2xl border border-white/10 px-4 py-3 text-sm">
        <input
          id={id}
          name={name}
          type="checkbox"
          defaultChecked={defaultChecked}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          className="size-4 accent-[var(--color-accent)]"
        />
        {label}
      </label>
      <Message id={id} error={error} hint={hint} />
    </div>
  );
}

export function FormError({ message }: { message?: string }) {
  return (
    <div role="alert" aria-live="assertive">
      {message && (
        <p className="flex items-start gap-2 rounded-2xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-mist-100">
          <AlertIcon className="mt-0.5 size-4 shrink-0 text-danger" />
          {message}
        </p>
      )}
    </div>
  );
}

export function SubmitButton({ children, pendingText, className = "btn-primary" }: { children: React.ReactNode; pendingText: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-disabled={pending}>
      {pending ? pendingText : children}
    </button>
  );
}
