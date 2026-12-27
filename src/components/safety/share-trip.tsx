"use client";

import { useActionState, useState } from "react";
import { createShare, revokeShare, type ShareState } from "@/app/bookings/safety-actions";
import { SubmitButton } from "@/components/operator/fields";
import { whatsappShare } from "@/lib/trip-live";

/** Make a link family can open without an account; copy it, send it on WhatsApp, or stop it. */
export function ShareTrip({ reference, existing, firstName, destination }: { reference: string; existing: { url: string; token: string } | null; firstName: string; destination: string }) {
  const [state, action] = useActionState<ShareState, FormData>(createShare.bind(null, reference), {});
  const [copied, setCopied] = useState(false);
  // A link stopped here stays hidden, even though the last "make a link" result still holds it.
  const [stopped, setStopped] = useState<string | null>(null);
  const latest = state.url ?? existing?.url ?? null;
  const url = latest && latest.split("/").pop() !== stopped ? latest : null;
  const token = url ? url.split("/").pop()! : null;

  return (
    <section className="no-print card space-y-3 p-5 sm:p-6" aria-labelledby="share-title" data-testid="share-trip">
      <h2 id="share-title" className="font-display text-lg font-semibold">
        Share my trip
      </h2>
      <p className="text-sm text-mist-400">
        Send family a link to follow the bus live: where it is, the plate, and when it should arrive. They see your first name only. The link stops 6
        hours after arrival.
      </p>
      {url ? (
        <div className="space-y-3">
          <label htmlFor="share-url" className="sr-only">
            Share link
          </label>
          <input id="share-url" readOnly value={url} className="field font-mono text-xs" onFocus={(e) => e.currentTarget.select()} data-testid="share-url" />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-primary px-4 py-2 text-sm"
              onClick={async () => {
                await navigator.clipboard?.writeText(url).catch(() => {});
                setCopied(true);
              }}
            >
              {copied ? "Copied" : "Copy link"}
            </button>
            <a href={whatsappShare(url, firstName, destination)} target="_blank" rel="noreferrer" className="btn-ghost px-4 py-2 text-sm">
              Send on WhatsApp
            </a>
            {token && (
              <form
                action={async () => {
                  await revokeShare(token);
                  setStopped(token);
                  setCopied(false);
                }}
              >
                <SubmitButton pendingText="Stopping…" className="btn-ghost px-4 py-2 text-sm text-danger">
                  Stop sharing
                </SubmitButton>
              </form>
            )}
          </div>
          <p className="sr-only" role="status" aria-live="polite">
            {copied ? "Link copied" : ""}
          </p>
        </div>
      ) : (
        <form action={action}>
          <SubmitButton pendingText="Making a link…" className="btn-primary px-4 py-2 text-sm">
            Make a share link
          </SubmitButton>
        </form>
      )}
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
    </section>
  );
}
