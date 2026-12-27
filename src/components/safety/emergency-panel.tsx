"use client";

import { useActionState, useRef, useState } from "react";
import { raiseAlert, type AlertState } from "@/app/bookings/safety-actions";
import { AlertIcon, PhoneIcon } from "@/components/icons";
import { SubmitButton } from "@/components/operator/fields";

/**
 * The help button. 112 comes first and always works; telling Jeje comes
 * second. Location is only sent if the passenger ticks the box.
 */
export function EmergencyPanel({ reference, careTel, careDisplay }: { reference: string; careTel: string; careDisplay: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState<AlertState, FormData>(raiseAlert.bind(null, reference), {});
  const [locating, setLocating] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const latRef = useRef<HTMLInputElement>(null);
  const lngRef = useRef<HTMLInputElement>(null);

  return (
    <section className="no-print card space-y-3 border-danger/30 p-5 sm:p-6" aria-labelledby="help-now-title" data-testid="emergency">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="help-now-title" className="flex items-center gap-2 font-display text-lg font-semibold">
          <AlertIcon className="size-5 text-danger" /> Safety
        </h2>
        <button type="button" className="btn-ghost border-danger/50 px-4 py-2 text-sm text-danger" aria-expanded={open} aria-controls="help-now" onClick={() => setOpen((o) => !o)}>
          {open ? "Close" : "I need help"}
        </button>
      </div>
      {open && (
        <div id="help-now" className="space-y-4">
          <a href="tel:112" className="flex items-center justify-center gap-2 rounded-2xl bg-danger px-4 py-4 text-lg font-semibold text-ink-950" data-testid="call-112">
            <PhoneIcon className="size-5" /> Call 112 (emergency)
          </a>
          <div className="grid gap-2 sm:grid-cols-2">
            <a href="tel:122" className="btn-ghost justify-center px-4 py-3 text-sm">
              FRSC road emergencies: 122
            </a>
            <a href={careTel} className="btn-ghost justify-center px-4 py-3 text-sm">
              Call Jeje: {careDisplay}
            </a>
          </div>

          {state.sent ? (
            <p role="status" className="rounded-2xl border border-accent/30 bg-accent/10 px-4 py-3 text-sm" data-testid="alert-sent">
              The Jeje team has your alert and will call you. If you are in danger, call 112 now.
            </p>
          ) : (
            <form
              ref={formRef}
              action={action}
              className="space-y-3 border-t border-white/10 pt-4"
              onSubmit={(e) => {
                const share = (e.currentTarget.elements.namedItem("shareLocation") as HTMLInputElement | null)?.checked;
                if (!share || !navigator.geolocation || latRef.current?.value) return;
                // Get the position first, then submit with it (or without it if refused).
                e.preventDefault();
                setLocating(true);
                navigator.geolocation.getCurrentPosition(
                  (p) => {
                    if (latRef.current && lngRef.current) {
                      latRef.current.value = String(p.coords.latitude);
                      lngRef.current.value = String(p.coords.longitude);
                    }
                    setLocating(false);
                    formRef.current?.requestSubmit();
                  },
                  () => {
                    if (latRef.current) latRef.current.value = "none";
                    setLocating(false);
                    formRef.current?.requestSubmit();
                  },
                  { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 },
                );
              }}
            >
              <p className="text-sm font-medium">Tell the Jeje team</p>
              <fieldset className="flex flex-wrap gap-2">
                <legend className="sr-only">What kind of help</legend>
                {[
                  ["emergency", "Emergency"],
                  ["concern", "Something feels wrong"],
                ].map(([v, l]) => (
                  <label key={v} className="flex cursor-pointer items-center gap-2 rounded-2xl border border-white/10 px-3 py-2 text-sm has-[:checked]:border-danger/60 has-[:checked]:bg-danger/10">
                    <input type="radio" name="kind" value={v} defaultChecked={v === "emergency"} className="accent-[var(--color-danger)]" />
                    {l}
                  </label>
                ))}
              </fieldset>
              <label htmlFor="alert-message" className="sr-only">
                What is happening?
              </label>
              <textarea id="alert-message" name="message" maxLength={500} placeholder="What is happening? (optional)" className="field min-h-20" />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="shareLocation" defaultChecked className="size-4 accent-[var(--color-accent)]" />
                Send my location
              </label>
              <input ref={latRef} type="hidden" name="lat" />
              <input ref={lngRef} type="hidden" name="lng" />
              {locating ? (
                <p className="text-sm text-mist-400" role="status">
                  Getting your location…
                </p>
              ) : (
                <SubmitButton pendingText="Sending…" className="btn-primary bg-none bg-danger px-4 py-2 text-sm text-ink-950">
                  Send alert to Jeje
                </SubmitButton>
              )}
              {state.error && (
                <p role="alert" className="text-sm text-danger">
                  {state.error}
                </p>
              )}
            </form>
          )}
        </div>
      )}
    </section>
  );
}
