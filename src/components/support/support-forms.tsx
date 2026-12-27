"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { FormError, SelectField, SubmitButton, TextAreaField, TextField } from "@/components/operator/fields";
import { MAX_BODY, MAX_SUBJECT, SUPPORT_TOPICS, TOPIC_LABELS, type SupportTopic } from "@/lib/support/messages";

type State = { error?: string; fieldErrors?: Partial<Record<string, string>>; values?: Record<string, string>; sent?: number };
type Action = (prev: State, formData: FormData) => Promise<State>;

export function NewThreadForm({
  action,
  initial,
  bookings,
}: {
  action: Action;
  initial?: { topic?: SupportTopic; bookingReference?: string };
  /** The passenger's own bookings, newest first. */
  bookings: { reference: string; label: string }[];
}) {
  const [state, formAction] = useActionState(action, {});
  const formId = useId();
  const v = state.values;
  const e = state.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate className="space-y-4">
      <FormError message={state.error} />
      <div key={JSON.stringify(v ?? null)} className="grid gap-4 sm:grid-cols-2">
        <SelectField
          formId={formId}
          name="topic"
          label="What is it about?"
          placeholder="Choose a topic"
          defaultValue={v?.topic ?? initial?.topic}
          options={SUPPORT_TOPICS.map((t) => ({ value: t, label: TOPIC_LABELS[t] }))}
          error={e.topic}
        />
        <SelectField
          formId={formId}
          name="bookingReference"
          label="Booking (optional)"
          placeholder="Not about a booking"
          allowEmpty
          defaultValue={v?.bookingReference ?? initial?.bookingReference}
          options={bookings.map((b) => ({ value: b.reference, label: b.label }))}
          error={e.bookingReference}
        />
        <TextField
          formId={formId}
          name="subject"
          label="Title"
          placeholder="Left my bag on the bus"
          maxLength={MAX_SUBJECT}
          defaultValue={v?.subject}
          error={e.subject}
          autoComplete="off"
          className="sm:col-span-2"
        />
        <TextAreaField
          formId={formId}
          name="body"
          label="Message"
          maxLength={MAX_BODY}
          rows={6}
          defaultValue={v?.body}
          error={e.body}
          hint="For lost property: what it looks like, your seat, and when you noticed. Never send card details or passwords."
          className="sm:col-span-2"
        />
      </div>
      <SubmitButton pendingText="Sending…">Send message</SubmitButton>
    </form>
  );
}

/** Reply box for a conversation. Clears itself after each sent reply. */
export function ReplyForm({ action, label = "Your reply", button = "Send reply" }: { action: Action; label?: string; button?: string }) {
  const [state, formAction] = useActionState(action, {});
  const formId = useId();
  const ref = useRef<HTMLFormElement>(null);
  const sentKey = state.sent ?? (state.error || state.fieldErrors ? -1 : 0);
  useEffect(() => {
    if (!state.error && !state.fieldErrors) ref.current?.reset();
  }, [state]);

  return (
    <form ref={ref} action={formAction} noValidate className="space-y-3">
      <FormError message={state.error} />
      <TextAreaField
        key={sentKey}
        formId={formId}
        name="body"
        label={label}
        rows={4}
        maxLength={MAX_BODY}
        defaultValue={state.values?.body}
        error={state.fieldErrors?.body}
      />
      <SubmitButton pendingText="Sending…">{button}</SubmitButton>
    </form>
  );
}
