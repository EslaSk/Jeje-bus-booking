-- =============================================================================
-- Jeje: seat holds and per-seat tickets
--
-- Why this migration exists: milestone 4 lets passengers (who are not signed
-- in) hold seats for 10 minutes and fill in their details. Bookings and
-- tickets have no public table access, so every step goes through a
-- security-definer function that checks the hold is still live.
--
-- How a passenger "owns" a hold: create_hold returns the booking id (a random
-- uuid). The app keeps it in an httpOnly cookie and passes it back to these
-- functions. The id is never shown on screen; the passenger-facing reference
-- (JJ-XXXXXX) on its own is not enough to read or change a hold.
--
-- Double booking: the unique constraint tickets_trip_seat_unique is the final
-- guard. create_hold runs in one transaction, so a hold is all seats or none.
-- Two passengers racing for one seat both reach the insert; Postgres makes the
-- second wait, then fails it with a unique violation, which is reported back
-- as SEAT_TAKEN with the seat number.
--
-- Expiry: a hold that passes expires_at stops blocking at once, because every
-- read (search, seat map) ignores it. It is also marked 'expired' and its
-- tickets deleted: lazily, whenever a hold is created on the same trip or the
-- hold is read, and every minute by pg_cron where that extension exists.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Booking status can only move held -> paid or held -> expired.
-- -----------------------------------------------------------------------------
create function public.bookings_check_status_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status
     and not (old.status = 'held' and new.status in ('paid', 'expired')) then
    raise exception 'Booking status cannot change from % to %', old.status, new.status
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger bookings_check_status_change
  before update of status on public.bookings
  for each row execute function public.bookings_check_status_change();

-- -----------------------------------------------------------------------------
-- Expire holds that have run out. Returns how many bookings it expired.
-- -----------------------------------------------------------------------------
create function private.expire_holds(p_trip_id uuid default null)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_ids uuid[];
begin
  with expired as (
    update public.bookings b
       set status = 'expired'
     where b.status = 'held'
       and b.expires_at <= now()
       and (p_trip_id is null or b.trip_id = p_trip_id)
    returning b.id
  )
  select coalesce(array_agg(id), '{}') into v_ids from expired;

  delete from public.tickets where booking_id = any (v_ids);
  return cardinality(v_ids);
end;
$$;

create function public.expire_stale_holds()
returns integer
language sql
security definer
set search_path = ''
as $$
  select private.expire_holds(null);
$$;

comment on function public.expire_stale_holds() is
  'Marks every run-out hold as expired and frees its seats. Run by pg_cron every minute where available.';

revoke execute on function public.expire_stale_holds() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Release one hold (passenger cancelled, or replaced it with a new selection).
-- -----------------------------------------------------------------------------
create function private.release(p_booking_id uuid)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_found boolean;
begin
  update public.bookings
     set status = 'expired'
   where id = p_booking_id and status = 'held'
  returning true into v_found;

  if v_found then
    delete from public.tickets where booking_id = p_booking_id;
  end if;
  return coalesce(v_found, false);
end;
$$;

create function public.release_hold(p_booking_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select private.release(p_booking_id);
$$;

comment on function public.release_hold(uuid) is
  'Frees the seats of a held booking. Returns false when the booking is not (or no longer) held.';

revoke execute on function public.release_hold(uuid) from public;
grant execute on function public.release_hold(uuid) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Create a hold: one booking plus one ticket per seat, all or nothing.
--
-- The app generates the reference and ticket numbers (tested in TypeScript)
-- and retries with new ones on CODE_COLLISION.
--
-- Errors (raised with errcode P0001, message prefix is the error kind):
--   SEAT_TAKEN:4B,4C   one or more seats are held or sold
--   NO_SEATS / TOO_MANY_SEATS / BAD_SEAT:<seat> / BAD_CODES
--   TRIP_NOT_FOUND / TRIP_DEPARTED / CODE_COLLISION
-- -----------------------------------------------------------------------------
create function public.create_hold(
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
  v_departure    timestamptz;
  v_seats        text[];
  v_bad          text;
  v_taken        text[];
  v_booking_id   uuid;
  v_expires_at   timestamptz;
  v_detail       text;
  v_constraint   text;
begin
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

  -- The passenger is changing their selection: give back their old seats first.
  if p_replace_booking_id is not null then
    perform private.release(p_replace_booking_id);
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
    insert into public.bookings (reference_code, trip_id, status, expires_at)
    values (p_reference_code, p_trip_id, 'held', v_expires_at)
    returning id into v_booking_id;

    insert into public.tickets (booking_id, trip_id, seat_number, ticket_number)
    select v_booking_id, p_trip_id, s.seat, p_ticket_numbers[s.ord]
      from unnest(v_seats) with ordinality as s(seat, ord);
  exception
    when unique_violation then
      get stacked diagnostics v_detail = pg_exception_detail, v_constraint = constraint_name;
      if v_constraint = 'tickets_trip_seat_unique' then
        -- detail looks like: Key (trip_id, seat_number)=(<uuid>, 4B) already exists.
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
  'Holds seats on a trip for 10 minutes in one transaction. Raises SEAT_TAKEN:<seats> when any seat is gone.';

revoke execute on function public.create_hold(uuid, text[], text, text[], uuid) from public;
grant execute on function public.create_hold(uuid, text[], text, text[], uuid) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Read a hold (or a paid booking) by its booking id, with trip and tickets.
-- A held booking that has run out is expired here before it is returned.
-- -----------------------------------------------------------------------------
create function public.get_hold(p_booking_id uuid)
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
    'booking_id',      b.id,
    'reference_code',  b.reference_code,
    'status',          b.status,
    'expires_at',      b.expires_at,
    'paid_at',         b.paid_at,
    'passenger_name',  b.passenger_name,
    'phone',           b.phone,
    'email',           b.email,
    'trip', jsonb_build_object(
      'id',                   t.id,
      'departure_at',         t.departure_at,
      'price_per_seat_ngn',   t.price_per_seat_ngn,
      'origin',               r.origin,
      'origin_terminal',      r.origin_terminal,
      'destination',          r.destination,
      'destination_terminal', r.destination_terminal,
      'vehicle_type_slug',    vt.slug,
      'vehicle_type_name',    vt.name,
      'vehicle_name',         v.name,
      'plate_number',         v.plate_number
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
  where b.id = p_booking_id;

  return v_result;
end;
$$;

comment on function public.get_hold(uuid) is
  'A booking with its trip and tickets, for the passenger who holds its id. Expires a run-out hold first.';

revoke execute on function public.get_hold(uuid) from public;
grant execute on function public.get_hold(uuid) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Save passenger details on a live hold. Format checks live on the table.
-- Raises HOLD_NOT_ACTIVE when the hold is missing, expired, or already paid.
-- -----------------------------------------------------------------------------
create function public.set_passenger_details(
  p_booking_id uuid,
  p_name       text,
  p_phone      text,
  p_email      text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.bookings
     set passenger_name = trim(p_name),
         phone          = trim(p_phone),
         email          = lower(trim(p_email))
   where id = p_booking_id
     and status = 'held'
     and expires_at > now();

  if not found then
    raise exception 'HOLD_NOT_ACTIVE';
  end if;
  return true;
exception
  when check_violation then
    raise exception 'BAD_DETAILS';
end;
$$;

comment on function public.set_passenger_details(uuid, text, text, text) is
  'Stores name, +234 phone, and email on a live hold.';

revoke execute on function public.set_passenger_details(uuid, text, text, text) from public;
grant execute on function public.set_passenger_details(uuid, text, text, text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Seat map: also report which seats belong to the viewer's own hold, so going
-- back to the map shows them as "selected" rather than "held".
-- Replaces the one-argument version from the previous migration.
-- -----------------------------------------------------------------------------
drop function public.get_seat_map(uuid);

create function public.get_seat_map(p_trip_id uuid, p_own_booking_id uuid default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'trip_id',      t.id,
    'layout',       vt.layout,
    'has_toilet',   v.has_toilet,
    'occupied',     coalesce((
      select jsonb_agg(
               jsonb_build_object(
                 'seat_number', tk.seat_number,
                 'status',      case when b.status = 'paid' then 'taken' else 'held' end
               )
               order by tk.seat_number
             )
      from public.tickets tk
      join public.bookings b on b.id = tk.booking_id
      where tk.trip_id = t.id
        and (b.status = 'paid' or (b.status = 'held' and b.expires_at > now()))
        -- leave out the caller's own live hold (null-safe: no id means nothing is left out)
        and not (b.id is not distinct from p_own_booking_id and b.status = 'held')
    ), '[]'::jsonb),
    'own_seats',    coalesce((
      select jsonb_agg(tk.seat_number order by tk.seat_number)
      from public.tickets tk
      join public.bookings b on b.id = tk.booking_id
      where tk.trip_id = t.id
        and b.id = p_own_booking_id
        and b.status = 'held'
        and b.expires_at > now()
    ), '[]'::jsonb)
  )
  from public.trips t
  join public.vehicles v       on v.id = t.vehicle_id
  join public.vehicle_types vt on vt.id = v.vehicle_type_id
  where t.id = p_trip_id;
$$;

comment on function public.get_seat_map(uuid, uuid) is
  'Layout and held/taken seats for one trip, plus the seats in the caller''s own live hold. No passenger data.';

revoke execute on function public.get_seat_map(uuid, uuid) from public;
grant execute on function public.get_seat_map(uuid, uuid) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Sweep run-out holds every minute where pg_cron is available (hosted
-- Supabase). Reads never depend on this: it only keeps statuses tidy.
-- -----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('jeje-expire-holds', '* * * * *', 'select public.expire_stale_holds()');
  end if;
exception
  when others then
    raise notice 'pg_cron not scheduled (%). Holds still expire on read.', sqlerrm;
end;
$$;
