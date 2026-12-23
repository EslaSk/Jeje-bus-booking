-- =============================================================================
-- Jeje: passengers cancel paid bookings for a (mock) refund
--
-- Why this migration exists: milestone 8 adds "Cancel trip" to the account
-- page. Refunds follow Nigerian consumer law (FCCPA 2018 s.120: an operator may
-- keep only a reasonable charge), so the app works out the refund with one
-- tested function (src/lib/refunds.ts):
--     24 hours or more before departure   100%
--     2 to 24 hours before                 80%
--     under 2 hours before                 50%
--     after departure (no-show)            cannot cancel
-- No real money moves: the refund goes back to the original (mock) payment.
--
--  * bookings gains cancelled_at, refund_ngn, refund_reference, and
--    cancelled_seats (the tickets are deleted so the seats go back on sale,
--    but the booking still records which seats it had).
--  * paid -> cancelled is the only new status change.
--  * cancel_booking is service-role only. The server checks who is signed in
--    and passes their user id; the function re-checks that the booking is
--    theirs, still paid, not yet departed, and that the refund is between 0
--    and what was paid.
-- =============================================================================

alter table public.bookings
  add column cancelled_at     timestamptz,
  add column refund_ngn       integer check (refund_ngn is null or refund_ngn >= 0),
  add column refund_reference text unique check (refund_reference is null or length(refund_reference) between 6 and 100),
  add column cancelled_seats  text[];

comment on column public.bookings.refund_ngn is 'Whole naira refunded on cancellation (mock).';
comment on column public.bookings.cancelled_seats is 'Seats the booking had before it was cancelled and its tickets were released.';

alter table public.bookings
  add constraint bookings_cancelled_complete check (
    status <> 'cancelled'
    or (cancelled_at is not null and refund_ngn is not null and refund_reference is not null
        and cancelled_seats is not null and refund_ngn <= amount_paid_ngn)
  );

-- held -> paid | expired, and now paid -> cancelled.
create or replace function public.bookings_check_status_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status
     and not (
       (old.status = 'held' and new.status in ('paid', 'expired'))
       or (old.status = 'paid' and new.status = 'cancelled')
     ) then
    raise exception 'Booking status cannot change from % to %', old.status, new.status
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- cancel_booking
-- Returns {ok: true, refund_ngn} or {ok: false, error}:
--   NOT_FOUND       no such booking for this passenger
--   NOT_PAID        only paid bookings can be cancelled
--   DEPARTED        the bus has left (no-show: no refund)
--   BAD_REFUND      refund outside 0..amount paid
-- Calling it again for an already-cancelled booking with the same refund
-- reference returns ok (idempotent).
-- -----------------------------------------------------------------------------

create function public.cancel_booking(
  p_booking_id       uuid,
  p_user_id          uuid,
  p_refund_ngn       integer,
  p_refund_reference text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  b           public.bookings;
  v_departure timestamptz;
  v_seats     text[];
begin
  select * into b from public.bookings
   where id = p_booking_id and passenger_id = p_user_id
     for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
  end if;

  if b.status = 'cancelled' then
    if b.refund_reference = p_refund_reference then
      return jsonb_build_object('ok', true, 'refund_ngn', b.refund_ngn);
    end if;
    return jsonb_build_object('ok', false, 'error', 'NOT_PAID');
  end if;
  if b.status <> 'paid' then
    return jsonb_build_object('ok', false, 'error', 'NOT_PAID');
  end if;

  select t.departure_at into v_departure from public.trips t where t.id = b.trip_id;
  if v_departure <= now() then
    return jsonb_build_object('ok', false, 'error', 'DEPARTED');
  end if;

  if p_refund_ngn is null or p_refund_ngn < 0 or p_refund_ngn > b.amount_paid_ngn then
    return jsonb_build_object('ok', false, 'error', 'BAD_REFUND');
  end if;

  select coalesce(array_agg(tk.seat_number order by (substring(tk.seat_number from '^[0-9]+'))::int, tk.seat_number), '{}')
    into v_seats
    from public.tickets tk
   where tk.booking_id = b.id;

  update public.bookings
     set status           = 'cancelled',
         cancelled_at     = now(),
         refund_ngn       = p_refund_ngn,
         refund_reference = p_refund_reference,
         cancelled_seats  = v_seats
   where id = b.id;

  -- Free the seats for other passengers.
  delete from public.tickets where booking_id = b.id;

  return jsonb_build_object('ok', true, 'refund_ngn', p_refund_ngn);
end;
$$;

comment on function public.cancel_booking(uuid, uuid, integer, text) is
  'Cancels a passenger''s paid booking before departure, records the mock refund, and frees the seats. Service role only.';

revoke execute on function public.cancel_booking(uuid, uuid, integer, text) from public, anon, authenticated;
grant execute on function public.cancel_booking(uuid, uuid, integer, text) to service_role;

-- -----------------------------------------------------------------------------
-- get_hold also returns the passenger account and cancellation details.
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
    'passenger_id',      b.passenger_id,
    'cancelled_at',      b.cancelled_at,
    'refund_ngn',        b.refund_ngn,
    'cancelled_seats',   to_jsonb(b.cancelled_seats),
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
