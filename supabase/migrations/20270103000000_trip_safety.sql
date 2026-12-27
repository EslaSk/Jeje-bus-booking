-- =============================================================================
-- Trip safety: live position, share my trip, emergency alerts (Milestone 15)
-- =============================================================================
-- Why this migration:
--  * trip_positions: the crew's phone reports where the bus is (operators
--    only). Passengers and people they share with see the latest position,
--    never the history.
--  * trip_shares: a passenger makes an unguessable link (32 hex characters)
--    for family to follow the trip without an account. It shows the
--    passenger's first name, the route, the plate, the driver's first name and
--    where the bus is. It stops working 6 hours after arrival, or when revoked.
--  * trip_alerts: an "I need help" button for passengers on a trip. The app
--    shows 112 first; the alert reaches the Jeje team with the passenger's
--    location if they chose to share it. Rate limited.
-- =============================================================================

create table public.trip_positions (
  id          bigint generated always as identity primary key,
  trip_id     uuid not null references public.trips (id) on delete cascade,
  lat         numeric(8, 5) not null check (lat between 4 and 14),
  lng         numeric(8, 5) not null check (lng between 2.5 and 15),
  accuracy_m  integer check (accuracy_m between 0 and 100000),
  recorded_at timestamptz not null default now(),
  recorded_by uuid references auth.users (id) on delete set null default auth.uid()
);
comment on table public.trip_positions is
  'Where the bus was, reported by the crew''s phone. Bounds: roughly Nigeria. Only the latest row is ever shown to passengers.';
create index trip_positions_trip_idx on public.trip_positions (trip_id, recorded_at desc);

alter table public.trip_positions enable row level security;
create policy "Operators read positions" on public.trip_positions for select to authenticated using ((select public.is_operator()));
grant select on public.trip_positions to authenticated;

create table public.trip_shares (
  token       text primary key check (token ~ '^[0-9a-f]{32}$'),
  booking_id  uuid not null references public.bookings (id) on delete cascade,
  created_by  uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  revoked_at  timestamptz
);
create index trip_shares_booking_idx on public.trip_shares (booking_id);

alter table public.trip_shares enable row level security;
create policy "Passengers read their share links" on public.trip_shares for select to authenticated using (created_by = (select auth.uid()));
grant select on public.trip_shares to authenticated;

create table public.trip_alerts (
  id              uuid primary key default gen_random_uuid(),
  booking_id      uuid not null references public.bookings (id) on delete cascade,
  trip_id         uuid not null references public.trips (id) on delete cascade,
  passenger_id    uuid not null references auth.users (id) on delete cascade,
  kind            text not null check (kind in ('emergency', 'concern')),
  message         text check (message is null or length(message) <= 500),
  lat             numeric(8, 5) check (lat between 4 and 14),
  lng             numeric(8, 5) check (lng between 2.5 and 15),
  created_at      timestamptz not null default now(),
  acknowledged_at timestamptz,
  acknowledged_by uuid references auth.users (id) on delete set null,
  constraint trip_alerts_position_pair check ((lat is null) = (lng is null))
);
comment on table public.trip_alerts is
  'Passenger alerts from a trip. Emergencies go to 112 first; this tells the Jeje team too.';
create index trip_alerts_open_idx on public.trip_alerts (created_at desc) where acknowledged_at is null;

alter table public.trip_alerts enable row level security;
create policy "Passengers read their alerts, operators read all" on public.trip_alerts for select to authenticated
  using (passenger_id = (select auth.uid()) or (select public.is_operator()));
grant select on public.trip_alerts to authenticated;

-- The live picture of a trip: schedule, delay, departure news, crew, and the latest position (if under 2 hours old).
create function private.trip_live(p_trip_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'trip_id', t.id,
    'origin', r.origin,
    'origin_terminal', r.origin_terminal,
    'destination', r.destination,
    'destination_terminal', r.destination_terminal,
    'departure_at', t.departure_at,
    'duration_minutes', r.duration_minutes,
    'delay_minutes', (select u.delay_minutes from public.trip_updates u where u.trip_id = t.id and u.kind = 'delayed' order by u.created_at desc limit 1),
    'departed_at', (select min(u.created_at) from public.trip_updates u where u.trip_id = t.id and u.kind = 'departed'),
    'arrived_at', (select min(u.created_at) from public.trip_updates u where u.trip_id = t.id and u.kind = 'arrived'),
    'vehicle_name', v.name,
    'plate_number', v.plate_number,
    'driver_first_name', split_part(d.full_name, ' ', 1),
    'position', (
      select jsonb_build_object('lat', p.lat, 'lng', p.lng, 'accuracy_m', p.accuracy_m, 'recorded_at', p.recorded_at)
        from public.trip_positions p
       where p.trip_id = t.id and p.recorded_at > now() - interval '2 hours'
       order by p.recorded_at desc limit 1
    )
  )
    from public.trips t
    join public.routes r on r.id = t.route_id
    join public.vehicles v on v.id = t.vehicle_id
    left join public.drivers d on d.id = t.driver_id
   where t.id = p_trip_id;
$$;

-- When a share link stops working: 6 hours after the planned arrival (plus any delay).
create function private.share_expiry(p_trip_id uuid)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select t.departure_at + make_interval(mins => r.duration_minutes + 360 + coalesce((
           select u.delay_minutes from public.trip_updates u where u.trip_id = t.id and u.kind = 'delayed' order by u.created_at desc limit 1
         ), 0))
    from public.trips t join public.routes r on r.id = t.route_id
   where t.id = p_trip_id;
$$;

-- A paid booking on the signed-in passenger's account, by reference.
create function private.own_paid_booking(p_reference text)
returns public.bookings
language sql
stable
set search_path = ''
as $$
  select b.* from public.bookings b
   where b.reference_code = upper(trim(p_reference)) and b.passenger_id = auth.uid() and b.status = 'paid';
$$;

-- Passengers: the live picture of their own trip.
create function public.my_trip_live(p_reference text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings%rowtype;
begin
  select * into v_booking from private.own_paid_booking(p_reference);
  if v_booking.id is null then
    return null;
  end if;
  return private.trip_live(v_booking.trip_id);
end;
$$;

-- Passengers: a share link for their trip (at most 5 working links per booking).
create function public.create_trip_share(p_reference text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings%rowtype;
  v_expires timestamptz;
  v_token text;
begin
  select * into v_booking from private.own_paid_booking(p_reference);
  if v_booking.id is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  v_expires := private.share_expiry(v_booking.trip_id);
  if v_expires <= now() then
    raise exception 'TRIP_OVER' using errcode = 'P0001';
  end if;
  if (select count(*) from public.trip_shares where booking_id = v_booking.id and revoked_at is null and expires_at > now()) >= 5 then
    raise exception 'TOO_MANY_LINKS' using errcode = 'P0001';
  end if;
  v_token := replace(gen_random_uuid()::text, '-', '');
  insert into public.trip_shares (token, booking_id, created_by, expires_at) values (v_token, v_booking.id, auth.uid(), v_expires);
  return jsonb_build_object('token', v_token, 'expires_at', v_expires);
end;
$$;

create function public.revoke_trip_share(p_token text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.trip_shares set revoked_at = now() where token = p_token and created_by = auth.uid() and revoked_at is null;
$$;

-- Anyone with the link: the shared trip, while the link works.
create function public.shared_trip(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select private.trip_live(b.trip_id) || jsonb_build_object(
           'passenger_first_name', split_part(b.passenger_name, ' ', 1),
           'expires_at', s.expires_at
         )
    from public.trip_shares s
    join public.bookings b on b.id = s.booking_id
   where s.token = lower(trim(p_token)) and s.revoked_at is null and s.expires_at > now() and b.status = 'paid';
$$;

-- Operators (the crew's phone): where the bus is now. At most one report every 20 seconds per trip.
create function public.report_trip_position(p_trip_id uuid, p_lat numeric, p_lng numeric, p_accuracy_m integer default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_operator() then
    raise exception 'NOT_OPERATOR' using errcode = '42501';
  end if;
  if not exists (select 1 from public.trips where id = p_trip_id) then
    raise exception 'TRIP_NOT_FOUND' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.trip_positions where trip_id = p_trip_id and recorded_at > now() - interval '20 seconds') then
    return 'skipped';
  end if;
  insert into public.trip_positions (trip_id, lat, lng, accuracy_m) values (p_trip_id, round(p_lat, 5), round(p_lng, 5), p_accuracy_m);
  return 'saved';
end;
$$;

-- Passengers on a trip (from 2 hours before departure until the share window ends): tell the Jeje team.
create function public.raise_trip_alert(p_reference text, p_kind text, p_message text default null, p_lat numeric default null, p_lng numeric default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings%rowtype;
  v_departure timestamptz;
  v_id uuid;
begin
  select * into v_booking from private.own_paid_booking(p_reference);
  if v_booking.id is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  select departure_at into v_departure from public.trips where id = v_booking.trip_id;
  if now() < v_departure - interval '2 hours' or now() > private.share_expiry(v_booking.trip_id) then
    raise exception 'NOT_ON_TRIP' using errcode = 'P0001';
  end if;
  if (select count(*) from public.trip_alerts where passenger_id = auth.uid() and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'TOO_MANY_ALERTS' using errcode = 'P0001';
  end if;
  insert into public.trip_alerts (booking_id, trip_id, passenger_id, kind, message, lat, lng)
  values (v_booking.id, v_booking.trip_id, auth.uid(), p_kind, nullif(trim(coalesce(p_message, '')), ''), round(p_lat, 5), round(p_lng, 5))
  returning id into v_id;
  return v_id;
end;
$$;

-- Operators: the alerts nobody has picked up yet, with who and where.
create function public.open_trip_alerts()
returns table (
  id uuid, kind text, message text, lat numeric, lng numeric, created_at timestamptz,
  reference_code text, passenger_name text, phone text, origin text, destination text, departure_at timestamptz, plate_number text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_operator() then
    raise exception 'NOT_OPERATOR' using errcode = '42501';
  end if;
  return query
    select a.id, a.kind, a.message, a.lat, a.lng, a.created_at,
           b.reference_code, b.passenger_name, b.phone, r.origin, r.destination, t.departure_at, v.plate_number
      from public.trip_alerts a
      join public.bookings b on b.id = a.booking_id
      join public.trips t on t.id = a.trip_id
      join public.routes r on r.id = t.route_id
      join public.vehicles v on v.id = t.vehicle_id
     where a.acknowledged_at is null
     order by a.kind = 'emergency' desc, a.created_at desc
     limit 50;
end;
$$;

create function public.acknowledge_trip_alert(p_alert_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_operator() then
    raise exception 'NOT_OPERATOR' using errcode = '42501';
  end if;
  update public.trip_alerts set acknowledged_at = now(), acknowledged_by = auth.uid() where id = p_alert_id and acknowledged_at is null;
end;
$$;

revoke all on function private.trip_live(uuid) from public;
revoke all on function private.share_expiry(uuid) from public;
revoke all on function private.own_paid_booking(text) from public;
revoke all on function public.my_trip_live(text) from public, anon;
revoke all on function public.create_trip_share(text) from public, anon;
revoke all on function public.revoke_trip_share(text) from public, anon;
revoke all on function public.shared_trip(text) from public;
revoke all on function public.report_trip_position(uuid, numeric, numeric, integer) from public, anon;
revoke all on function public.raise_trip_alert(text, text, text, numeric, numeric) from public, anon;
revoke all on function public.open_trip_alerts() from public, anon;
revoke all on function public.acknowledge_trip_alert(uuid) from public, anon;
grant execute on function public.my_trip_live(text) to authenticated;
grant execute on function public.create_trip_share(text) to authenticated;
grant execute on function public.revoke_trip_share(text) to authenticated;
grant execute on function public.shared_trip(text) to anon, authenticated;
grant execute on function public.report_trip_position(uuid, numeric, numeric, integer) to authenticated;
grant execute on function public.raise_trip_alert(text, text, text, numeric, numeric) to authenticated;
grant execute on function public.open_trip_alerts() to authenticated;
grant execute on function public.acknowledge_trip_alert(uuid) to authenticated;
