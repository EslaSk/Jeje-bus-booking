"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import {
  registerPassenger,
  requestPasswordReset,
  signInPassenger,
  updatePassword,
  type AuthFormState,
} from "@/app/account/actions";
import { CheckIcon } from "@/components/icons";
import { TermsDialog } from "@/components/legal/terms-dialog";
import { FormError, SubmitButton, TextField } from "@/components/operator/fields";
import { createClient } from "@/lib/supabase/client";
import { AUTH_CALLBACK, withNext } from "@/lib/auth/paths";

/**
 * Passenger sign-in forms. Plain forms posted to server actions, so they work
 * before JavaScript loads. Passwords are never echoed back into the page.
 */

function Done({ message }: { message: string }) {
  return (
    <div role="status" className="flex items-start gap-3 rounded-2xl border border-accent/30 bg-accent/10 p-4 text-sm text-mist-100">
      <CheckIcon className="mt-0.5 size-5 shrink-0 text-accent" />
      <p>{message}</p>
    </div>
  );
}

export function SignInForm({ next }: { next?: string }) {
  const [state, action] = useActionState<AuthFormState, FormData>(signInPassenger, {});
  const formId = useId();
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} noValidate className="space-y-4">
      <FormError message={state.error} />
      {next && <input type="hidden" name="next" value={next} />}
      <div key={state.values?.email ?? ""} className="space-y-4">
        <TextField formId={formId} name="email" label="Email" type="email" inputMode="email" autoComplete="email" defaultValue={state.values?.email} error={e.email} />
        <TextField formId={formId} name="password" label="Password" type="password" autoComplete="current-password" error={e.password} />
      </div>
      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-sm text-mist-400 underline-offset-4 hover:text-accent hover:underline">
          Forgot password?
        </Link>
      </div>
      <SubmitButton pendingText="Signing in…" className="btn-primary w-full">
        Sign in
      </SubmitButton>
    </form>
  );
}

export function RegisterForm({ next, referralCode }: { next?: string; referralCode?: string }) {
  const [state, action] = useActionState<AuthFormState, FormData>(registerPassenger, {});
  const formId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [agreed, setAgreed] = useState(false);
  const [agreeError, setAgreeError] = useState<string | undefined>();
  const e = state.fieldErrors ?? {};

  // The server answered with something to fix: close the pop-up so the message shows.
  useEffect(() => {
    if (state.fieldErrors || state.error) dialogRef.current?.close();
  }, [state]);

  if (state.done) return <Done message={state.done} />;
  return (
    <form
      action={action}
      noValidate
      className="space-y-4"
      data-testid="register-form"
      onSubmit={(ev) => {
        // From the pop-up: only go ahead once the box is ticked (the server checks again).
        if (dialogRef.current?.open && !agreed) {
          ev.preventDefault();
          setAgreeError("Tick the box to agree before creating your account.");
        }
      }}
    >
      <FormError message={state.error} />
      {next && <input type="hidden" name="next" value={next} />}
      {referralCode && <input type="hidden" name="ref" value={referralCode} />}
      <div key={`${state.values?.email ?? ""}|${state.values?.fullName ?? ""}`} className="space-y-4">
        <TextField formId={formId} name="fullName" label="Full name" autoComplete="name" defaultValue={state.values?.fullName} error={e.fullName} />
        <TextField formId={formId} name="email" label="Email" type="email" inputMode="email" autoComplete="email" defaultValue={state.values?.email} error={e.email} />
        <TextField
          formId={formId}
          name="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          error={e.password}
          hint="At least 8 characters."
        />
      </div>
      {e.agree && !e.fullName && !e.email && !e.password && <p className="text-sm text-danger">{e.agree}</p>}
      <button
        type="button"
        className="btn-primary w-full"
        onClick={(ev) => {
          const form = ev.currentTarget.form!;
          const data = new FormData(form);
          const looksComplete =
            String(data.get("fullName") ?? "").trim().length >= 2 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(data.get("email") ?? "").trim()) && String(data.get("password") ?? "").length >= 8;
          // Details missing or wrong: let the server say exactly what. Otherwise show the terms.
          if (!looksComplete) form.requestSubmit();
          else {
            setAgreeError(undefined);
            dialogRef.current?.showModal();
          }
        }}
      >
        Create account
      </button>
      <p className="text-center text-xs text-mist-500">
        You&apos;ll be asked to agree to our{" "}
        <Link href="/terms" className="underline-offset-4 hover:underline" target="_blank">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline-offset-4 hover:underline" target="_blank">
          Privacy Policy
        </Link>
        . Next we&apos;ll ask for your phone number and your NIN (or passport number if you aren&apos;t Nigerian).
      </p>
      <TermsDialog
        ref={dialogRef}
        agreed={agreed}
        onAgreedChange={(v) => {
          setAgreed(v);
          if (v) setAgreeError(undefined);
        }}
        error={agreeError ?? e.agree}
        submitLabel={
          <SubmitButton pendingText="Creating account…" className="btn-primary text-sm">
            I agree, create account
          </SubmitButton>
        }
      />
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState<AuthFormState, FormData>(requestPasswordReset, {});
  const formId = useId();
  if (state.done) return <Done message={state.done} />;
  return (
    <form action={action} noValidate className="space-y-4">
      <FormError message={state.error} />
      <TextField
        key={state.values?.email ?? ""}
        formId={formId}
        name="email"
        label="Email"
        type="email"
        inputMode="email"
        autoComplete="email"
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <SubmitButton pendingText="Sending…" className="btn-primary w-full">
        Email me a reset link
      </SubmitButton>
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action] = useActionState<AuthFormState, FormData>(updatePassword, {});
  const formId = useId();
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} noValidate className="space-y-4">
      <FormError message={state.error} />
      <TextField formId={formId} name="password" label="New password" type="password" autoComplete="new-password" error={e.password} hint="At least 8 characters." />
      <TextField formId={formId} name="confirm" label="Type it again" type="password" autoComplete="new-password" error={e.confirm} />
      <SubmitButton pendingText="Saving…" className="btn-primary w-full">
        Save new password
      </SubmitButton>
    </form>
  );
}

type Provider = "google" | "apple";

/**
 * Google and Apple sign-in. Each button only appears once its provider is set
 * up in Supabase and switched on with NEXT_PUBLIC_AUTH_GOOGLE=on or
 * NEXT_PUBLIC_AUTH_APPLE=on (Apple also needs a paid Apple developer account).
 */
export function SocialButtons({ next, providers }: { next?: string; providers: Provider[] }) {
  const [pending, setPending] = useState<Provider | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (providers.length === 0) return null;

  async function start(provider: Provider) {
    setPending(provider);
    setError(null);
    const { error } = await createClient().auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}${withNext(AUTH_CALLBACK, next)}` },
    });
    if (error) {
      setPending(null);
      setError(`${provider === "google" ? "Google" : "Apple"} sign-in isn't available just now. Use your email instead.`);
    }
  }

  return (
    <div className="space-y-3">
      {providers.includes("google") && (
        <button type="button" onClick={() => start("google")} disabled={pending !== null} className="btn-ghost w-full justify-center py-2.5">
          <GoogleMark className="size-4" />
          {pending === "google" ? "Opening Google…" : "Continue with Google"}
        </button>
      )}
      {providers.includes("apple") && (
        <button type="button" onClick={() => start("apple")} disabled={pending !== null} className="btn-ghost w-full justify-center py-2.5">
          <AppleMark className="size-4" />
          {pending === "apple" ? "Opening Apple…" : "Continue with Apple"}
        </button>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex items-center gap-3 text-xs text-mist-500" aria-hidden="true">
        <span className="h-px flex-1 bg-white/10" />
        or with email
        <span className="h-px flex-1 bg-white/10" />
      </div>
    </div>
  );
}

function GoogleMark(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.8-5.5 3.8-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12Z" />
    </svg>
  );
}

function AppleMark(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" {...props}>
      <path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.2 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8-.1 0-2.5-1-2.5-3.9ZM14 5.4c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1.1.1 2.1-.6 2.8-1.4Z" />
    </svg>
  );
}
