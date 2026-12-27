-- =============================================================================
-- Jeje: trip updates, ratings, waitlist, and the driver on the ticket
-- (Milestone 11, part 3)
-- =============================================================================
-- Why this migration:
--  * trip_updates: the terminal posts delays and departure news on a trip.
--    Passengers see them on their boarding pass and account, and delays are
--    emailed (emailed_at records that, so no one is emailed twice).
--  * trip_ratings: one rating per paid booking, after arrival. Operators see
--    the average per trip and overall.
--  * trip_waitlist: on a sold-out trip a passenger asks to be told when seats
--    free up. claim_waitlist_notifications hands due entries to the server
--    (service role) exactly once.
--  * get_hold now also returns the driver's first name and experience, the
--    latest trip updates, the arrival estimate, and the passenger's rating.
--    Only the first name: the driver's phone and licence stay private.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Trip updates
-- -----------------------------------------------------------------------------
create table public.trip_updates (
  id            uuid primary key default gen_random_uuid(),
  trip_id       uuid not null references public.trips (id) on delete cascade,
  kind          text not null check (kind in ('on_time', 'delayed', 'boarding', 'departed', 'arrived', 'notice')),
  delay_minutes integer check (delay_minutes between 5 and 720),
  message       text check (message is null or length(trim(message)) between 1 and 280),
  created_by    uuid references auth.users (id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  emailed_at    timestamptz,
  constraint trip_updates_delay_minutes check ((kind = 'delayed') = (delay_minutes is not null)),
  constraint trip_updates_notice_message check (kind <> 'notice' or message is not null)
);

comment on table public.trip_updates is
  'Departure news from the terminal. The newest row is the trip''s current status. Delays are emailed to paid passengers.';

create index trip_updates_trip_idx on public.trip_updates (trip_id, created_at desc);

alter table public.trip_updates enable row level security;
create policy "Operators read trip updates" on public.trip_updates for select to authenticated using ((select public.is_operator()));
create policy "Operators post trip updates" on public.trip_updates for insert to authenticated
  with check ((select public.is_operator()) and created_by = (select auth.uid()));
create policy "Operators remove trip updates" on public.trip_updates for delete to authenticated using ((select public.is_operator()));
grant select, insert, delete on public.trip_updates to authenticated;
grant select, insert, update, delete on public.trip_updates to service_role;

-- -----------------------------------------------------------------------------
-- Ratings
-- -----------------------------------------------------------------------------
create table public.trip_ratings (
  booking_id   uuid primary key references public.bookings (id) on delete cascade,
  trip_id      uuid not null references public.trips (id) on delete cascade,
  passenger_id uuid not null references public.passengers (user_id) on delete cascade,
  stars        smallint not null check (stars between 1 and 5),
  comment      text check (comment is null or length(trim(comment)) between 1 and 500),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index trip_ratings_trip_idx on public.trip_ratings (trip_id);
create index trip_ratings_created_idx on public.trip_ratings (created_at desc);

alter table public.trip_ratings enable row level security;
create policy "Passengers read their ratings, operators read all" on public.trip_ratings for select to authenticated
  using (passenger_id = (select auth.uid()) or (select public.is_operator()));
grant select on public.trip_ratings to authenticated;
grant select, insert, update, delete on public.trip_ratings to service_role;

-- Rate a trip you travelled on (paid, signed in, after the planned arrival).
create function public.rate_trip(p_reference text, p_stars integer, p_comment text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_booking public.bookings%rowtype;
  v_arrival timestamptz;
begin
  select * into v_booking from public.bookings
   where reference_code = upper(trim(p_reference)) and passenger_id = v_uid and v_uid is not null;
  if v_booking.id is null or v_booking.status <> 'paid' then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  select t.departure_at + make_interval(mins => r.duration_minutes) into v_arrival
    from public.trips t join public.routes r on r.id = t.route_id
   where t.id = v_booking.trip_id;
  if v_arrival > now() then
    raise exception 'TOO_EARLY' using errcode = 'P0001';
  end if;

  insert into public.trip_ratings (booking_id, trip_id, passenger_id, stars, comment)
  values (v_booking.id, v_booking.trip_id, v_uid, p_stars, nullif(trim(p_comment), ''))
  on conflict (booking_id) do update
     set stars = excluded.stars, comment = excluded.comment, updated_at = now();
end;
$$;

-- -----------------------------------------------------------------------------
-- Waitlist
-- -----------------------------------------------------------------------------
create table public.trip_waitlist (
  trip_id      uuid not null references public.trips (id) on delete cascade,
  passenger_id uuid not null references public.passengers (user_id) on delete cascade,
  seats        smallint not null default 1 check (seats between 1 and 6),
  created_at   timestamptz not null default now(),
  notified_at  timestamptz,
  primary key (trip_id, passenger_id)
);

comment on table public.trip_waitlist is
  'Passengers waiting for seats on a sold-out trip. notified_at is set once they have been told seats are free.';

create index trip_waitlist_due_idx on public.trip_waitlist (trip_id) where notified_at is null;

alter table public.trip_waitlist enable row level security;
create policy "Passengers read their waitlist, operators read all" on public.trip_waitlist for select to authenticated
  using (passenger_id = (select auth.uid()) or (select public.is_operator()));
create policy "Passengers leave a waitlist" on public.trip_waitlist for delete to authenticated
  using (passenger_id = (select auth.uid()));
grant select, delete on public.trip_waitlist to authenticated;
grant select, insert, update, delete on public.trip_waitlist to service_role;

-- Join (or change the seat count on) a trip's waitlist. Only when the trip
-- doesn't have that many seats free, so the waitlist never replaces booking.
create function public.join_waitlist(p_trip_id uuid, p_seats integer default 1)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_listing record;
begin
  if v_uid is null then
    raise exception 'SIGN_IN_REQUIRED' using errcode = '42501';
  end if;
  if not exists (select 1 from public.passengers where user_id = v_uid) then
    raise exception 'PROFILE_INCOMPLETE' using errcode = '42501';
  end if;
  select l.departure_at, l.seats_left into v_listing from private.trip_listings l where l.trip_id = p_trip_id;
  if v_listing is null or v_listing.departure_at <= now() then
    raise exception 'TRIP_NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_listing.seats_left >= p_seats then
    raise exception 'SEATS_AVAILABLE' using errcode = 'P0001';
  end if;

  insert into public.trip_waitlist (trip_id, passenger_id, seats)
  values (p_trip_id, v_uid, p_seats)
  on conflict (trip_id, passenger_id) do update set seats = excluded.seats, notified_at = null;
end;
$$;

-- Server only: entries whose seats are free now, marked as notified in the
-- same statement so two runs never email the same person.
create function public.claim_waitlist_notifications(p_trip_id uuid default null)
returns table (
  trip_id        uuid,
  passenger_id   uuid,
  seats          integer,
  seats_left     integer,
  email          text,
  full_name      text,
  origin         text,
  destination    text,
  departure_at   timestamptz
)
language sql
security definer
set search_path = ''
as $$
  with due as (
    select w.trip_id, w.passenger_id
      from public.trip_waitlist w
      join private.trip_listings l on l.trip_id = w.trip_id
     where w.notified_at is null
       and (p_trip_id is null or w.trip_id = p_trip_id)
       and l.departure_at > now()
       and l.seats_left >= w.seats
     for update of w skip locked
  ), claimed as (
    update public.trip_waitlist w
       set notified_at = now()
      from due
     where w.trip_id = due.trip_id and w.passenger_id = due.passenger_id
    returning w.trip_id, w.passenger_id, w.seats
  )
  select c.trip_id, c.passenger_id, c.seats::int, l.seats_left, u.email::text, p.full_name, l.origin, l.destination, l.departure_at
    from claimed c
    join private.trip_listings l on l.trip_id = c.trip_id
    join public.passengers p on p.user_id = c.passenger_id
    join auth.users u on u.id = c.passenger_id;
$$;

-- Paid bookings on a trip that still need a delay email for an update.
-- Server only (service role); returns contact details for the email.
create function public.claim_trip_update_emails(p_update_id uuid)
returns table (booking_id uuid, reference_code text, passenger_name text, email text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_trip uuid;
begin
  update public.trip_updates set emailed_at = now()
   where id = p_update_id and emailed_at is null and kind in ('delayed', 'notice')
  returning trip_id into v_trip;
  if v_trip is null then
    return;
  end if;
  return query
  select b.id, b.reference_code, b.passenger_name, b.email
    from public.bookings b
   where b.trip_id = v_trip and b.status = 'paid' and b.email is not null;
end;
$$;

revoke all on function public.rate_trip(text, integer, text) from public, anon;
revoke all on function public.join_waitlist(uuid, integer) from public, anon;
revoke all on function public.claim_waitlist_notifications(uuid) from public, anon, authenticated;
revoke all on function public.claim_trip_update_emails(uuid) from public, anon, authenticated;
grant execute on function public.rate_trip(text, integer, text) to authenticated;
grant execute on function public.join_waitlist(uuid, integer) to authenticated;
grant execute on function public.claim_waitlist_notifications(uuid) to service_role;
grant execute on function public.claim_trip_update_emails(uuid) to service_role;

-- -----------------------------------------------------------------------------
-- get_hold: plus driver, updates, arrival estimate, and rating
-- -----------------------------------------------------------------------------
create or replace function public.get_hold(p_booking_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if exists (
    select 1 from public.bookings
     where id = p_booking_id and status = 'held' and expires_at <= now()
  ) then
    perform private.release(p_booking_id);
  end if;

  select jsonb_build_object(
    'booking_id',           b.id,
    'reference_code',       b.reference_code,
    'status',               b.status,
    'expires_at',           b.expires_at,
    'paid_at',              b.paid_at,
    'passenger_name',       b.passenger_name,
    'phone',                b.phone,
    'email',                b.email,
    'payment_method',       b.payment_method,
    'payment_reference',    b.payment_reference,
    'amount_paid_ngn',      b.amount_paid_ngn,
    'passenger_id',         b.passenger_id,
    'cancelled_at',         b.cancelled_at,
    'refund_ngn',           b.refund_ngn,
    'cancelled_seats',      to_jsonb(b.cancelled_seats),
    'subtotal_ngn',         b.subtotal_ngn,
    'loyalty_percent',      b.loyalty_percent,
    'promo_percent',        b.promo_percent,
    'discount_ngn',         b.discount_ngn,
    'upgrade_discount_ngn', b.upgrade_discount_ngn,
    'promo', case when pc.id is null then null else jsonb_build_object(
      'code', pc.code, 'percent', pc.percent, 'description', pc.description
    ) end,
    'trip', jsonb_build_object(
      'id',                   t.id,
      'departure_at',         t.departure_at,
      'price_per_seat_ngn',   t.price_per_seat_ngn,
      'origin',               r.origin,
      'origin_terminal',      r.origin_terminal,
      'destination',          r.destination,
      'destination_terminal', r.destination_terminal,
      'duration_minutes',     r.duration_minutes,
      'vehicle_type_slug',    vt.slug,
      'vehicle_type_name',    vt.name,
      'vehicle_name',         v.name,
      'plate_number',         v.plate_number,
      'has_toilet',           v.has_toilet,
      'driver', case when d.id is null then null else jsonb_build_object(
        'first_name',    split_part(trim(d.full_name), ' ', 1),
        'years_driving', d.years_driving
      ) end,
      'updates', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'kind', u.kind, 'delay_minutes', u.delay_minutes, 'message', u.message, 'created_at', u.created_at
               ) order by u.created_at desc)
          from (select * from public.trip_updates tu where tu.trip_id = t.id order by tu.created_at desc limit 5) u
      ), '[]'::jsonb)
    ),
    'rating', (
      select jsonb_build_object('stars', tr.stars, 'comment', tr.comment)
        from public.trip_ratings tr where tr.booking_id = b.id
    ),
    'tickets', coalesce((
      select jsonb_agg(
               jsonb_build_object('seat_number', tk.seat_number, 'ticket_number', tk.ticket_number)
               order by (substring(tk.seat_number from '^[0-9]+'))::int, tk.seat_number
             )
        from public.tickets tk
       where tk.booking_id = b.id
    ), '[]'::jsonb)
  )
  into v_result
  from public.bookings b
  join public.trips t          on t.id = b.trip_id
  join public.routes r         on r.id = t.route_id
  join public.vehicles v       on v.id = t.vehicle_id
  join public.vehicle_types vt on vt.id = v.vehicle_type_id
  left join public.drivers d   on d.id = t.driver_id
  left join public.promo_codes pc on pc.id = b.promo_code_id
  where b.id = p_booking_id;

  return v_result;
end;
$$;

-- -----------------------------------------------------------------------------
-- The latest timing update on each trip the signed-in passenger has paid for
-- (for the account page; passengers can't read trip_updates directly).
-- -----------------------------------------------------------------------------
create function public.my_trip_statuses()
returns table (trip_id uuid, kind text, delay_minutes integer, message text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct on (u.trip_id) u.trip_id, u.kind, u.delay_minutes, u.message, u.created_at
    from public.trip_updates u
   where u.kind <> 'notice'
     and exists (
       select 1 from public.bookings b
        where b.trip_id = u.trip_id and b.status = 'paid' and b.passenger_id = auth.uid()
     )
   order by u.trip_id, u.created_at desc;
$$;

revoke all on function public.my_trip_statuses() from public, anon;
grant execute on function public.my_trip_statuses() to authenticated;
