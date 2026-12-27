-- =============================================================================
-- Jeje Prestige: VIP Sprinter, door-to-door, and Jeje Concierge (Milestone 16)
-- =============================================================================
-- Why this migration:
--  * A new vehicle type, the Prestige Mercedes Sprinter: 9 leather seats (three
--    rows of 1+1 and a back row of 3). It is hired as a whole bus only, through
--    Jeje Charter, so vehicle_types.charter_only keeps it out of seat search and
--    a trigger refuses scheduled trips on it. Two Sprinters join the charter fleet.
--  * Prestige charters can add door-to-door service: pickup at the customer's
--    address and drop-off at another. charters gets door_to_door and
--    dropoff_point, and create_charter takes them (price still set by the server).
--  * Jeje Concierge is a yearly membership (mock payment) that gives 10% off
--    Prestige hires. concierge_memberships records it; only the server creates
--    and confirms memberships, at the price the app sets.
-- =============================================================================

alter table public.vehicle_types add column charter_only boolean not null default false;
comment on column public.vehicle_types.charter_only is 'Hired as a whole vehicle only (Jeje Charter): never in seat search or the timetable.';

insert into public.vehicle_types (slug, name, seat_count, description, amenities, layout, parcel_capacity, charter_only)
values (
  'prestige',
  'Prestige Sprinter',
  9,
  'Mercedes-Benz Sprinter with 9 leather recliners: three rows of 1+1 and a back row of 3. Drinks, snacks, a welcome pack and meet & greet included.',
  '{"Leather recliners", "Wi-Fi", "Drinks and snacks", "Welcome pack", "Meet & greet", "USB-C charging", "Air conditioning"}',
  '{
    "columns": 3,
    "front": { "driver": "left", "door": "right" },
    "rows": [
      { "row": 1, "cells": ["A", null, "B"] },
      { "row": 2, "cells": ["A", null, "B"] },
      { "row": 3, "cells": ["A", null, "B"] },
      { "row": 4, "cells": ["A", "B", "C"] }
    ]
  }'::jsonb,
  0,
  true
)
on conflict (slug) do nothing;

insert into public.vehicles (vehicle_type_id, name, plate_number, has_toilet, for_charter)
select vt.id, v.name, v.plate, false, true
  from (values ('Prestige Sprinter 1', 'LND-901VP'), ('Prestige Sprinter 2', 'ABJ-902VP')) as v(name, plate)
  join public.vehicle_types vt on vt.slug = 'prestige'
on conflict (plate_number) do nothing;

-- Whole-bus-only vehicles never run scheduled trips.
create function private.trips_not_charter_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.vehicles v join public.vehicle_types vt on vt.id = v.vehicle_type_id
     where v.id = new.vehicle_id and vt.charter_only
  ) then
    raise exception 'CHARTER_ONLY_VEHICLE' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger trips_not_charter_only before insert or update of vehicle_id on public.trips
  for each row execute function private.trips_not_charter_only();

alter table public.charters
  add column door_to_door boolean not null default false,
  add column dropoff_point text check (dropoff_point is null or length(trim(dropoff_point)) between 3 and 200),
  add constraint charters_dropoff_when_door_to_door check (not door_to_door or dropoff_point is not null);

drop function public.create_charter(uuid, text, text, text, text, timestamptz, timestamptz, integer, integer, text, text, text, text, integer);

-- Server only: create a pending charter at the price the server worked out.
create function public.create_charter(
  p_customer_id uuid,
  p_code text,
  p_vehicle_type_slug text,
  p_origin text,
  p_destination text,
  p_pickup_at timestamptz,
  p_return_at timestamptz,
  p_nights integer,
  p_passenger_count integer,
  p_pickup_point text,
  p_contact_name text,
  p_contact_phone text,
  p_notes text,
  p_price_ngn integer,
  p_door_to_door boolean default false,
  p_dropoff_point text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type public.vehicle_types%rowtype;
  v_route public.routes%rowtype;
  v_ends timestamptz;
  v_id uuid;
begin
  -- One charter booking at a time per vehicle type, so two customers can't take the last vehicle.
  select * into v_type from public.vehicle_types where slug = p_vehicle_type_slug for update;
  if v_type.id is null or private.charter_fleet(v_type.id) = 0 then
    raise exception 'NOT_CHARTERABLE' using errcode = 'P0001';
  end if;
  select * into v_route from public.routes where origin = p_origin and destination = p_destination;
  if v_route.id is null then
    raise exception 'ROUTE_NOT_FOUND' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.passengers where user_id = p_customer_id) then
    raise exception 'PROFILE_INCOMPLETE' using errcode = '42501';
  end if;
  if p_pickup_at < now() + interval '48 hours' or p_pickup_at > now() + interval '90 days' then
    raise exception 'BAD_DATE' using errcode = '22023';
  end if;
  if p_return_at is not null and (p_return_at < p_pickup_at + make_interval(mins => v_route.duration_minutes) or p_return_at > p_pickup_at + interval '8 days') then
    raise exception 'BAD_RETURN' using errcode = '22023';
  end if;
  if p_door_to_door and v_type.slug <> 'prestige' then
    raise exception 'DOOR_TO_DOOR_PRESTIGE_ONLY' using errcode = '22023';
  end if;
  if p_door_to_door and length(trim(coalesce(p_dropoff_point, ''))) < 3 then
    raise exception 'DROPOFF_REQUIRED' using errcode = '22023';
  end if;
  if p_passenger_count < 1 or p_passenger_count > v_type.seat_count then
    raise exception 'TOO_MANY_PASSENGERS' using errcode = '22023';
  end if;
  if (select count(*) from public.charters where customer_id = p_customer_id and status = 'pending' and expires_at > now()) >= 2 then
    raise exception 'TOO_MANY_PENDING' using errcode = 'P0001';
  end if;

  -- One way: the vehicle drives back empty. Return: it is busy until it is home.
  v_ends := case
    when p_return_at is null then p_pickup_at + make_interval(mins => 2 * v_route.duration_minutes)
    else p_return_at + make_interval(mins => v_route.duration_minutes)
  end;
  if private.charter_fleet(v_type.id) - private.charters_holding(v_type.id, p_pickup_at, v_ends) <= 0 then
    raise exception 'NO_VEHICLE' using errcode = 'P0001';
  end if;

  insert into public.charters (
    code, customer_id, vehicle_type_id, origin, destination, distance_km, pickup_at, return_at, ends_at, nights,
    passenger_count, pickup_point, contact_name, contact_phone, notes, price_ngn, status, expires_at, door_to_door, dropoff_point
  ) values (
    p_code, p_customer_id, v_type.id, v_route.origin, v_route.destination, v_route.distance_km, p_pickup_at, p_return_at, v_ends, p_nights,
    p_passenger_count, trim(p_pickup_point), trim(p_contact_name), p_contact_phone, nullif(trim(coalesce(p_notes, '')), ''), p_price_ngn,
    'pending', now() + interval '30 minutes', coalesce(p_door_to_door, false), case when p_door_to_door then trim(p_dropoff_point) end
  ) returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.create_charter(uuid, text, text, text, text, timestamptz, timestamptz, integer, integer, text, text, text, text, integer, boolean, text) from public, anon, authenticated;
grant execute on function public.create_charter(uuid, text, text, text, text, timestamptz, timestamptz, integer, integer, text, text, text, text, integer, boolean, text) to service_role;

-- Jeje Concierge membership
create table public.concierge_memberships (
  id                uuid primary key default gen_random_uuid(),
  code              text not null unique check (code ~ '^CC-[A-HJ-NP-Z2-9]{6}$'),
  user_id           uuid not null references public.passengers (user_id) on delete cascade,
  status            text not null default 'pending' check (status in ('pending', 'active', 'expired')),
  price_ngn         integer not null check (price_ngn > 0),
  expires_at        timestamptz,
  paid_at           timestamptz,
  payment_method    text check (payment_method in ('card', 'bank_transfer', 'opay', 'crypto')),
  payment_reference text,
  starts_at         timestamptz,
  ends_at           timestamptz,
  created_at        timestamptz not null default now(),
  constraint concierge_pending_expires check (status <> 'pending' or expires_at is not null),
  constraint concierge_active_complete check (status <> 'active' or (paid_at is not null and starts_at is not null and ends_at > starts_at))
);
comment on table public.concierge_memberships is 'Jeje Concierge: a year of 10% off Prestige hires and a concierge line. pending (30 minutes to pay) -> active.';
create index concierge_user_idx on public.concierge_memberships (user_id, created_at desc);

alter table public.concierge_memberships enable row level security;
create policy "Members read their memberships, operators read all" on public.concierge_memberships for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_operator()));
grant select on public.concierge_memberships to authenticated;
grant select, insert, update, delete on public.concierge_memberships to service_role;

-- Server only: start a membership at the server's price (one active membership at a time).
create function public.create_concierge(p_user_id uuid, p_code text, p_price_ngn integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not exists (select 1 from public.passengers where user_id = p_user_id) then
    raise exception 'PROFILE_INCOMPLETE' using errcode = '42501';
  end if;
  perform 1 from public.passengers where user_id = p_user_id for update;
  if exists (select 1 from public.concierge_memberships where user_id = p_user_id and status = 'active' and ends_at > now() + interval '30 days') then
    raise exception 'ALREADY_MEMBER' using errcode = 'P0001';
  end if;
  update public.concierge_memberships set status = 'expired' where user_id = p_user_id and status = 'pending';
  insert into public.concierge_memberships (code, user_id, price_ngn, expires_at)
  values (p_code, p_user_id, p_price_ngn, now() + interval '30 minutes')
  returning id into v_id;
  return v_id;
end;
$$;

-- Server only: pay for a pending membership. A renewal starts when the current year ends.
create function public.confirm_concierge_payment(p_membership_id uuid, p_amount_ngn integer, p_method text, p_payment_reference text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.concierge_memberships%rowtype;
  v_start timestamptz;
begin
  select * into v from public.concierge_memberships where id = p_membership_id for update;
  if v.id is null then
    return 'not_found';
  end if;
  if v.paid_at is not null then
    return 'already_paid';
  end if;
  if v.status <> 'pending' or v.expires_at <= now() then
    update public.concierge_memberships set status = 'expired' where id = p_membership_id and status = 'pending';
    return 'expired';
  end if;
  if v.price_ngn <> p_amount_ngn then
    return 'price_changed';
  end if;
  select greatest(now(), coalesce(max(ends_at), now())) into v_start
    from public.concierge_memberships where user_id = v.user_id and status = 'active';
  update public.concierge_memberships
     set status = 'active', paid_at = now(), payment_method = p_method, payment_reference = p_payment_reference,
         expires_at = null, starts_at = v_start, ends_at = v_start + interval '1 year'
   where id = p_membership_id;
  return 'paid';
end;
$$;

revoke all on function private.trips_not_charter_only() from public;
revoke all on function public.create_concierge(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.confirm_concierge_payment(uuid, integer, text, text) from public, anon, authenticated;
grant execute on function public.create_concierge(uuid, text, integer) to service_role;
grant execute on function public.confirm_concierge_payment(uuid, integer, text, text) to service_role;
