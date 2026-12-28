"use client";

import Link from "next/link";
import { useActionState, useId, useState } from "react";
import { saveProfile, type AuthFormState } from "@/app/account/actions";
import { FormError, SubmitButton, TextField } from "@/components/operator/fields";
import { formatNigerianPhone } from "@/lib/passenger";

type Props = {
  next?: string;
  /** First time: the identity number is asked for. Later: only name and phone can change. */
  mode: "create" | "edit";
  initial: { fullName: string; phone?: string; referralCode?: string };
  /** Edit mode: what is on file, already masked. */
  identityOnFile?: string;
  /** Signed up with Google: they haven't agreed to the terms yet. */
  askTerms?: boolean;
};

export function ProfileForm({ next, mode, initial, identityOnFile, askTerms = false }: Props) {
  const [state, action] = useActionState<AuthFormState, FormData>(saveProfile, {});
  const formId = useId();
  const e = state.fieldErrors ?? {};
  const v = state.values ?? {};
  const [nationality, setNationality] = useState<string>(v.nationality ?? "nigerian");

  return (
    <form action={action} noValidate className="space-y-5">
      <FormError message={state.error} />
      {next && <input type="hidden" name="next" value={next} />}

      <div key={`${v.fullName ?? ""}|${v.phone ?? ""}`} className="space-y-4">
        <TextField formId={formId} name="fullName" label="Full name" autoComplete="name" defaultValue={v.fullName ?? initial.fullName} error={e.fullName} />
        <TextField
          formId={formId}
          name="phone"
          label="Phone (+234)"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="0803 123 4567"
          defaultValue={v.phone ?? (initial.phone ? formatNigerianPhone(initial.phone) : "")}
          error={e.phone}
        />
      </div>

      {mode === "create" ? (
        <fieldset className="space-y-4">
          <legend className="text-sm font-medium text-mist-200">Are you Nigerian?</legend>
          <div className="grid grid-cols-2 gap-2" role="radiogroup">
            {[
              { value: "nigerian", label: "Yes, Nigerian" },
              { value: "foreign", label: "No, another country" },
            ].map((o) => (
              <label
                key={o.value}
                className="flex cursor-pointer items-center gap-2 rounded-2xl border border-white/10 px-4 py-3 text-sm has-[:checked]:border-accent/70 has-[:checked]:bg-accent/10"
              >
                <input
                  type="radio"
                  name="nationality"
                  value={o.value}
                  checked={nationality === o.value}
                  onChange={() => setNationality(o.value)}
                  className="size-4 accent-[var(--color-accent)]"
                />
                {o.label}
              </label>
            ))}
          </div>
          {e.nationality && <p className="text-sm text-danger">{e.nationality}</p>}

          {nationality === "nigerian" ? (
            <TextField
              formId={formId}
              name="nin"
              label="NIN (National Identification Number)"
              inputMode="numeric"
              autoComplete="off"
              placeholder="11 digits"
              maxLength={14}
              error={e.nin}
              hint="We only check that it's 11 digits. It's never shown in full or printed on tickets."
            />
          ) : (
            <div key={v.passportCountry ?? ""} className="space-y-4">
              <TextField
                formId={formId}
                name="passportNumber"
                label="Passport number"
                autoComplete="off"
                maxLength={16}
                error={e.passportNumber}
                hint="As printed on your passport. It's never shown in full or printed on tickets."
              />
              <TextField
                formId={formId}
                name="passportCountry"
                label="Issuing country"
                autoComplete="country-name"
                defaultValue={v.passportCountry}
                error={e.passportCountry}
              />
            </div>
          )}
          <TextField
            key={`ref|${v.referralCode ?? ""}`}
            formId={formId}
            name="referralCode"
            label="Friend's referral code (optional)"
            autoComplete="off"
            maxLength={8}
            placeholder="6 letters and numbers"
            defaultValue={v.referralCode ?? initial.referralCode}
            error={e.referralCode}
            hint="Invited by a friend? Their code gives them a free upgrade after your first trip."
          />
          <p className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs text-mist-400">
            Why we ask: travel operators in Nigeria keep an identity record for each passenger. Your number is stored securely,
            only you can see it, and it can&apos;t be changed later without contacting support.
          </p>
        </fieldset>
      ) : (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm">
          <p className="text-xs tracking-wider text-mist-500 uppercase">Identity on file</p>
          <p className="mt-1 font-mono text-mist-200">{identityOnFile}</p>
          <p className="mt-1 text-xs text-mist-500">To change it, contact Jeje support.</p>
        </div>
      )}

      {askTerms && (
        <div>
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-white/10 px-4 py-3 text-sm">
            <input type="checkbox" name="agreeTerms" className="mt-0.5 size-4 accent-accent" aria-invalid={e.agreeTerms ? true : undefined} />
            <span>
              I have read and agree to the{" "}
              <Link href="/terms" target="_blank" className="text-accent underline-offset-4 hover:underline">
                Terms and Conditions
              </Link>{" "}
              and the{" "}
              <Link href="/privacy" target="_blank" className="text-accent underline-offset-4 hover:underline">
                Privacy Policy
              </Link>
              .
            </span>
          </label>
          {e.agreeTerms && <p className="mt-1.5 text-sm text-danger">{e.agreeTerms}</p>}
        </div>
      )}

      <SubmitButton pendingText="Saving…" className="btn-primary w-full">
        {mode === "create" ? "Save and continue" : "Save changes"}
      </SubmitButton>
    </form>
  );
}
