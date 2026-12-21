-- =============================================================================
-- Jeje: operator console reads
--
-- Why this migration exists: the operator dashboard needs per-trip totals
-- (seats sold, live holds, revenue) and the passenger list for one trip.
-- PostgREST can't aggregate by default, so these are read-only functions.
--
-- Writes (routes, vehicles, trips) do NOT go through functions: the console
-- writes to the tables with the operator's own session, so the row-level
-- security policies from the first migration decide who may change what.
--
-- Each function checks is_operator() and raises NOT_OPERATOR (42501) for
-- anyone else, including signed-in passengers.
-- =============================================================================

create function private.require_operator()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not public.is_operator() then
    raise exception 'NOT_OPERATOR' using errcode = '42501';
  end if;
end;
$$;

-- Called only from the security-definer functions below (which run as their owner), so no grants.
revoke execute on function private.require_operator() from public;

-- -----------------------------------------------------------------------------
-- Trips departing in [p_from, p_to), with occupancy and revenue.
-- Seats "sold" are on paid bookings; "held" are on holds that are still live.
-- -----------------------------------------------------------------------------
create function public.operator_trip_list(p_from timestamptz, p_to timestamptz)
returns table (
  trip_id            uuid,
  departure_at       timestamptz,
  price_per_seat_ngn integer,
  route_id           uuid,
  origin             text,
  destination        text,
  vehicle_id         uuid,
  vehicle_name       text,
  plate_number       text,
  vehicle_type_name  text,
  vehicle_type_slug  text,
  seat_count         integer,
  seats_sold         integer,
  seats_held         integer,
  paid_bookings      integer,
  revenue_ngn        bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_operator();
  return query
  select
    t.id, t.departure_at, t.price_per_seat_ngn,
    r.id, r.origin, r.destination,
    v.id, v.name, v.plate_number,
    vt.name, vt.slug, vt.seat_count,
    coalesce(occ.sold, 0)::integer,
    coalesce(occ.held, 0)::integer,
    coalesce(pay.bookings, 0)::integer,
    coalesce(pay.revenue, 0)::bigint
  from public.trips t
  join public.routes r         on r.id = t.route_id
  join public.vehicles v       on v.id = t.vehicle_id
  join public.vehicle_types vt on vt.id = v.vehicle_type_id
  left join lateral (
    select
      count(*) filter (where b.status = 'paid') as sold,
      count(*) filter (where b.status = 'held' and b.expires_at > now()) as held
    from public.tickets tk
    join public.bookings b on b.id = tk.booking_id
    where tk.trip_id = t.id
  ) occ on true
  left join lateral (
    select count(*) as bookings, sum(b.amount_paid_ngn) as revenue
    from public.bookings b
    where b.trip_id = t.id and b.status = 'paid'
  ) pay on true
  where t.departure_at >= p_from and t.departure_at < p_to
  order by t.departure_at, r.origin, r.destination;
end;
$$;

comment on function public.operator_trip_list(timestamptz, timestamptz) is
  'Operators only. Trips in a time window with seats sold, live holds, and revenue.';

revoke execute on function public.operator_trip_list(timestamptz, timestamptz) from public, anon;
grant execute on function public.operator_trip_list(timestamptz, timestamptz) to authenticated;

-- -----------------------------------------------------------------------------
-- Headline numbers for one Lagos calendar day.
-- -----------------------------------------------------------------------------
create function public.operator_dashboard(p_day date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_start timestamptz := (p_day::timestamp) at time zone 'Africa/Lagos';
  v_end   timestamptz := ((p_day + 1)::timestamp) at time zone 'Africa/Lagos';
  v_result jsonb;
begin
  perform private.require_operator();

  select jsonb_build_object(
    'day', p_day,
    'trips_today', (select count(*) from public.trips t where t.departure_at >= v_start and t.departure_at < v_end),
    'seats_today', (
      select coalesce(sum(vt.seat_count), 0)
      from public.trips t
      join public.vehicles v on v.id = t.vehicle_id
      join public.vehicle_types vt on vt.id = v.vehicle_type_id
      where t.departure_at >= v_start and t.departure_at < v_end
    ),
    'seats_sold_today', (
      select count(*)
      from public.tickets tk
      join public.trips t on t.id = tk.trip_id
      join public.bookings b on b.id = tk.booking_id
      where t.departure_at >= v_start and t.departure_at < v_end and b.status = 'paid'
    ),
    'bookings_paid_today', (select count(*) from public.bookings b where b.status = 'paid' and b.paid_at >= v_start and b.paid_at < v_end),
    'revenue_today_ngn', (
      select coalesce(sum(b.amount_paid_ngn), 0)
      from public.bookings b
      where b.status = 'paid' and b.paid_at >= v_start and b.paid_at < v_end
    ),
    'live_holds', (select count(*) from public.bookings b where b.status = 'held' and b.expires_at > now()),
    'upcoming_trips', (select count(*) from public.trips t where t.departure_at > now())
  ) into v_result;

  return v_result;
end;
$$;

comment on function public.operator_dashboard(date) is
  'Operators only. Trips, seats sold, payments, and live holds for one Lagos day.';

revoke execute on function public.operator_dashboard(date) from public, anon;
grant execute on function public.operator_dashboard(date) to authenticated;

-- -----------------------------------------------------------------------------
-- Everyone booked or holding seats on one trip, with their tickets.
-- Run-out holds are left out: they no longer hold any seat.
-- -----------------------------------------------------------------------------
create function public.operator_trip_bookings(p_trip_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  perform private.require_operator();

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'booking_id',        b.id,
      'reference_code',    b.reference_code,
      'status',            b.status,
      'passenger_name',    b.passenger_name,
      'phone',             b.phone,
      'email',             b.email,
      'expires_at',        b.expires_at,
      'paid_at',           b.paid_at,
      'payment_method',    b.payment_method,
      'amount_paid_ngn',   b.amount_paid_ngn,
      'created_at',        b.created_at,
      'tickets', coalesce((
        select jsonb_agg(
                 jsonb_build_object('seat_number', tk.seat_number, 'ticket_number', tk.ticket_number)
                 order by (substring(tk.seat_number from '^[0-9]+'))::int, tk.seat_number
               )
          from public.tickets tk
         where tk.booking_id = b.id
      ), '[]'::jsonb)
    )
    order by (b.status = 'paid') desc, b.created_at desc
  ), '[]'::jsonb)
  into v_result
  from public.bookings b
  where b.trip_id = p_trip_id
    and (b.status = 'paid' or (b.status = 'held' and b.expires_at > now()));

  return v_result;
end;
$$;

comment on function public.operator_trip_bookings(uuid) is
  'Operators only. Paid bookings and live holds on one trip, with passenger details and tickets.';

revoke execute on function public.operator_trip_bookings(uuid) from public, anon;
grant execute on function public.operator_trip_bookings(uuid) to authenticated;
