-- =============================================================================
-- Jeje Charter: hire a whole vehicle (Milestone 13)
-- =============================================================================
-- Why this migration:
--  * Customers hire a whole minibus, Sienna or coach between two cities we
--    serve, one way or return. Some vehicles are kept for hire
--    (vehicles.for_charter), apart from the timetable, so charters never take a
--    bus away from a scheduled trip. A charter is refused when every charter
--    vehicle of that type is already hired for an overlapping window. This
--    migration adds a small charter fleet: 3 Hiaces, 4 Siennas and 1 coach.
--  * The price comes from the app's one charter pricing function on the server
--    and is passed to create_charter, which only the server (service role) may
--    call. A charter waits 30 minutes for payment, like a parcel.
--  * Once paid, an operator assigns a real vehicle (of that type) and a driver.
--    The database refuses a vehicle or driver who is already on another
--    charter, or on a scheduled trip, inside the charter's window.
--  * Customers read their own charters; operators read and manage all. The
--    customer sees the assigned driver's first name and the plate only.
-- =============================================================================

alter table public.vehicles add column for_charter boolean not null default false;
comment on column public.vehicles.for_charter is
  'Kept for whole-vehicle hire (Jeje Charter), not for the timetable. Charter availability counts these.';

insert into public.vehicles (vehicle_type_id, name, plate_number, has_toilet, for_charter)
select vt.id, v.name, v.plate, v.has_toilet, true
  from (values
    ('minibus', 'Charter Hiace 1', 'LND-101CH', false),
    ('minibus', 'Charter Hiace 2', 'LND-102CH', false),
    ('minibus', 'Charter Hiace 3', 'ABJ-103CH', false),
    ('comfort', 'Charter Sienna 1', 'LND-201CH', false),
    ('comfort', 'Charter Sienna 2', 'LND-202CH', false),
    ('comfort', 'Charter Sienna 3', 'ABJ-203CH', false),
    ('comfort', 'Charter Sienna 4', 'ABJ-204CH', false),
    ('coach', 'Charter Coach 1', 'LND-301CH', true)
  ) as v(slug, name, plate, has_toilet)
  join public.vehicle_types vt on vt.slug = v.slug
on conflict (plate_number) do nothing;

-- How many vehicles of a type are kept for hire.
create function private.charter_fleet(p_vehicle_type_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select count(*)::integer from public.vehicles where vehicle_type_id = p_vehicle_type_id and for_charter;
$$;

create table public.charters (
  id                   uuid primary key default gen_random_uuid(),
  code                 text not null unique check (code ~ '^CH-[A-HJ-NP-Z2-9]{6}$'),
  customer_id          uuid not null references public.passengers (user_id) on delete restrict,
  vehicle_type_id      uuid not null references public.vehicle_types (id) on delete restrict,
  origin               text not null,
  destination          text not null,
  distance_km          integer not null check (distance_km > 0),
  pickup_at            timestamptz not null,
  return_at            timestamptz,
  ends_at              timestamptz not null,
  nights               integer not null default 0 check (nights between 0 and 7),
  passenger_count      integer not null check (passenger_count > 0),
  pickup_point         text not null check (length(trim(pickup_point)) between 3 and 200),
  contact_name         text not null check (length(trim(contact_name)) between 2 and 120),
  contact_phone        text not null check (contact_phone ~ '^\+234[789][01][0-9]{8}$'),
  notes                text check (notes is null or length(notes) <= 500),
  price_ngn            integer not null check (price_ngn > 0),
  status               text not null default 'pending'
                       check (status in ('pending', 'paid', 'confirmed', 'completed', 'cancelled', 'expired')),
  expires_at           timestamptz,
  paid_at              timestamptz,
  payment_method       text check (payment_method in ('card', 'bank_transfer', 'opay', 'crypto')),
  payment_reference    text,
  vehicle_id           uuid references public.vehicles (id) on delete restrict,
  driver_id            uuid references public.drivers (id) on delete restrict,
  confirmed_at         timestamptz,
  completed_at         timestamptz,
  cancelled_at         timestamptz,
  confirmation_sent_at timestamptz,
  assigned_sent_at     timestamptz,
  created_at           timestamptz not null default now(),
  constraint charters_return_after_pickup check (return_at is null or return_at > pickup_at),
  constraint charters_window check (ends_at > pickup_at),
  constraint charters_pending_expires check (status <> 'pending' or expires_at is not null),
  constraint charters_paid_complete check (status in ('pending', 'expired') or (paid_at is not null and payment_reference is not null) or status = 'cancelled'),
  constraint charters_confirmed_crew check (status not in ('confirmed', 'completed') or (vehicle_id is not null and driver_id is not null))
);

comment on table public.charters is
  'Whole-vehicle hire. pending (30 minutes to pay) -> paid -> confirmed (vehicle and driver assigned) -> completed. Window: pickup_at to ends_at.';

create index charters_customer_idx on public.charters (customer_id, created_at desc);
create index charters_window_idx on public.charters (vehicle_type_id, pickup_at, ends_at);

alter table public.charters enable row level security;
create policy "Customers read their charters, operators read all" on public.charters for select to authenticated
  using (customer_id = (select auth.uid()) or (select public.is_operator()));
grant select on public.charters to authenticated;
grant select, insert, update, delete on public.charters to service_role;

-- Charters that hold a vehicle of this type during [p_start, p_end).
create function private.charters_holding(p_vehicle_type_id uuid, p_start timestamptz, p_end timestamptz, p_except uuid default null)
returns integer
language sql
stable
set search_path = ''
as $$
  select count(*)::integer
    from public.charters c
   where c.vehicle_type_id = p_vehicle_type_id
     and c.id is distinct from p_except
     and (c.status in ('paid', 'confirmed') or (c.status = 'pending' and c.expires_at > now()))
     and tstzrange(c.pickup_at, c.ends_at) && tstzrange(p_start, p_end);
$$;

-- Public: how many vehicles of a type are free to hire for a window. No personal data.
create function public.charter_vehicles_free(p_vehicle_type_slug text, p_start timestamptz, p_end timestamptz)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(0, private.charter_fleet(vt.id) - private.charters_holding(vt.id, p_start, p_end))
    from public.vehicle_types vt
   where vt.slug = p_vehicle_type_slug;
$$;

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
  p_price_ngn integer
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
    passenger_count, pickup_point, contact_name, contact_phone, notes, price_ngn, status, expires_at
  ) values (
    p_code, p_customer_id, v_type.id, v_route.origin, v_route.destination, v_route.distance_km, p_pickup_at, p_return_at, v_ends, p_nights,
    p_passenger_count, trim(p_pickup_point), trim(p_contact_name), p_contact_phone, nullif(trim(coalesce(p_notes, '')), ''), p_price_ngn,
    'pending', now() + interval '30 minutes'
  ) returning id into v_id;
  return v_id;
end;
$$;

-- Server only: mark a pending charter paid, if the amount matches and it hasn't expired.
create function public.confirm_charter_payment(p_charter_id uuid, p_amount_ngn integer, p_method text, p_payment_reference text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_charter public.charters%rowtype;
begin
  select * into v_charter from public.charters where id = p_charter_id for update;
  if v_charter.id is null then
    return 'not_found';
  end if;
  if v_charter.paid_at is not null then
    return 'already_paid';
  end if;
  if v_charter.status <> 'pending' or v_charter.expires_at <= now() then
    update public.charters set status = 'expired' where id = p_charter_id and status = 'pending';
    return 'expired';
  end if;
  if v_charter.price_ngn <> p_amount_ngn then
    return 'price_changed';
  end if;
  update public.charters
     set status = 'paid', paid_at = now(), payment_method = p_method, payment_reference = p_payment_reference, expires_at = null
   where id = p_charter_id;
  return 'paid';
end;
$$;

-- Operators: put a vehicle and driver on a paid charter (or swap them later).
create function public.assign_charter(p_charter_id uuid, p_vehicle_id uuid, p_driver_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_charter public.charters%rowtype;
begin
  if not public.is_operator() then
    raise exception 'NOT_OPERATOR' using errcode = '42501';
  end if;
  select * into v_charter from public.charters where id = p_charter_id for update;
  if v_charter.id is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_charter.status not in ('paid', 'confirmed') then
    raise exception 'BAD_STATUS' using errcode = '22023';
  end if;
  if not exists (select 1 from public.vehicles where id = p_vehicle_id and vehicle_type_id = v_charter.vehicle_type_id) then
    raise exception 'WRONG_VEHICLE_TYPE' using errcode = '22023';
  end if;
  if not exists (select 1 from public.drivers where id = p_driver_id) then
    raise exception 'DRIVER_NOT_FOUND' using errcode = 'P0002';
  end if;
  -- Busy elsewhere in the window: another charter, or a scheduled trip leaving inside it.
  if exists (
    select 1 from public.charters c
     where c.id <> p_charter_id and c.status in ('paid', 'confirmed') and c.vehicle_id = p_vehicle_id
       and tstzrange(c.pickup_at, c.ends_at) && tstzrange(v_charter.pickup_at, v_charter.ends_at)
  ) or exists (
    select 1 from public.trips t
     where t.vehicle_id = p_vehicle_id and t.departure_at >= v_charter.pickup_at - interval '12 hours' and t.departure_at < v_charter.ends_at
  ) then
    raise exception 'VEHICLE_BUSY' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.charters c
     where c.id <> p_charter_id and c.status in ('paid', 'confirmed') and c.driver_id = p_driver_id
       and tstzrange(c.pickup_at, c.ends_at) && tstzrange(v_charter.pickup_at, v_charter.ends_at)
  ) or exists (
    select 1 from public.trips t
     where t.driver_id = p_driver_id and t.departure_at >= v_charter.pickup_at - interval '12 hours' and t.departure_at < v_charter.ends_at
  ) then
    raise exception 'DRIVER_BUSY' using errcode = 'P0001';
  end if;

  update public.charters
     set vehicle_id = p_vehicle_id, driver_id = p_driver_id, status = 'confirmed', confirmed_at = coalesce(confirmed_at, now()),
         -- A new crew means a new email to the customer.
         assigned_sent_at = case when vehicle_id is distinct from p_vehicle_id or driver_id is distinct from p_driver_id then null else assigned_sent_at end
   where id = p_charter_id;
  return 'confirmed';
end;
$$;

-- Operators: finish (after pickup) or cancel a charter.
create function public.set_charter_status(p_charter_id uuid, p_status text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_charter public.charters%rowtype;
begin
  if not public.is_operator() then
    raise exception 'NOT_OPERATOR' using errcode = '42501';
  end if;
  select * into v_charter from public.charters where id = p_charter_id for update;
  if v_charter.id is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if p_status = 'completed' and v_charter.status = 'confirmed' and v_charter.pickup_at <= now() then
    update public.charters set status = 'completed', completed_at = now() where id = p_charter_id;
  elsif p_status = 'cancelled' and v_charter.status in ('paid', 'confirmed') then
    update public.charters set status = 'cancelled', cancelled_at = now() where id = p_charter_id;
  else
    raise exception 'BAD_STEP' using errcode = '22023';
  end if;
  return p_status;
end;
$$;

-- The customer's view of the crew: vehicle name and plate, driver's first name and experience.
create function public.charter_crew(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'vehicle_name', v.name,
    'plate_number', v.plate_number,
    'driver_first_name', split_part(d.full_name, ' ', 1),
    'driver_years', d.years_driving
  )
    from public.charters c
    join public.vehicles v on v.id = c.vehicle_id
    join public.drivers d on d.id = c.driver_id
   where c.code = upper(trim(p_code))
     and (c.customer_id = (select auth.uid()) or public.is_operator());
$$;

revoke all on function private.charter_fleet(uuid) from public;
revoke all on function private.charters_holding(uuid, timestamptz, timestamptz, uuid) from public;
revoke all on function public.charter_vehicles_free(text, timestamptz, timestamptz) from public;
revoke all on function public.create_charter(uuid, text, text, text, text, timestamptz, timestamptz, integer, integer, text, text, text, text, integer) from public, anon, authenticated;
revoke all on function public.confirm_charter_payment(uuid, integer, text, text) from public, anon, authenticated;
revoke all on function public.assign_charter(uuid, uuid, uuid) from public, anon;
revoke all on function public.set_charter_status(uuid, text) from public, anon;
revoke all on function public.charter_crew(text) from public, anon;
grant execute on function public.charter_vehicles_free(text, timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.create_charter(uuid, text, text, text, text, timestamptz, timestamptz, integer, integer, text, text, text, text, integer) to service_role;
grant execute on function public.confirm_charter_payment(uuid, integer, text, text) to service_role;
grant execute on function public.assign_charter(uuid, uuid, uuid) to authenticated;
grant execute on function public.set_charter_status(uuid, text) to authenticated;
grant execute on function public.charter_crew(text) to authenticated;
