-- =============================================================================
-- Jeje: initial schema
--
-- Why this migration exists: it creates the whole data model for milestone 1
-- (vehicle types with seat layouts, routes, vehicles, trips, bookings, tickets,
-- operators) plus row-level security.
--
-- Key rules enforced here, not in the frontend:
--   * Money is whole naira in integer columns (price_per_seat_ngn).
--   * Timestamps are timestamptz (stored UTC, displayed in Africa/Lagos).
--   * unique (trip_id, seat_number) on tickets is the source of truth against
--     double-booking.
--   * A ticket's seat must exist in its vehicle type's layout.
--   * Only operators may write routes, vehicles, and trips (RLS).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Seat layout helpers
--
-- Layout JSON shape (stored on vehicle_types.layout):
-- {
--   "columns": 5,                                 -- grid width, aisle included
--   "front":   { "driver": "left", "door": "right" },
--   "rows": [
--     { "row": 1, "cells": ["A", "B", null, "C", "D"] },   -- null = aisle / gap
--     ...
--   ]
-- }
-- A seat number is the row number followed by the letter, e.g. "4B", "13A".
-- -----------------------------------------------------------------------------

create function public.layout_seats(layout jsonb)
returns table (row_no integer, col_index integer, letter text, seat_number text)
language sql
immutable
set search_path = ''
as $$
  select
    (r.value ->> 'row')::integer          as row_no,
    (c.ordinality - 1)::integer           as col_index,
    c.cell                                as letter,
    (r.value ->> 'row') || c.cell         as seat_number
  from jsonb_array_elements(layout -> 'rows') as r(value)
  cross join lateral jsonb_array_elements_text(r.value -> 'cells')
    with ordinality as c(cell, ordinality)
  where c.cell is not null
  order by row_no, col_index;
$$;

comment on function public.layout_seats(jsonb) is
  'Expands a vehicle layout into one row per seat (row, column, letter, seat number).';

create function public.layout_is_valid(layout jsonb, expected_seats integer)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select
    jsonb_typeof(layout -> 'rows') = 'array'
    and jsonb_typeof(layout -> 'columns') = 'number'
    -- every row is a positive integer and has exactly `columns` cells
    and not exists (
      select 1
      from jsonb_array_elements(layout -> 'rows') as r(value)
      where jsonb_typeof(r.value -> 'row') <> 'number'
         or (r.value ->> 'row')::integer < 1
         or jsonb_typeof(r.value -> 'cells') <> 'array'
         or jsonb_array_length(r.value -> 'cells') <> (layout ->> 'columns')::integer
    )
    -- every seat letter is a single capital letter
    and not exists (
      select 1 from public.layout_seats(layout) s where s.letter !~ '^[A-Z]$'
    )
    -- seat numbers are unique and add up to the vehicle's seat count
    and (select count(*) from public.layout_seats(layout)) = expected_seats
    and (select count(distinct seat_number) from public.layout_seats(layout)) = expected_seats;
$$;

comment on function public.layout_is_valid(jsonb, integer) is
  'True when a layout is well formed and has exactly expected_seats unique seats.';

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------

create table public.vehicle_types (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z][a-z0-9-]*$'),
  name        text not null unique,
  seat_count  integer not null check (seat_count > 0),
  description text not null default '',
  amenities   text[] not null default '{}',
  layout      jsonb not null,
  created_at  timestamptz not null default now(),
  constraint vehicle_types_layout_valid check (public.layout_is_valid(layout, seat_count))
);

comment on table public.vehicle_types is
  'Fixed vehicle classes. seat_count and layout drive every seat map; never hard-code seats in the UI.';

create table public.routes (
  id                   uuid primary key default gen_random_uuid(),
  origin               text not null check (length(trim(origin)) > 0),
  origin_terminal      text not null check (length(trim(origin_terminal)) > 0),
  destination          text not null check (length(trim(destination)) > 0),
  destination_terminal text not null check (length(trim(destination_terminal)) > 0),
  distance_km          integer not null check (distance_km > 0),
  created_at           timestamptz not null default now(),
  constraint routes_distinct_ends check (lower(origin) <> lower(destination)),
  constraint routes_unique_pair unique (origin, destination)
);

create table public.vehicles (
  id              uuid primary key default gen_random_uuid(),
  vehicle_type_id uuid not null references public.vehicle_types (id) on delete restrict,
  name            text not null check (length(trim(name)) > 0),
  plate_number    text not null unique check (plate_number ~ '^[A-Z0-9-]{4,12}$'),
  has_toilet      boolean not null default false,
  created_at      timestamptz not null default now()
);

comment on column public.vehicles.has_toilet is
  'On-board toilet. Only some coaches have one, so it lives on the vehicle, not the type.';

create table public.trips (
  id                 uuid primary key default gen_random_uuid(),
  route_id           uuid not null references public.routes (id) on delete restrict,
  vehicle_id         uuid not null references public.vehicles (id) on delete restrict,
  departure_at       timestamptz not null,
  price_per_seat_ngn integer not null check (price_per_seat_ngn > 0 and price_per_seat_ngn <= 10000000),
  created_at         timestamptz not null default now(),
  -- one vehicle cannot leave twice at the same moment
  constraint trips_vehicle_departure_unique unique (vehicle_id, departure_at)
);

comment on column public.trips.price_per_seat_ngn is 'Whole naira. Never a float.';

create index trips_route_departure_idx on public.trips (route_id, departure_at);
create index trips_departure_idx on public.trips (departure_at);

create type public.booking_status as enum ('held', 'paid', 'expired');

create table public.bookings (
  id             uuid primary key default gen_random_uuid(),
  reference_code text not null unique check (reference_code ~ '^JJ-[A-HJ-NP-Z2-9]{6}$'),
  trip_id        uuid not null references public.trips (id) on delete restrict,
  passenger_name text check (passenger_name is null or length(trim(passenger_name)) between 2 and 120),
  phone          text check (phone is null or phone ~ '^\+234[789][01][0-9]{8}$'),
  email          text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  status         public.booking_status not null default 'held',
  expires_at     timestamptz,
  paid_at        timestamptz,
  created_at     timestamptz not null default now(),
  -- a hold must have an expiry time
  constraint bookings_held_has_expiry check (status <> 'held' or expires_at is not null),
  -- a paid booking must have full passenger details and a payment time
  constraint bookings_paid_complete check (
    status <> 'paid'
    or (passenger_name is not null and phone is not null and email is not null and paid_at is not null)
  ),
  -- lets tickets reference (booking, trip) together so a ticket's trip always matches its booking's
  constraint bookings_id_trip_unique unique (id, trip_id)
);

comment on column public.bookings.reference_code is
  'Passenger-facing lookup code, e.g. JJ-4KQ9TX. Alphabet skips 0/O and 1/I.';
comment on column public.bookings.expires_at is
  'End of the 10-minute seat hold. A held booking past this time no longer blocks seats.';

create index bookings_trip_status_idx on public.bookings (trip_id, status);
create index bookings_held_expiry_idx on public.bookings (expires_at) where status = 'held';

create table public.tickets (
  id            uuid primary key default gen_random_uuid(),
  booking_id    uuid not null,
  trip_id       uuid not null,
  seat_number   text not null check (seat_number ~ '^[1-9][0-9]?[A-Z]$'),
  ticket_number text not null unique check (ticket_number ~ '^TKT-[A-HJ-NP-Z2-9]{6}$'),
  created_at    timestamptz not null default now(),
  constraint tickets_booking_fk foreign key (booking_id, trip_id)
    references public.bookings (id, trip_id) on delete cascade,
  -- THE double-booking guard: one ticket per seat per trip
  constraint tickets_trip_seat_unique unique (trip_id, seat_number)
);

comment on table public.tickets is
  'One row per seat. Rows exist for held and paid bookings; expired holds have their tickets deleted, which frees the seat.';

create index tickets_booking_idx on public.tickets (booking_id);

create table public.operators (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null,
  created_at timestamptz not null default now()
);

comment on table public.operators is
  'Supabase auth users who may manage routes, vehicles, and trips. Add rows with the service role or SQL editor.';

-- -----------------------------------------------------------------------------
-- Integrity triggers
-- -----------------------------------------------------------------------------

-- A ticket's seat must exist on the trip's vehicle.
create function public.tickets_check_seat_exists()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.trips t
    join public.vehicles v       on v.id = t.vehicle_id
    join public.vehicle_types vt on vt.id = v.vehicle_type_id
    cross join lateral public.layout_seats(vt.layout) s
    where t.id = new.trip_id
      and s.seat_number = new.seat_number
  ) then
    raise exception 'Seat % does not exist on this vehicle', new.seat_number
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger tickets_check_seat_exists
  before insert or update of seat_number, trip_id on public.tickets
  for each row execute function public.tickets_check_seat_exists();

-- Swapping a trip's vehicle must not orphan seats that are already sold or held.
create function public.trips_check_vehicle_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.tickets tk
    where tk.trip_id = new.id
      and tk.seat_number not in (
        select s.seat_number
        from public.vehicles v
        join public.vehicle_types vt on vt.id = v.vehicle_type_id
        cross join lateral public.layout_seats(vt.layout) s
        where v.id = new.vehicle_id
      )
  ) then
    raise exception 'This trip has tickets for seats that the new vehicle does not have'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger trips_check_vehicle_change
  before update of vehicle_id on public.trips
  for each row
  when (old.vehicle_id is distinct from new.vehicle_id)
  execute function public.trips_check_vehicle_change();

-- -----------------------------------------------------------------------------
-- Roles and row-level security
-- -----------------------------------------------------------------------------

create function public.is_operator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.operators o where o.user_id = (select auth.uid())
  );
$$;

comment on function public.is_operator() is
  'True when the signed-in user is an operator. Security definer so RLS policies can call it without exposing the operators table.';

alter table public.vehicle_types enable row level security;
alter table public.routes        enable row level security;
alter table public.vehicles      enable row level security;
alter table public.trips         enable row level security;
alter table public.bookings      enable row level security;
alter table public.tickets       enable row level security;
alter table public.operators     enable row level security;

-- Catalogue data: anyone can read. Vehicle types are fixed and have no write policy at all.
create policy "Anyone can read vehicle types"
  on public.vehicle_types for select to anon, authenticated using (true);

create policy "Anyone can read routes"
  on public.routes for select to anon, authenticated using (true);
create policy "Operators can add routes"
  on public.routes for insert to authenticated with check ((select public.is_operator()));
create policy "Operators can edit routes"
  on public.routes for update to authenticated
  using ((select public.is_operator())) with check ((select public.is_operator()));
create policy "Operators can delete routes"
  on public.routes for delete to authenticated using ((select public.is_operator()));

create policy "Anyone can read vehicles"
  on public.vehicles for select to anon, authenticated using (true);
create policy "Operators can add vehicles"
  on public.vehicles for insert to authenticated with check ((select public.is_operator()));
create policy "Operators can edit vehicles"
  on public.vehicles for update to authenticated
  using ((select public.is_operator())) with check ((select public.is_operator()));
create policy "Operators can delete vehicles"
  on public.vehicles for delete to authenticated using ((select public.is_operator()));

create policy "Anyone can read trips"
  on public.trips for select to anon, authenticated using (true);
create policy "Operators can add trips"
  on public.trips for insert to authenticated with check ((select public.is_operator()));
create policy "Operators can edit trips"
  on public.trips for update to authenticated
  using ((select public.is_operator())) with check ((select public.is_operator()));
create policy "Operators can delete trips"
  on public.trips for delete to authenticated using ((select public.is_operator()));

-- Bookings and tickets hold passenger details, so there is no direct public read.
-- Passengers create holds, pay, and look up bookings through security-definer
-- functions (added in milestone 4) that check expiry and return only what is needed.
create policy "Operators can read bookings"
  on public.bookings for select to authenticated using ((select public.is_operator()));
create policy "Operators can read tickets"
  on public.tickets for select to authenticated using ((select public.is_operator()));

create policy "Operators can read their own operator row"
  on public.operators for select to authenticated using (user_id = (select auth.uid()));
