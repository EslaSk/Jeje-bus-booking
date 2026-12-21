-- =============================================================================
-- Jeje: mock checkout, confirmation, and booking lookup
--
-- Why this migration exists: milestone 5 turns a held booking into a paid one.
--
--  * bookings gains the payment record: method, provider, the provider's
--    transaction reference, and the amount charged. Card numbers, expiry dates,
--    and CVVs are never stored (they never reach the server at all).
--  * confirm_payment is the ONLY way a booking becomes paid. It can be called
--    by the service role only, so a browser holding the public anon key cannot
--    mark its own booking as paid. The app's server calls it after the payment
--    provider (the mock now, Paystack later) reports success.
--  * find_booking lets a passenger reopen a paid booking from another device
--    with the reference plus the email or phone used to book. The reference
--    alone is not enough.
-- =============================================================================

alter table public.bookings
  add column payment_method    text check (payment_method in ('card', 'bank_transfer')),
  add column payment_provider  text check (payment_provider ~ '^[a-z][a-z0-9_]{1,30}$'),
  add column payment_reference text unique check (length(payment_reference) between 6 and 100),
  add column amount_paid_ngn   integer check (amount_paid_ngn > 0);

comment on column public.bookings.payment_reference is
  'Transaction reference from the payment provider (MOCK-XXXXXXXXXX in demo mode). Unique, so one payment cannot pay twice.';
comment on column public.bookings.amount_paid_ngn is
  'Whole naira charged: seats x price per seat at the time of payment.';

-- A paid booking must say how it was paid and for how much.
alter table public.bookings
  add constraint bookings_paid_has_payment check (
    status <> 'paid'
    or (payment_method is not null and payment_provider is not null
        and payment_reference is not null and amount_paid_ngn is not null)
  );

-- -----------------------------------------------------------------------------
-- confirm_payment: held -> paid, after the provider reported success.
--
-- Returns {ok: true} or {ok: false, error: <CODE>} rather than raising, so that
-- releasing a run-out hold is committed even though the payment is refused.
--   HOLD_EXPIRED     the hold ran out (its seats are released here)
--   NOT_FOUND        no such booking
--   ALREADY_PAID     paid by a different payment
--   DETAILS_MISSING  passenger name, phone, or email not saved yet
--   AMOUNT_MISMATCH  the amount charged is not seats x price
-- Calling it again with the same payment reference returns ok (idempotent).
-- -----------------------------------------------------------------------------
create function public.confirm_payment(
  p_booking_id        uuid,
  p_amount_ngn        integer,
  p_method            text,
  p_provider          text,
  p_payment_reference text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  b        public.bookings;
  v_total  integer;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
  end if;

  if b.status = 'paid' then
    if b.payment_reference = p_payment_reference then
      return jsonb_build_object('ok', true, 'reference_code', b.reference_code);
    end if;
    return jsonb_build_object('ok', false, 'error', 'ALREADY_PAID');
  end if;

  if b.status = 'expired' or b.expires_at <= now() then
    perform private.release(b.id);
    return jsonb_build_object('ok', false, 'error', 'HOLD_EXPIRED');
  end if;

  if b.passenger_name is null or b.phone is null or b.email is null then
    return jsonb_build_object('ok', false, 'error', 'DETAILS_MISSING');
  end if;

  select count(*)::integer * t.price_per_seat_ngn into v_total
    from public.tickets tk
    join public.trips t on t.id = tk.trip_id
   where tk.booking_id = b.id
   group by t.price_per_seat_ngn;

  if v_total is null or p_amount_ngn is distinct from v_total then
    return jsonb_build_object('ok', false, 'error', 'AMOUNT_MISMATCH', 'expected_ngn', v_total);
  end if;

  update public.bookings
     set status            = 'paid',
         paid_at           = now(),
         payment_method    = p_method,
         payment_provider  = p_provider,
         payment_reference = p_payment_reference,
         amount_paid_ngn   = p_amount_ngn
   where id = b.id;

  return jsonb_build_object('ok', true, 'reference_code', b.reference_code);
end;
$$;

comment on function public.confirm_payment(uuid, integer, text, text, text) is
  'Marks a live hold as paid after a successful payment. Service role only.';

revoke execute on function public.confirm_payment(uuid, integer, text, text, text) from public, anon, authenticated;
grant execute on function public.confirm_payment(uuid, integer, text, text, text) to service_role;

-- -----------------------------------------------------------------------------
-- find_booking: reference + the email or phone used to book -> booking id.
-- Paid bookings only. Phone may be given in any format that normalises to the
-- stored +234 number (the app normalises it before calling).
-- -----------------------------------------------------------------------------
create function public.find_booking(p_reference text, p_contact text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select b.id
    from public.bookings b
   where b.reference_code = upper(trim(p_reference))
     and b.status = 'paid'
     and (lower(b.email) = lower(trim(p_contact)) or b.phone = trim(p_contact))
   limit 1;
$$;

comment on function public.find_booking(text, text) is
  'Finds a paid booking by reference plus its email or +234 phone. Returns null when nothing matches.';

revoke execute on function public.find_booking(text, text) from public;
grant execute on function public.find_booking(text, text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- get_hold now also returns how the booking was paid (never card details).
-- -----------------------------------------------------------------------------
create or replace function public.get_hold(p_booking_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if exists (
    select 1 from public.bookings
     where id = p_booking_id and status = 'held' and expires_at <= now()
  ) then
    perform private.release(p_booking_id);
  end if;

  select jsonb_build_object(
    'booking_id',        b.id,
    'reference_code',    b.reference_code,
    'status',            b.status,
    'expires_at',        b.expires_at,
    'paid_at',           b.paid_at,
    'passenger_name',    b.passenger_name,
    'phone',             b.phone,
    'email',             b.email,
    'payment_method',    b.payment_method,
    'payment_reference', b.payment_reference,
    'amount_paid_ngn',   b.amount_paid_ngn,
    'trip', jsonb_build_object(
      'id',                   t.id,
      'departure_at',         t.departure_at,
      'price_per_seat_ngn',   t.price_per_seat_ngn,
      'origin',               r.origin,
      'origin_terminal',      r.origin_terminal,
      'destination',          r.destination,
      'destination_terminal', r.destination_terminal,
      'vehicle_type_slug',    vt.slug,
      'vehicle_type_name',    vt.name,
      'vehicle_name',         v.name,
      'plate_number',         v.plate_number
    ),
    'tickets', coalesce((
      select jsonb_agg(
               jsonb_build_object('seat_number', tk.seat_number, 'ticket_number', tk.ticket_number)
               order by (substring(tk.seat_number from '^[0-9]+'))::int, tk.seat_number
             )
        from public.tickets tk
       where tk.booking_id = b.id
    ), '[]'::jsonb)
  )
  into v_result
  from public.bookings b
  join public.trips t          on t.id = b.trip_id
  join public.routes r         on r.id = t.route_id
  join public.vehicles v       on v.id = t.vehicle_id
  join public.vehicle_types vt on vt.id = v.vehicle_type_id
  where b.id = p_booking_id;

  return v_result;
end;
$$;
