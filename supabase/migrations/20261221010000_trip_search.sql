-- =============================================================================
-- Jeje: trip search
--
-- Why this migration exists: passengers need "seats left" on search results,
-- but tickets and bookings are not readable by the public (they hold passenger
-- details). These security-definer functions return trip listings with seat
-- counts only, never passenger data.
--
-- Hold expiry is applied at read time: a seat counts as blocked when its
-- booking is paid, or held with expires_at still in the future. An expired hold
-- never reduces "seats left", even before any cleanup job has run.
-- =============================================================================

create schema if not exists private;
revoke all on schema private from public;

comment on schema private is 'Internal helpers. Not exposed through the Supabase API.';

-- One row per trip with everything a listing needs, including live availability.
create view private.trip_listings as
select
  t.id                         as trip_id,
  t.departure_at,
  t.price_per_seat_ngn,
  r.id                         as route_id,
  r.origin,
  r.origin_terminal,
  r.destination,
  r.destination_terminal,
  r.distance_km,
  vt.slug                      as vehicle_type_slug,
  vt.name                      as vehicle_type_name,
  vt.amenities,
  v.has_toilet,
  vt.seat_count,
  vt.seat_count - coalesce(blocked.seats, 0) as seats_left
from public.trips t
join public.routes r         on r.id = t.route_id
join public.vehicles v       on v.id = t.vehicle_id
join public.vehicle_types vt on vt.id = v.vehicle_type_id
left join lateral (
  select count(*)::integer as seats
  from public.tickets tk
  join public.bookings b on b.id = tk.booking_id
  where tk.trip_id = t.id
    and (b.status = 'paid' or (b.status = 'held' and b.expires_at > now()))
) blocked on true;

-- Upcoming trips on a route for one calendar day in Lagos time.
create function public.search_trips(p_origin text, p_destination text, p_date date)
returns table (
  trip_id              uuid,
  departure_at         timestamptz,
  price_per_seat_ngn   integer,
  route_id             uuid,
  origin               text,
  origin_terminal      text,
  destination          text,
  destination_terminal text,
  distance_km          integer,
  vehicle_type_slug    text,
  vehicle_type_name    text,
  amenities            text[],
  has_toilet           boolean,
  seat_count           integer,
  seats_left           integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select l.*
  from private.trip_listings l
  where lower(l.origin) = lower(p_origin)
    and lower(l.destination) = lower(p_destination)
    and l.departure_at >= (p_date::timestamp at time zone 'Africa/Lagos')
    and l.departure_at <  ((p_date + 1)::timestamp at time zone 'Africa/Lagos')
    and l.departure_at > now()
  order by l.departure_at;
$$;

-- Per-day summary for the date strip: how many bookable trips and the lowest fare.
create function public.search_trip_days(p_origin text, p_destination text, p_start date, p_days integer)
returns table (travel_date date, trip_count integer, min_price_ngn integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    d.day::date,
    count(l.trip_id)::integer,
    min(l.price_per_seat_ngn)::integer
  from generate_series(p_start, p_start + least(greatest(p_days, 1), 31) - 1, interval '1 day') as d(day)
  left join private.trip_listings l
    on lower(l.origin) = lower(p_origin)
   and lower(l.destination) = lower(p_destination)
   and l.departure_at >= (d.day::date::timestamp at time zone 'Africa/Lagos')
   and l.departure_at <  ((d.day::date + 1)::timestamp at time zone 'Africa/Lagos')
   and l.departure_at > now()
   and l.seats_left > 0
  group by d.day
  order by d.day;
$$;

-- A single trip, including ones that have already departed (the page says so).
create function public.get_trip(p_trip_id uuid)
returns table (
  trip_id              uuid,
  departure_at         timestamptz,
  price_per_seat_ngn   integer,
  route_id             uuid,
  origin               text,
  origin_terminal      text,
  destination          text,
  destination_terminal text,
  distance_km          integer,
  vehicle_type_slug    text,
  vehicle_type_name    text,
  amenities            text[],
  has_toilet           boolean,
  seat_count           integer,
  seats_left           integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select l.* from private.trip_listings l where l.trip_id = p_trip_id;
$$;

revoke execute on function public.search_trips(text, text, date) from public;
revoke execute on function public.search_trip_days(text, text, date, integer) from public;
revoke execute on function public.get_trip(uuid) from public;
grant execute on function public.search_trips(text, text, date) to anon, authenticated;
grant execute on function public.search_trip_days(text, text, date, integer) to anon, authenticated;
grant execute on function public.get_trip(uuid) to anon, authenticated;
