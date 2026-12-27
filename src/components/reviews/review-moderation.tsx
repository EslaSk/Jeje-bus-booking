"use client";

import { useActionState } from "react";
import { replyToReview, type ReplyState, setReviewHidden } from "@/app/operator/review-actions";
import { FormError, SubmitButton } from "@/components/operator/fields";

export function ReplyForm({ bookingId, reply }: { bookingId: string; reply: string | null }) {
  const [state, action] = useActionState<ReplyState, FormData>(replyToReview.bind(null, bookingId), {});
  return (
    <form action={action} className="space-y-2">
      <FormError message={state.error} />
      <label htmlFor={`reply-${bookingId}`} className="sr-only">
        Public reply
      </label>
      <textarea
        id={`reply-${bookingId}`}
        name="reply"
        rows={2}
        maxLength={500}
        defaultValue={reply ?? ""}
        placeholder="Reply publicly as Jeje (leave empty to remove the reply)"
        className="field resize-y text-sm"
      />
      <div className="flex items-center gap-3">
        <SubmitButton pendingText="Saving…" className="btn-ghost px-3 py-1.5 text-sm">
          {reply ? "Update reply" : "Post reply"}
        </SubmitButton>
        {state.saved && (
          <p role="status" className="text-sm text-accent">
            Saved.
          </p>
        )}
      </div>
    </form>
  );
}

export function HideButton({ bookingId, hidden }: { bookingId: string; hidden: boolean }) {
  const [state, action] = useActionState<{ error?: string }, FormData>(async () => setReviewHidden(bookingId, !hidden), {});
  return (
    <form action={action} className="inline-flex flex-col items-end gap-1">
      <SubmitButton pendingText="…" className={`btn-ghost px-3 py-1.5 text-sm ${hidden ? "" : "text-danger"}`}>
        {hidden ? "Show again" : "Hide from public"}
      </SubmitButton>
      {state.error && <p className="text-xs text-danger">{state.error}</p>}
    </form>
  );
}
