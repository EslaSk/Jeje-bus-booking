-- =============================================================================
-- Jeje Express: parcels on scheduled buses (Milestone 12)
-- =============================================================================
-- Why this migration:
--  * Parcels travel terminal to terminal in the hold of a scheduled trip. Each
--    vehicle type gets a parcel capacity in "units" (small 1, medium 2,
--    large 4), so a bus can't be overbooked with parcels.
--  * The price is worked out by the app's one parcel pricing function on the
--    server and passed to create_parcel, which only the server (service role)
--    may call. The browser never sets a price.
--  * A parcel is reserved for 30 minutes until paid (like a seat hold). An
--    unpaid parcel past expires_at doesn't count against capacity.
--  * Senders read their own parcels; operators read all and move them along
--    (dropped off, in transit, arrived, collected). The receiver collects with a
--    4-digit code the sender passes on. Anyone with a parcel code can track it,
--    without names or phone numbers.
-- =============================================================================

alter table public.vehicle_types
  add column parcel_capacity integer not null default 0 check (parcel_capacity between 0 and 500);
comment on column public.vehicle_types.parcel_capacity is
  'Parcel hold space in units (small parcel 1, medium 2, large 4). 0: this vehicle takes no parcels.';
update public.vehicle_types set parcel_capacity = case slug when 'minibus' then 20 when 'comfort' then 6 when 'coach' then 60 else 0 end;

create table public.parcels (
  id                 uuid primary key default gen_random_uuid(),
  code               text not null unique check (code ~ '^JX-[A-HJ-NP-Z2-9]{6}$'),
  trip_id            uuid not null references public.trips (id) on delete restrict,
  sender_id          uuid not null references public.passengers (user_id) on delete restrict,
  size               text not null check (size in ('small', 'medium', 'large')),
  units              integer not null check (units in (1, 2, 4)),
  weight_kg          integer not null check (weight_kg between 1 and 30),
  fragile            boolean not null default false,
  declared_value_ngn integer not null default 0 check (declared_value_ngn between 0 and 500000),
  contents           text not null check (length(trim(contents)) between 3 and 200),
  sender_name        text not null check (length(trim(sender_name)) between 2 and 120),
  sender_phone       text not null check (sender_phone ~ '^\+234[789][01][0-9]{8}$'),
  receiver_name      text not null check (length(trim(receiver_name)) between 2 and 120),
  receiver_phone     text not null check (receiver_phone ~ '^\+234[789][01][0-9]{8}$'),
  price_ngn          integer not null check (price_ngn > 0),
  cover_ngn          integer not null default 0 check (cover_ngn >= 0),
  collection_code    text not null check (collection_code ~ '^[0-9]{4}$'),
  status             text not null default 'pending'
                     check (status in ('pending', 'paid', 'dropped_off', 'in_transit', 'arrived', 'collected', 'cancelled', 'expired')),
  expires_at         timestamptz,
  paid_at            timestamptz,
  payment_method     text check (payment_method in ('card', 'bank_transfer', 'opay', 'crypto')),
  payment_reference  text,
  dropped_off_at     timestamptz,
  departed_at        timestamptz,
  arrived_at         timestamptz,
  collected_at       timestamptz,
  created_at         timestamptz not null default now(),
  confirmation_sent_at timestamptz,
  arrival_sent_at    timestamptz,
  constraint parcels_units_match_size check (units = case size when 'small' then 1 when 'medium' then 2 else 4 end),
  constraint parcels_pending_expires check (status <> 'pending' or expires_at is not null),
  constraint parcels_paid_complete check (status in ('pending', 'expired', 'cancelled') or (paid_at is not null and payment_reference is not null))
);

comment on table public.parcels is
  'Jeje Express parcels. pending (30 minutes to pay) -> paid -> dropped_off -> in_transit -> arrived -> collected.';

create index parcels_trip_idx on public.parcels (trip_id);
create index parcels_sender_idx on public.parcels (sender_id, created_at desc);

alter table public.parcels enable row level security;
create policy "Senders read their parcels, operators read all" on public.parcels for select to authenticated
  using (sender_id = (select auth.uid()) or (select public.is_operator()));
grant select on public.parcels to authenticated;
grant select, insert, update, delete on public.parcels to service_role;

-- Hold space a trip has left for parcels (live: unpaid parcels past their
-- 30 minutes don't count).
create function private.parcel_units_left(p_trip_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select vt.parcel_capacity - coalesce((
           select sum(p.units)::int from public.parcels p
            where p.trip_id = t.id
              and (p.status not in ('pending', 'cancelled', 'expired') or (p.status = 'pending' and p.expires_at > now()))
         ), 0)
    from public.trips t
    join public.vehicles v on v.id = t.vehicle_id
    join public.vehicle_types vt on vt.id = v.vehicle_type_id
   where t.id = p_trip_id;
$$;

-- Upcoming trips on a route with parcel space, for the send page (public).
create function public.parcel_trips(p_origin text, p_destination text, p_from timestamptz, p_to timestamptz)
returns table (
  trip_id           uuid,
  departure_at      timestamptz,
  origin            text,
  origin_terminal   text,
  destination       text,
  destination_terminal text,
  distance_km       integer,
  duration_minutes  integer,
  vehicle_type_name text,
  vehicle_type_slug text,
  units_left        integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, t.departure_at, r.origin, r.origin_terminal, r.destination, r.destination_terminal, r.distance_km, r.duration_minutes,
         vt.name, vt.slug, private.parcel_units_left(t.id)
    from public.trips t
    join public.routes r on r.id = t.route_id
    join public.vehicles v on v.id = t.vehicle_id
    join public.vehicle_types vt on vt.id = v.vehicle_type_id
   where lower(r.origin) = lower(p_origin) and lower(r.destination) = lower(p_destination)
     -- Drop-off closes 2 hours before departure.
     and t.departure_at > now() + interval '2 hours'
     and t.departure_at >= p_from and t.departure_at < p_to
     and vt.parcel_capacity > 0
   order by t.departure_at
   limit 60;
$$;

-- Server only: reserve hold space and record the parcel at the price the app worked out.
create function public.create_parcel(
  p_sender_id uuid,
  p_trip_id uuid,
  p_code text,
  p_size text,
  p_weight_kg integer,
  p_fragile boolean,
  p_declared_value_ngn integer,
  p_contents text,
  p_sender_name text,
  p_sender_phone text,
  p_receiver_name text,
  p_receiver_phone text,
  p_price_ngn integer,
  p_cover_ngn integer,
  p_collection_code text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_units integer := case p_size when 'small' then 1 when 'medium' then 2 when 'large' then 4 end;
  v_departure timestamptz;
  v_id uuid;
begin
  -- One parcel booking at a time per trip, so two senders can't take the last space.
  select departure_at into v_departure from public.trips where id = p_trip_id for update;
  if v_departure is null then
    raise exception 'TRIP_NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_departure <= now() + interval '2 hours' then
    raise exception 'DROP_OFF_CLOSED' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.passengers where user_id = p_sender_id) then
    raise exception 'PROFILE_INCOMPLETE' using errcode = '42501';
  end if;
  if (select count(*) from public.parcels where sender_id = p_sender_id and status = 'pending' and expires_at > now()) >= 3 then
    raise exception 'TOO_MANY_PENDING' using errcode = 'P0001';
  end if;
  if coalesce(private.parcel_units_left(p_trip_id), 0) < coalesce(v_units, 99) then
    raise exception 'NO_PARCEL_SPACE' using errcode = 'P0001';
  end if;

  insert into public.parcels (
    code, trip_id, sender_id, size, units, weight_kg, fragile, declared_value_ngn, contents,
    sender_name, sender_phone, receiver_name, receiver_phone, price_ngn, cover_ngn, collection_code,
    status, expires_at
  ) values (
    p_code, p_trip_id, p_sender_id, p_size, v_units, p_weight_kg, p_fragile, p_declared_value_ngn, trim(p_contents),
    trim(p_sender_name), p_sender_phone, trim(p_receiver_name), p_receiver_phone, p_price_ngn, p_cover_ngn, p_collection_code,
    'pending', now() + interval '30 minutes'
  ) returning id into v_id;
  return v_id;
end;
$$;

-- Server only: mark a pending parcel paid, if the amount matches and it hasn't expired.
create function public.confirm_parcel_payment(p_parcel_id uuid, p_amount_ngn integer, p_method text, p_payment_reference text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parcel public.parcels%rowtype;
begin
  select * into v_parcel from public.parcels where id = p_parcel_id for update;
  if v_parcel.id is null then
    return 'not_found';
  end if;
  if v_parcel.status = 'paid' or v_parcel.paid_at is not null then
    return 'already_paid';
  end if;
  if v_parcel.status <> 'pending' or v_parcel.expires_at <= now() then
    update public.parcels set status = 'expired' where id = p_parcel_id and status = 'pending';
    return 'expired';
  end if;
  if v_parcel.price_ngn <> p_amount_ngn then
    return 'price_changed';
  end if;
  update public.parcels
     set status = 'paid', paid_at = now(), payment_method = p_method, payment_reference = p_payment_reference, expires_at = null
   where id = p_parcel_id;
  return 'paid';
end;
$$;

-- Operators move a parcel along. Collection needs the receiver's 4-digit code.
create function public.advance_parcel(p_parcel_id uuid, p_status text, p_collection_code text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parcel public.parcels%rowtype;
  v_next text;
begin
  if not public.is_operator() then
    raise exception 'NOT_OPERATOR' using errcode = '42501';
  end if;
  select * into v_parcel from public.parcels where id = p_parcel_id for update;
  if v_parcel.id is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  v_next := case v_parcel.status
    when 'paid' then 'dropped_off'
    when 'dropped_off' then 'in_transit'
    when 'in_transit' then 'arrived'
    when 'arrived' then 'collected'
  end;
  if v_next is null or v_next <> p_status then
    raise exception 'BAD_STEP' using errcode = '22023';
  end if;
  if p_status = 'collected' and coalesce(p_collection_code, '') <> v_parcel.collection_code then
    raise exception 'WRONG_CODE' using errcode = 'P0001';
  end if;
  update public.parcels
     set status = p_status,
         dropped_off_at = case when p_status = 'dropped_off' then now() else dropped_off_at end,
         departed_at    = case when p_status = 'in_transit' then now() else departed_at end,
         arrived_at     = case when p_status = 'arrived' then now() else arrived_at end,
         collected_at   = case when p_status = 'collected' then now() else collected_at end
   where id = p_parcel_id;
  return p_status;
end;
$$;

-- Public tracking: progress only, never names, phones, or the collection code.
create function public.track_parcel(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'code', p.code,
    'status', case when p.status = 'pending' and p.expires_at <= now() then 'expired' else p.status end,
    'size', p.size,
    'fragile', p.fragile,
    'origin', r.origin,
    'origin_terminal', r.origin_terminal,
    'destination', r.destination,
    'destination_terminal', r.destination_terminal,
    'departure_at', t.departure_at,
    'duration_minutes', r.duration_minutes,
    'paid_at', p.paid_at,
    'dropped_off_at', p.dropped_off_at,
    'departed_at', p.departed_at,
    'arrived_at', p.arrived_at,
    'collected_at', p.collected_at,
    'receiver_phone_last3', right(p.receiver_phone, 3)
  )
    from public.parcels p
    join public.trips t on t.id = p.trip_id
    join public.routes r on r.id = t.route_id
   where p.code = upper(trim(p_code));
$$;

revoke all on function private.parcel_units_left(uuid) from public;
revoke all on function public.parcel_trips(text, text, timestamptz, timestamptz) from public;
revoke all on function public.create_parcel(uuid, uuid, text, text, integer, boolean, integer, text, text, text, text, text, integer, integer, text) from public, anon, authenticated;
revoke all on function public.confirm_parcel_payment(uuid, integer, text, text) from public, anon, authenticated;
revoke all on function public.advance_parcel(uuid, text, text) from public, anon;
revoke all on function public.track_parcel(text) from public;
grant execute on function public.parcel_trips(text, text, timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.create_parcel(uuid, uuid, text, text, integer, boolean, integer, text, text, text, text, text, integer, integer, text) to service_role;
grant execute on function public.confirm_parcel_payment(uuid, integer, text, text) to service_role;
grant execute on function public.advance_parcel(uuid, text, text) to authenticated;
grant execute on function public.track_parcel(text) to anon, authenticated;
