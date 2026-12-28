"use client";

import { forwardRef } from "react";
import { LegalDocument } from "@/components/legal/legal-document";
import { PRIVACY, TERMS, TERMS_EFFECTIVE } from "@/lib/legal";

/**
 * The pop-up shown when a passenger creates an account. It sits inside the
 * sign-up form, so its tick box is sent with the form. A native <dialog>
 * keeps keyboard focus inside and closes with Escape.
 */
export const TermsDialog = forwardRef<
  HTMLDialogElement,
  { error?: string; submitLabel: React.ReactNode; agreed: boolean; onAgreedChange: (agreed: boolean) => void }
>(function TermsDialog({ error, submitLabel, agreed, onAgreedChange }, ref) {
  return (
    <dialog
      ref={ref}
      aria-labelledby="terms-dialog-title"
      className="m-auto w-[min(40rem,calc(100vw-2rem))] rounded-3xl border border-white/10 bg-ink-900 p-0 text-mist-100 backdrop:bg-ink-950/80 backdrop:backdrop-blur-sm"
      data-testid="terms-dialog"
    >
      <div className="flex max-h-[85vh] flex-col">
        <header className="border-b border-white/10 px-5 py-4 sm:px-6">
          <h2 id="terms-dialog-title" className="font-display text-xl font-semibold">
            Terms and Privacy Policy
          </h2>
          <p className="text-xs text-mist-400">Effective {TERMS_EFFECTIVE}. Please read before creating your account.</p>
        </header>
        <div className="flex-1 space-y-8 overflow-y-auto px-5 py-5 sm:px-6" tabIndex={0} aria-label="Terms and Privacy Policy text">
          <div className="space-y-4">
            <p className="text-xs font-semibold tracking-wider text-accent uppercase">Terms and Conditions</p>
            <LegalDocument sections={TERMS} headingLevel={3} />
          </div>
          <div className="space-y-4">
            <p className="text-xs font-semibold tracking-wider text-accent uppercase">Privacy Policy</p>
            <LegalDocument sections={PRIVACY} headingLevel={3} />
          </div>
        </div>
        <footer className="space-y-3 border-t border-white/10 px-5 py-4 sm:px-6">
          <label className="flex cursor-pointer items-start gap-3 text-sm">
            <input
              type="checkbox"
              name="agree"
              checked={agreed}
              onChange={(e) => onAgreedChange(e.target.checked)}
              className="mt-0.5 size-4 accent-accent" aria-describedby={error ? "agree-error" : undefined} />
            <span>I have read and agree to the Terms and Conditions and the Privacy Policy.</span>
          </label>
          {error && (
            <p id="agree-error" className="text-sm text-danger">
              {error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="btn-ghost text-sm" onClick={(e) => (e.currentTarget.closest("dialog") as HTMLDialogElement | null)?.close()}>
              Back
            </button>
            {submitLabel}
          </div>
        </footer>
      </div>
    </dialog>
  );
});
