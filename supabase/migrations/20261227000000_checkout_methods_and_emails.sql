-- =============================================================================
-- Jeje: more mock payment methods, and email bookkeeping (Milestone 10)
--
-- Why this migration exists:
--  * Checkout now offers four MOCK methods: card, bank transfer to a one-time
--    account, OPay, and crypto (USDT/USDC/BTC at a fixed demo rate). No real
--    provider is connected and no money moves. The payment_method check is
--    widened so these bookings can be recorded.
--  * Confirmation and trip-reminder emails must go out once each, even if a
--    payment is confirmed twice or the reminder job runs twice. The server
--    claims a booking by setting these timestamps with "where ... is null"
--    before sending, so only one sender wins.
-- =============================================================================

alter table public.bookings drop constraint if exists bookings_payment_method_check;
alter table public.bookings
  add constraint bookings_payment_method_check
  check (payment_method in ('card', 'bank_transfer', 'opay', 'crypto'));

alter table public.bookings
  add column confirmation_sent_at timestamptz,
  add column reminder_sent_at     timestamptz;

comment on column public.bookings.confirmation_sent_at is
  'When the booking confirmation email was sent (or claimed for sending). Set by the server only.';
comment on column public.bookings.reminder_sent_at is
  'When the day-before trip reminder was sent (or claimed for sending). Set by the server only.';

-- The reminder job looks for paid bookings by departure time.
create index bookings_reminder_due_idx on public.bookings (trip_id)
  where status = 'paid' and reminder_sent_at is null;
