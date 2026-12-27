-- =============================================================================
-- Jeje: owner role, drivers, and schedule rules (Milestone 11, part 1)
--
-- Why this migration exists:
--  * The owner doesn't want staff (or anyone else) to see how much money Jeje
--    makes. Operators now have a role: "owner" sees revenue, payments, promo
--    codes, settings, and staff; "staff" run trips and bookings only. This is
--    enforced here, not just hidden in the UI: the operator functions return
--    no money figures to staff, direct reads of bookings are owner-only, and
--    promo codes and settings are owner-only.
--  * Every existing operator becomes an owner (today that is the owner's own
--    account and the demo operator). New staff are added from the console.
--  * Drivers: each trip can have a driver. Passengers see a small driver and
--    vehicle card on their ticket (first name and years driving only).
--  * routes.duration_minutes: planned driving time, needed to check driver and
--    vehicle schedules. Existing routes are filled in at 70 km/h on average.
--  * operator_settings: one row of schedule limits the owner can change. The
--    defaults follow FRSC guidance for commercial drivers: at most 5 hours of
--    continuous driving, a 30-minute break every 3 hours, at least 8 hours'
--    rest in any 24 hours, and at most 12.5 hours of driving a day.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Roles
-- -----------------------------------------------------------------------------
alter table public.operators
  add column role text not null default 'staff' check (role in ('owner', 'staff'));

update public.operators set role = 'owner';

comment on column public.operators.role is
  'owner: everything, including money, promo codes, settings, and staff. staff: trips, routes, vehicles, drivers, bookings without money.';

create function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.operators o where o.user_id = (select auth.uid()) and o.role = 'owner'
  );
$$;

revoke execute on function public.is_owner() from public;
grant execute on function public.is_owner() to anon, authenticated, service_role;

-- Owners see and manage the whole team; staff still see only their own row.
create policy "Owners read all operators"
  on public.operators for select to authenticated using ((select public.is_owner()));
create policy "Owners change operator roles"
  on public.operators for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));
create policy "Owners remove other operators"
  on public.operators for delete to authenticated
  using ((select public.is_owner()) and user_id <> (select auth.uid()));
grant update (role, full_name), delete on public.operators to authenticated;

-- There must always be at least one owner.
create function private.keep_an_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (tg_op = 'DELETE' and old.role = 'owner') or (tg_op = 'UPDATE' and old.role = 'owner' and new.role <> 'owner') then
    if not exists (select 1 from public.operators where role = 'owner' and user_id <> old.user_id) then
      raise exception 'Jeje needs at least one owner' using errcode = 'check_violation';
    end if;
  end if;
  return coalesce(new, old);
end;
$$;

create trigger operators_keep_an_owner
  before update or delete on public.operators
  for each row execute function private.keep_an_owner();

-- Money is owner-only: staff read bookings through the functions below.
drop policy "Operators can read bookings" on public.bookings;
create policy "Owners can read bookings"
  on public.bookings for select to authenticated using ((select public.is_owner()));

-- Promo codes are a money setting: owner only.
drop policy "Operators read promo codes" on public.promo_codes;
drop policy "Operators add promo codes" on public.promo_codes;
drop policy "Operators change promo codes" on public.promo_codes;
drop policy "Operators delete unused promo codes" on public.promo_codes;
create policy "Owners read promo codes"
  on public.promo_codes for select to authenticated using ((select public.is_owner()));
create policy "Owners add promo codes"
  on public.promo_codes for insert to authenticated with check ((select public.is_owner()));
create policy "Owners change promo codes"
  on public.promo_codes for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));
create policy "Owners delete unused promo codes"
  on public.promo_codes for delete to authenticated using ((select public.is_owner()) and uses = 0);

-- -----------------------------------------------------------------------------
-- Operator functions: no money for staff
-- -----------------------------------------------------------------------------
create or replace function public.operator_trip_list(p_from timestamptz, p_to timestamptz)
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
declare
  v_owner boolean := public.is_owner();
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
    case when v_owner then coalesce(pay.revenue, 0)::bigint end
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

create or replace function public.operator_dashboard(p_day date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_start timestamptz := (p_day::timestamp) at time zone 'Africa/Lagos';
  v_end   timestamptz := ((p_day + 1)::timestamp) at time zone 'Africa/Lagos';
  v_owner boolean := public.is_owner();
  v_result jsonb;
begin
  perform private.require_operator();

  select jsonb_build_object(
    'day', p_day,
    'is_owner', v_owner,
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
    'revenue_today_ngn', case when v_owner then (
      select coalesce(sum(b.amount_paid_ngn), 0)
      from public.bookings b
      where b.status = 'paid' and b.paid_at >= v_start and b.paid_at < v_end
    ) end,
    'live_holds', (select count(*) from public.bookings b where b.status = 'held' and b.expires_at > now()),
    'upcoming_trips', (select count(*) from public.trips t where t.departure_at > now())
  ) into v_result;

  return v_result;
end;
$$;

create or replace function public.operator_trip_bookings(p_trip_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_owner boolean := public.is_owner();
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
      'payment_method',    case when v_owner then b.payment_method end,
      'amount_paid_ngn',   case when v_owner then b.amount_paid_ngn end,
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

-- -----------------------------------------------------------------------------
-- Route driving time
-- -----------------------------------------------------------------------------
alter table public.routes add column duration_minutes integer check (duration_minutes between 10 and 1440);
update public.routes set duration_minutes = greatest(10, round(distance_km / 70.0 * 60)::int) where duration_minutes is null;
alter table public.routes alter column duration_minutes set not null;

-- New routes without a driving time get one from the distance (70 km/h on average).
create function private.routes_default_duration()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.duration_minutes is null then
    new.duration_minutes := greatest(10, round(new.distance_km / 70.0 * 60)::int);
  end if;
  return new;
end;
$$;

create trigger routes_default_duration
  before insert or update on public.routes
  for each row execute function private.routes_default_duration();

comment on column public.routes.duration_minutes is
  'Planned driving time, without breaks. Used for driver and vehicle schedules and arrival times.';

-- -----------------------------------------------------------------------------
-- Drivers
-- -----------------------------------------------------------------------------
create table public.drivers (
  id             uuid primary key default gen_random_uuid(),
  full_name      text not null check (length(trim(full_name)) between 2 and 120),
  phone          text not null check (phone ~ '^\+234[789][01][0-9]{8}$'),
  licence_number text not null unique check (licence_number ~ '^[A-Z0-9-]{6,20}$'),
  years_driving  integer not null default 0 check (years_driving between 0 and 60),
  active         boolean not null default true,
  created_at     timestamptz not null default now()
);

comment on table public.drivers is
  'Jeje drivers. Operators manage them; passengers only ever see a first name and years of experience, through get_hold.';

alter table public.drivers enable row level security;
create policy "Operators read drivers" on public.drivers for select to authenticated using ((select public.is_operator()));
create policy "Operators add drivers" on public.drivers for insert to authenticated with check ((select public.is_operator()));
create policy "Operators edit drivers" on public.drivers for update to authenticated
  using ((select public.is_operator())) with check ((select public.is_operator()));
create policy "Operators delete drivers" on public.drivers for delete to authenticated using ((select public.is_operator()));
grant select, insert, update, delete on public.drivers to authenticated;
grant select, insert, update, delete on public.drivers to service_role;

alter table public.trips add column driver_id uuid references public.drivers (id) on delete set null;
create index trips_driver_departure_idx on public.trips (driver_id, departure_at) where driver_id is not null;

-- -----------------------------------------------------------------------------
-- Schedule limits (one row, owner edits)
-- -----------------------------------------------------------------------------
create table public.operator_settings (
  id                             integer primary key default 1 check (id = 1),
  max_continuous_driving_minutes integer not null default 300 check (max_continuous_driving_minutes between 60 and 600),
  break_every_minutes            integer not null default 180 check (break_every_minutes between 30 and 600),
  break_minutes                  integer not null default 30 check (break_minutes between 5 and 120),
  min_rest_minutes               integer not null default 480 check (min_rest_minutes between 240 and 960),
  max_daily_driving_minutes      integer not null default 750 check (max_daily_driving_minutes between 120 and 960),
  vehicle_turnaround_minutes     integer not null default 60 check (vehicle_turnaround_minutes between 0 and 600),
  updated_at                     timestamptz not null default now(),
  constraint operator_settings_break_before_limit check (break_every_minutes <= max_continuous_driving_minutes)
);

comment on table public.operator_settings is
  'Driver and vehicle schedule limits. Defaults follow FRSC guidance for commercial drivers; the owner can change them.';

insert into public.operator_settings (id) values (1) on conflict do nothing;

alter table public.operator_settings enable row level security;
create policy "Operators read settings" on public.operator_settings for select to authenticated using ((select public.is_operator()));
create policy "Owners change settings" on public.operator_settings for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));
grant select, update on public.operator_settings to authenticated;
grant select, insert, update on public.operator_settings to service_role;
