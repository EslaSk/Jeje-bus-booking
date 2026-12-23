-- =============================================================================
-- Jeje: passenger accounts
--
-- Why this migration exists: milestone 8 makes passengers register before they
-- book (searching and looking at seat maps stay open to everyone).
--
--  * passengers: one row per registered passenger, keyed by the Supabase auth
--    user. created_at is the sign-up date that the yearly loyalty reset
--    (milestone 9) counts from.
--  * Nigerians give their NIN (11 digits); everyone else gives a passport
--    number and the issuing country. Only the format is checked: there is no
--    paid identity verification yet. The number is personal data under the
--    Nigeria Data Protection Act, so row-level security lets a passenger read
--    and change only their own row. Operators get no policy on this table.
--    The app shows only the last four characters.
--  * saved_passengers: people a passenger books for often (a parent, a child),
--    so the booking form can be filled in one tap. Own rows only.
--  * bookings.passenger_id links a booking to the account that made it.
--    Bookings made before accounts existed keep a null passenger_id and are
--    still found by reference + email or phone.
--  * create_hold now refuses anyone who is not signed in with a complete
--    passenger profile (SIGN_IN_REQUIRED / PROFILE_INCOMPLETE), so the
--    "register to book" rule holds even if the website check is bypassed.
-- =============================================================================

create table public.passengers (
  user_id          uuid primary key references auth.users (id) on delete cascade,
  full_name        text not null check (length(trim(full_name)) between 2 and 120),
  phone            text not null check (phone ~ '^\+234[789][01][0-9]{8}$'),
  nationality      text not null check (nationality in ('nigerian', 'foreign')),
  id_type          text not null check (id_type in ('nin', 'passport')),
  id_number        text not null,
  passport_country text check (passport_country is null or length(trim(passport_country)) between 2 and 56),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  -- Nigerians use their NIN; foreign passengers use a passport and say who issued it.
  constraint passengers_id_matches_nationality check (
    (nationality = 'nigerian' and id_type = 'nin' and id_number ~ '^[0-9]{11}$' and passport_country is null)
    or (nationality = 'foreign' and id_type = 'passport' and id_number ~ '^[A-Z0-9]{6,12}$' and passport_country is not null)
  ),
  -- One identity number per account, so points and promotions can't be farmed with extra accounts.
  constraint passengers_id_unique unique (id_type, id_number)
);

comment on table public.passengers is
  'Registered passengers. Holds a NIN or passport number: readable only by the passenger themself (RLS).';
comment on column public.passengers.created_at is
  'Sign-up date. The yearly loyalty reset counts 365-day years from here.';
comment on column public.passengers.id_number is
  'NIN (11 digits) or passport number. Format-checked only, not verified. Never shown in full, never on tickets or emails.';

create function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger passengers_touch_updated_at
  before update on public.passengers
  for each row execute function private.touch_updated_at();

-- The sign-up date can never be moved (it anchors the loyalty year), and the
-- identity number is fixed once given (changing it goes through support), so
-- one person can't swap identities between accounts to farm rewards.
create function private.passengers_keep_created_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.created_at       := old.created_at;
  new.user_id          := old.user_id;
  new.nationality      := old.nationality;
  new.id_type          := old.id_type;
  new.id_number        := old.id_number;
  new.passport_country := old.passport_country;
  return new;
end;
$$;

create trigger passengers_keep_created_at
  before update on public.passengers
  for each row execute function private.passengers_keep_created_at();

alter table public.passengers enable row level security;

create policy "Passengers read their own profile"
  on public.passengers for select to authenticated using (user_id = (select auth.uid()));
create policy "Passengers create their own profile"
  on public.passengers for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Passengers update their own profile"
  on public.passengers for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- No delete policy: deleting the account (server side, service role) removes the row by cascade.

grant select, insert, update on public.passengers to authenticated;

-- -----------------------------------------------------------------------------
-- Saved passengers
-- -----------------------------------------------------------------------------

create table public.saved_passengers (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references public.passengers (user_id) on delete cascade,
  full_name  text not null check (length(trim(full_name)) between 2 and 120),
  phone      text not null check (phone ~ '^\+234[789][01][0-9]{8}$'),
  email      text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_at timestamptz not null default now(),
  constraint saved_passengers_unique unique (owner_id, full_name, phone)
);

create index saved_passengers_owner_idx on public.saved_passengers (owner_id);

alter table public.saved_passengers enable row level security;

create policy "Passengers read their saved passengers"
  on public.saved_passengers for select to authenticated using (owner_id = (select auth.uid()));
create policy "Passengers add saved passengers"
  on public.saved_passengers for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "Passengers remove saved passengers"
  on public.saved_passengers for delete to authenticated using (owner_id = (select auth.uid()));

grant select, insert, delete on public.saved_passengers to authenticated;

-- Keep the list short.
create function private.saved_passengers_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.saved_passengers where owner_id = new.owner_id) >= 10 then
    raise exception 'SAVED_LIMIT' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger saved_passengers_limit
  before insert on public.saved_passengers
  for each row execute function private.saved_passengers_limit();

-- -----------------------------------------------------------------------------
-- Bookings belong to a passenger account
-- -----------------------------------------------------------------------------

alter table public.bookings
  add column passenger_id uuid references public.passengers (user_id) on delete set null;

comment on column public.bookings.passenger_id is
  'The account that made the booking. Null for bookings made before accounts, or after the account was deleted.';

create index bookings_passenger_idx on public.bookings (passenger_id, created_at desc) where passenger_id is not null;

-- A passenger can read their own bookings and those bookings' tickets (account page).
create policy "Passengers read their own bookings"
  on public.bookings for select to authenticated using (passenger_id = (select auth.uid()));
create policy "Passengers read tickets on their own bookings"
  on public.tickets for select to authenticated using (
    exists (select 1 from public.bookings b where b.id = tickets.booking_id and b.passenger_id = (select auth.uid()))
  );

grant select on public.bookings, public.tickets to authenticated;

-- Server-side admin access (deleting an account, the cancellation function).
grant select, insert, update, delete on public.passengers, public.saved_passengers to service_role;

create function public.is_passenger()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.passengers p where p.user_id = (select auth.uid()));
$$;

comment on function public.is_passenger() is
  'True when the signed-in user has a complete passenger profile.';

revoke execute on function public.is_passenger() from public;
grant execute on function public.is_passenger() to anon, authenticated;

-- -----------------------------------------------------------------------------
-- create_hold: same as before, but only for signed-in passengers, and the new
-- booking is linked to their account.
-- -----------------------------------------------------------------------------

create or replace function public.create_hold(
  p_trip_id            uuid,
  p_seats              text[],
  p_reference_code     text,
  p_ticket_numbers     text[],
  p_replace_booking_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_hold_minutes constant integer := 10;
  c_max_seats    constant integer := 6;
  v_user         uuid := (select auth.uid());
  v_departure    timestamptz;
  v_seats        text[];
  v_bad          text;
  v_taken        text[];
  v_booking_id   uuid;
  v_expires_at   timestamptz;
  v_detail       text;
  v_constraint   text;
begin
  -- Register to book: the website checks this too, but this is the real rule.
  if v_user is null then
    raise exception 'SIGN_IN_REQUIRED';
  end if;
  if not exists (select 1 from public.passengers p where p.user_id = v_user) then
    raise exception 'PROFILE_INCOMPLETE';
  end if;

  -- Normalise: upper case, no duplicates, stable order.
  select coalesce(array_agg(s order by s), '{}')
    into v_seats
    from (select distinct upper(trim(x)) as s from unnest(coalesce(p_seats, '{}')) x) d;

  if cardinality(v_seats) = 0 then
    raise exception 'NO_SEATS';
  end if;
  if cardinality(v_seats) > c_max_seats then
    raise exception 'TOO_MANY_SEATS';
  end if;
  if p_ticket_numbers is null
     or cardinality(p_ticket_numbers) <> cardinality(v_seats)
     or (select count(distinct t) from unnest(p_ticket_numbers) t) <> cardinality(v_seats) then
    raise exception 'BAD_CODES';
  end if;

  -- Lock the trip row so its vehicle cannot change underneath the hold.
  select t.departure_at into v_departure
    from public.trips t
   where t.id = p_trip_id
     for share;
  if not found then
    raise exception 'TRIP_NOT_FOUND';
  end if;
  if v_departure <= now() then
    raise exception 'TRIP_DEPARTED';
  end if;

  select s into v_bad
    from unnest(v_seats) s
   where s not in (
     select ls.seat_number
       from public.trips t
       join public.vehicles v       on v.id = t.vehicle_id
       join public.vehicle_types vt on vt.id = v.vehicle_type_id
       cross join lateral public.layout_seats(vt.layout) ls
      where t.id = p_trip_id
   )
   limit 1;
  if v_bad is not null then
    raise exception 'BAD_SEAT:%', v_bad;
  end if;

  -- Run-out holds on this trip must not block anyone.
  perform private.expire_holds(p_trip_id);

  -- The passenger is changing their selection: give back their old seats first
  -- (only a hold of their own, or an older hold with no account).
  if p_replace_booking_id is not null then
    if exists (
      select 1 from public.bookings
       where id = p_replace_booking_id and (passenger_id is null or passenger_id = v_user)
    ) then
      perform private.release(p_replace_booking_id);
    end if;
  end if;

  -- Friendly early check. The unique constraint below is still the real guard.
  select array_agg(tk.seat_number order by tk.seat_number) into v_taken
    from public.tickets tk
   where tk.trip_id = p_trip_id
     and tk.seat_number = any (v_seats);
  if v_taken is not null then
    raise exception 'SEAT_TAKEN:%', array_to_string(v_taken, ',');
  end if;

  v_expires_at := now() + make_interval(mins => c_hold_minutes);

  begin
    insert into public.bookings (reference_code, trip_id, status, expires_at, passenger_id)
    values (p_reference_code, p_trip_id, 'held', v_expires_at, v_user)
    returning id into v_booking_id;

    insert into public.tickets (booking_id, trip_id, seat_number, ticket_number)
    select v_booking_id, p_trip_id, s.seat, p_ticket_numbers[s.ord]
      from unnest(v_seats) with ordinality as s(seat, ord);
  exception
    when unique_violation then
      get stacked diagnostics v_detail = pg_exception_detail, v_constraint = constraint_name;
      if v_constraint = 'tickets_trip_seat_unique' then
        raise exception 'SEAT_TAKEN:%', coalesce(substring(v_detail from ', ([0-9]+[A-Z])\)'), '');
      end if;
      raise exception 'CODE_COLLISION';
    when check_violation then
      raise exception 'BAD_CODES';
  end;

  return jsonb_build_object(
    'booking_id',     v_booking_id,
    'reference_code', p_reference_code,
    'expires_at',     v_expires_at,
    'seats',          to_jsonb(v_seats)
  );
end;
$$;

comment on function public.create_hold(uuid, text[], text, text[], uuid) is
  'Holds seats on a trip for 10 minutes in one transaction, for a signed-in passenger. Raises SEAT_TAKEN:<seats> when any seat is gone.';

-- Anonymous visitors may still call it (they get SIGN_IN_REQUIRED), so the grant is unchanged.
revoke execute on function public.create_hold(uuid, text[], text, text[], uuid) from public;
grant execute on function public.create_hold(uuid, text[], text, text[], uuid) to anon, authenticated;
