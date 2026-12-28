"use client";

import { useActionState, useId, useState } from "react";
import { FormError, SubmitButton } from "@/components/operator/fields";

type State = { error?: string; saved?: boolean };

const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

/** 1 to 5 stars as a radio group (keyboard: arrow keys), plus an optional comment. */
export function RatingForm({
  action,
  initial,
  signedAs,
  visibility,
}: {
  action: (prev: State, formData: FormData) => Promise<State>;
  initial: { stars: number; comment: string | null } | null;
  /** How the review is signed if published, e.g. "Ada O.". */
  signedAs: string;
  visibility: { isPublic: boolean; hidden: boolean; reply: string | null } | null;
}) {
  const [state, formAction] = useActionState(action, {});
  const id = useId();
  const [stars, setStars] = useState(initial?.stars ?? 0);
  const [hover, setHover] = useState(0);

  return (
    <form action={formAction} className="space-y-3" data-testid="rating-form">
      <FormError message={state.error} />
      <fieldset>
        <legend className="mb-2 text-sm text-mist-300">How was your trip?</legend>
        <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => {
            const lit = n <= (hover || stars);
            return (
              <label key={n} className="cursor-pointer" onMouseEnter={() => setHover(n)}>
                <input
                  type="radio"
                  name="stars"
                  value={n}
                  checked={stars === n}
                  onChange={() => setStars(n)}
                  className="peer sr-only"
                  aria-label={`${n} ${n === 1 ? "star" : "stars"}, ${WORDS[n]}`}
                />
                <span
                  aria-hidden="true"
                  className={`block rounded-md px-0.5 text-3xl leading-none transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-accent ${lit ? "text-accent" : "text-mist-500/50"}`}
                >
                  ★
                </span>
              </label>
            );
          })}
          <span className="ml-2 self-center text-sm text-mist-400">{WORDS[hover || stars]}</span>
        </div>
      </fieldset>
      <div className="relative">
        <label htmlFor={`${id}-comment`} className="sr-only">
          Comment (optional)
        </label>
        <textarea
          id={`${id}-comment`}
          name="comment"
          rows={2}
          maxLength={500}
          defaultValue={initial?.comment ?? ""}
          placeholder="Anything we should know? (optional)"
          className="field resize-y"
        />
      </div>
      <label className="flex items-start gap-2.5 text-sm text-mist-300">
        <input type="checkbox" name="public" defaultChecked={visibility?.isPublic ?? false} className="mt-0.5 size-4 accent-accent" />
        <span>
          Show publicly on the{" "}
          <a href="/reviews" className="text-accent underline-offset-4 hover:underline">
            reviews page
          </a>{" "}
          as <strong className="font-semibold text-mist-100">{signedAs}</strong>. Your stars count towards the average either way.
        </span>
      </label>
      {visibility?.hidden && <p className="text-xs text-mist-400">This review is not shown publicly because it broke our review guidelines.</p>}
      {visibility?.reply && (
        <p className="rounded-2xl border border-white/10 p-3 text-sm">
          <span className="block text-xs text-mist-400">Reply from Jeje</span>
          {visibility.reply}
        </p>
      )}
      <div className="flex items-center gap-3">
        <SubmitButton pendingText="Saving…" className="btn-primary px-4 py-2 text-sm">
          {initial ? "Update rating" : "Send rating"}
        </SubmitButton>
        {state.saved && (
          <p role="status" className="text-sm text-accent">
            Thank you for rating your trip.
          </p>
        )}
      </div>
    </form>
  );
}
