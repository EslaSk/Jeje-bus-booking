-- =============================================================================
-- Jeje: rolling demo timetable
--
-- Why this migration exists: the seed creates trips for the next 21 days only,
-- so a deployed demo would run out of trips three weeks after seeding. This
-- keeps a daily timetable (filled by seed.sql) and tops the schedule up every
-- night, so there are always about three weeks of trips to book.
--
-- With an empty timetable (a real deployment without demo data) the function
-- does nothing. Operators can still add, edit, and delete trips as usual.
-- =============================================================================

create table private.demo_timetable (
  origin       text    not null,
  destination  text    not null,
  plate_number text    not null,
  depart_local time    not null, -- Lagos wall-clock time
  price_ngn    integer not null check (price_ngn > 0 and price_ngn <= 10000000),
  primary key (plate_number, depart_local)
);

comment on table private.demo_timetable is
  'Daily departures for the demo schedule (Lagos times). Filled by seed.sql; read by private.schedule_demo_trips.';

-- Adds any missing trips for the next p_days Lagos days. Safe to run any number
-- of times: the unique (vehicle_id, departure_at) constraint skips existing trips.
-- Rows whose route or vehicle no longer exists are skipped.
create function private.schedule_demo_trips(p_days integer default 21)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Africa/Lagos')::date;
  v_added integer;
begin
  insert into public.trips (route_id, vehicle_id, departure_at, price_per_seat_ngn)
  select r.id, v.id, ((v_today + d) + s.depart_local) at time zone 'Africa/Lagos', s.price_ngn
  from private.demo_timetable s
  join public.routes r   on r.origin = s.origin and r.destination = s.destination
  join public.vehicles v on v.plate_number = s.plate_number
  cross join generate_series(0, greatest(p_days, 1) - 1) as d
  where ((v_today + d) + s.depart_local) at time zone 'Africa/Lagos' > now()
  on conflict (vehicle_id, departure_at) do nothing;

  get diagnostics v_added = row_count;
  return v_added;
end;
$$;

comment on function private.schedule_demo_trips(integer) is
  'Tops up the demo schedule to p_days ahead from private.demo_timetable. Idempotent.';

-- Not callable through the API: the private schema isn't exposed, and nobody gets execute.
revoke execute on function private.schedule_demo_trips(integer) from public;

-- Top up nightly at 00:15 Lagos time (23:15 UTC) where pg_cron is available.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('jeje-demo-timetable', '15 23 * * *', 'select private.schedule_demo_trips(21)');
  end if;
exception when others then
  raise notice 'pg_cron not scheduled (%). Run select private.schedule_demo_trips(21) to top up.', sqlerrm;
end;
$$;
