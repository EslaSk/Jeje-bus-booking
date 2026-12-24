-- =============================================================================
-- Jeje: loyalty discounts, promo codes, and refer-a-friend upgrades (Milestone 9)
--
-- Why this migration exists:
--  * Bookings can now cost less than seats x price: a loyalty level (10/15/20%),
--    a festive promo code, and a free Comfort upgrade earned by referring a
--    friend. The price breakdown is stored on the booking so a receipt, refund,
--    or dispute can always show how the total was reached.
--  * promo_codes is a new table the operator manages. Passengers never read it
--    directly; the server checks a code through set_booking_promo.
--  * passengers gain a referral code (generated here, nobody picks it) and the
--    passenger who referred them (set once, by the server, right after sign-up).
--  * confirm_priced_payment replaces confirm_payment for the app. The server
--    works out the price with the one pure pricing function, and this function
--    checks it is within the rules before the booking is marked paid: the
--    subtotal matches the seats, loyalty + promo is never more than 20%, the
--    promo code is live and unused by this passenger, and an upgrade credit is
--    really available. confirm_payment stays (full price only) so the site
--    keeps working between this migration and the code deploy.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Promo codes
-- -----------------------------------------------------------------------------
create table public.promo_codes (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[A-Z0-9]{4,20}$'),
  description text not null check (length(trim(description)) between 3 and 120),
  percent     integer not null check (percent between 1 and 20),
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  max_uses    integer check (max_uses is null or max_uses > 0),
  uses        integer not null default 0 check (uses >= 0),
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  constraint promo_codes_dates check (ends_at > starts_at),
  constraint promo_codes_uses_within_max check (max_uses is null or uses <= max_uses)
);

comment on table public.promo_codes is
  'Festive and campaign discount codes. Managed by operators; passengers apply a code at payment.';
comment on column public.promo_codes.uses is
  'Paid bookings that used the code. Only confirm_priced_payment increases it.';

alter table public.promo_codes enable row level security;

create policy "Operators read promo codes"
  on public.promo_codes for select to authenticated using ((select public.is_operator()));
create policy "Operators add promo codes"
  on public.promo_codes for insert to authenticated with check ((select public.is_operator()));
create policy "Operators change promo codes"
  on public.promo_codes for update to authenticated
  using ((select public.is_operator())) with check ((select public.is_operator()));
create policy "Operators delete unused promo codes"
  on public.promo_codes for delete to authenticated using ((select public.is_operator()) and uses = 0);

grant select, insert, update, delete on public.promo_codes to authenticated;
grant select, insert, update, delete on public.promo_codes to service_role;

-- Operators may not fake usage counts or rename a used code.
create function private.promo_codes_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.uses := old.uses;
    if old.uses > 0 then
      new.code := old.code;
      new.percent := old.percent;
    end if;
  end if;
  return new;
end;
$$;

create trigger promo_codes_guard
  before update on public.promo_codes
  for each row execute function private.promo_codes_guard();

create function private.promo_codes_new_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.uses := 0;
  return new;
end;
$$;

create trigger promo_codes_new_guard
  before insert on public.promo_codes
  for each row execute function private.promo_codes_new_guard();

-- -----------------------------------------------------------------------------
-- Price breakdown on bookings
-- -----------------------------------------------------------------------------
alter table public.bookings
  add column promo_code_id        uuid references public.promo_codes (id) on delete restrict,
  add column subtotal_ngn         integer check (subtotal_ngn > 0),
  add column loyalty_percent      integer not null default 0 check (loyalty_percent in (0, 10, 15, 20)),
  add column promo_percent        integer not null default 0 check (promo_percent between 0 and 20),
  add column discount_ngn         integer not null default 0 check (discount_ngn >= 0),
  add column upgrade_discount_ngn integer not null default 0 check (upgrade_discount_ngn >= 0);

comment on column public.bookings.subtotal_ngn is
  'Seats x price per seat before discounts. Null for bookings paid before Milestone 9 (they paid the subtotal).';
comment on column public.bookings.discount_ngn is
  'Loyalty + promo discount in whole naira, at most 20% of (subtotal - upgrade discount).';
comment on column public.bookings.upgrade_discount_ngn is
  'Saved by a refer-a-friend upgrade: one Comfort seat charged at the route''s minibus/coach fare.';

alter table public.bookings
  add constraint bookings_price_adds_up check (
    subtotal_ngn is null
    or amount_paid_ngn is null
    or amount_paid_ngn = subtotal_ngn - upgrade_discount_ngn - discount_ngn
  ),
  add constraint bookings_discount_capped check (
    subtotal_ngn is null
    or (upgrade_discount_ngn < subtotal_ngn
        and discount_ngn <= floor((subtotal_ngn - upgrade_discount_ngn) * 20 / 100.0))
  );

create index bookings_promo_code_id_idx on public.bookings (promo_code_id) where promo_code_id is not null;

-- One use of each promo code per passenger.
create unique index bookings_one_promo_per_passenger
  on public.bookings (passenger_id, promo_code_id)
  where promo_code_id is not null and passenger_id is not null and status in ('paid', 'cancelled');

-- -----------------------------------------------------------------------------
-- Referral codes
-- -----------------------------------------------------------------------------
create function private.new_referral_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
  i int;
begin
  loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(alphabet, 1 + floor(random() * 32)::int, 1);
    end loop;
    exit when not exists (select 1 from public.passengers where referral_code = v_code);
  end loop;
  return v_code;
end;
$$;

alter table public.passengers
  add column referral_code text unique check (referral_code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  add column referred_by   uuid references public.passengers (user_id) on delete set null,
  add column referred_at   timestamptz,
  add constraint passengers_not_self_referred check (referred_by is distinct from user_id);

update public.passengers set referral_code = private.new_referral_code() where referral_code is null;
alter table public.passengers alter column referral_code set not null;

comment on column public.passengers.referral_code is
  'The code this passenger shares with friends. Generated by the database, never chosen.';
comment on column public.passengers.referred_by is
  'The passenger whose code this one signed up with. Set once by claim_referral.';

create index passengers_referred_by_idx on public.passengers (referred_by) where referred_by is not null;

-- New profiles always get a generated code and no referrer (claim_referral sets that).
create function private.passengers_new_referral()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.referral_code := private.new_referral_code();
  if current_user in ('authenticated', 'anon') then
    new.referred_by := null;
    new.referred_at := null;
  end if;
  return new;
end;
$$;

create trigger passengers_new_referral
  before insert on public.passengers
  for each row execute function private.passengers_new_referral();

-- Same lock as before, plus the referral fields.
create or replace function private.passengers_keep_created_at()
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
  new.referral_code    := old.referral_code;
  if current_user in ('authenticated', 'anon') then
    new.referred_by := old.referred_by;
    new.referred_at := old.referred_at;
  end if;
  return new;
end;
$$;

-- Upgrade credits: one per referred friend whose first trip has departed,
-- minus the ones already used on a paid booking.
create function private.referral_counts(p_user_id uuid)
returns table (invited integer, earned integer, used integer)
language sql
stable
set search_path = ''
as $$
  select
    (select count(*)::int from public.passengers p where p.referred_by = p_user_id),
    (select count(*)::int
       from public.passengers p
      where p.referred_by = p_user_id
        and exists (
          select 1 from public.bookings b
          join public.trips t on t.id = b.trip_id
         where b.passenger_id = p.user_id and b.status = 'paid' and t.departure_at <= now()
        )),
    (select count(*)::int from public.bookings b
      where b.passenger_id = p_user_id and b.status = 'paid' and b.upgrade_discount_ngn > 0);
$$;

revoke execute on function private.referral_counts(uuid) from public;

-- The signed-in passenger's own referral numbers.
create function public.my_referrals()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c record;
begin
  if (select auth.uid()) is null then
    return null;
  end if;
  select * into c from private.referral_counts((select auth.uid()));
  return jsonb_build_object(
    'invited', c.invited,
    'earned', c.earned,
    'used', c.used,
    'available', greatest(0, c.earned - c.used)
  );
end;
$$;

revoke execute on function public.my_referrals() from public, anon;
grant execute on function public.my_referrals() to authenticated, service_role;

-- Service role: links a new passenger to the friend whose code they used.
-- Only once, only before their first booking, never to themselves.
create function public.claim_referral(p_user_id uuid, p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me       public.passengers;
  v_referrer uuid;
begin
  select * into v_me from public.passengers where user_id = p_user_id for update;
  if not found then return 'NO_PROFILE'; end if;
  if v_me.referred_by is not null then return 'ALREADY_REFERRED'; end if;
  if exists (select 1 from public.bookings where passenger_id = p_user_id and status in ('paid', 'cancelled')) then
    return 'TOO_LATE';
  end if;

  select user_id into v_referrer from public.passengers where referral_code = upper(trim(p_code));
  if v_referrer is null then return 'UNKNOWN_CODE'; end if;
  if v_referrer = p_user_id then return 'OWN_CODE'; end if;

  update public.passengers set referred_by = v_referrer, referred_at = now() where user_id = p_user_id;
  return 'ok';
end;
$$;

revoke execute on function public.claim_referral(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_referral(uuid, text) to service_role;

-- The cheapest minibus or coach fare on a trip's route: what an upgraded
-- Comfort seat is charged at. Null when the trip is not a Comfort ride or the
-- route has no minibus/coach trips.
create function public.upgrade_seat_price(p_trip_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select min(other.price_per_seat_ngn)
    from public.trips t
    join public.vehicles v       on v.id = t.vehicle_id
    join public.vehicle_types vt on vt.id = v.vehicle_type_id
    join public.trips other      on other.route_id = t.route_id
    join public.vehicles ov      on ov.id = other.vehicle_id
    join public.vehicle_types ovt on ovt.id = ov.vehicle_type_id
   where t.id = p_trip_id
     and vt.slug = 'comfort'
     and ovt.slug in ('minibus', 'coach');
$$;

revoke execute on function public.upgrade_seat_price(uuid) from public;
grant execute on function public.upgrade_seat_price(uuid) to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- set_booking_promo: applies (or with null, removes) a promo code on a live
-- hold. Service role only; the server calls it from the payment page.
-- Returns 'ok' or UNKNOWN / NOT_STARTED / ENDED / USED_UP / ALREADY_USED /
-- NOT_HELD.
-- -----------------------------------------------------------------------------
create function public.set_booking_promo(p_booking_id uuid, p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  b     public.bookings;
  promo public.promo_codes;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if not found or b.status <> 'held' or b.expires_at <= now() then
    return 'NOT_HELD';
  end if;

  if p_code is null or trim(p_code) = '' then
    update public.bookings set promo_code_id = null where id = b.id;
    return 'ok';
  end if;

  select * into promo from public.promo_codes where code = upper(trim(p_code));
  if not found or not promo.active then return 'UNKNOWN'; end if;
  if promo.starts_at > now() then return 'NOT_STARTED'; end if;
  if promo.ends_at <= now() then return 'ENDED'; end if;
  if b.passenger_id is not null and exists (
    select 1 from public.bookings o
     where o.passenger_id = b.passenger_id and o.promo_code_id = promo.id
       and o.status in ('paid', 'cancelled') and o.id <> b.id
  ) then
    return 'ALREADY_USED';
  end if;
  if promo.max_uses is not null and promo.uses >= promo.max_uses then return 'USED_UP'; end if;

  update public.bookings set promo_code_id = promo.id where id = b.id;
  return 'ok';
end;
$$;

revoke execute on function public.set_booking_promo(uuid, text) from public, anon, authenticated;
grant execute on function public.set_booking_promo(uuid, text) to service_role;

-- -----------------------------------------------------------------------------
-- confirm_priced_payment: held -> paid at a discounted price.
--
-- Same results as confirm_payment, plus:
--   PRICE_MISMATCH       the breakdown does not add up or breaks a rule
--   PROMO_INVALID        the booking's promo code is no longer usable
--   UPGRADE_UNAVAILABLE  no upgrade credit, or not a Comfort ride
-- Idempotent for the same payment reference.
-- -----------------------------------------------------------------------------
create function public.confirm_priced_payment(
  p_booking_id           uuid,
  p_method               text,
  p_provider             text,
  p_payment_reference    text,
  p_subtotal_ngn         integer,
  p_upgrade_discount_ngn integer,
  p_loyalty_percent      integer,
  p_promo_percent        integer,
  p_discount_ngn         integer,
  p_total_ngn            integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  b          public.bookings;
  promo      public.promo_codes;
  v_seats    integer;
  v_price    integer;
  v_base     integer;
  v_percent  integer;
  c          record;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
  end if;

  if b.status = 'paid' then
    if b.payment_reference = p_payment_reference then
      return jsonb_build_object('ok', true, 'reference_code', b.reference_code);
    end if;
    return jsonb_build_object('ok', false, 'error', 'ALREADY_PAID');
  end if;

  if b.status = 'cancelled' then
    return jsonb_build_object('ok', false, 'error', 'HOLD_EXPIRED');
  end if;

  if b.status = 'expired' or b.expires_at <= now() then
    perform private.release(b.id);
    return jsonb_build_object('ok', false, 'error', 'HOLD_EXPIRED');
  end if;

  if b.passenger_name is null or b.phone is null or b.email is null then
    return jsonb_build_object('ok', false, 'error', 'DETAILS_MISSING');
  end if;

  select count(*)::integer, min(t.price_per_seat_ngn) into v_seats, v_price
    from public.tickets tk
    join public.trips t on t.id = tk.trip_id
   where tk.booking_id = b.id;

  if v_seats = 0 or p_subtotal_ngn is distinct from v_seats * v_price
     or p_loyalty_percent is null or p_loyalty_percent not in (0, 10, 15, 20)
     or p_upgrade_discount_ngn is null or p_upgrade_discount_ngn < 0
     or p_discount_ngn is null or p_discount_ngn < 0
     or p_promo_percent is null or p_promo_percent < 0 then
    return jsonb_build_object('ok', false, 'error', 'PRICE_MISMATCH');
  end if;

  -- Promo: must match the code on the booking and still be usable.
  if b.promo_code_id is null then
    if p_promo_percent <> 0 then
      return jsonb_build_object('ok', false, 'error', 'PRICE_MISMATCH');
    end if;
  else
    select * into promo from public.promo_codes where id = b.promo_code_id for update;
    if not promo.active or promo.starts_at > now() or promo.ends_at <= now()
       or (promo.max_uses is not null and promo.uses >= promo.max_uses)
       or (b.passenger_id is not null and exists (
             select 1 from public.bookings o
              where o.passenger_id = b.passenger_id and o.promo_code_id = promo.id
                and o.status in ('paid', 'cancelled') and o.id <> b.id)) then
      return jsonb_build_object('ok', false, 'error', 'PROMO_INVALID');
    end if;
    if p_promo_percent <> promo.percent then
      return jsonb_build_object('ok', false, 'error', 'PRICE_MISMATCH');
    end if;
  end if;

  -- Upgrade: a Comfort ride, one seat down to the minibus/coach fare, and a credit left.
  if p_upgrade_discount_ngn > 0 then
    v_base := public.upgrade_seat_price(b.trip_id);
    if b.passenger_id is null or v_base is null then
      return jsonb_build_object('ok', false, 'error', 'UPGRADE_UNAVAILABLE');
    end if;
    if p_upgrade_discount_ngn <> greatest(0, v_price - v_base) then
      return jsonb_build_object('ok', false, 'error', 'PRICE_MISMATCH');
    end if;
    perform 1 from public.passengers where user_id = b.passenger_id for update;
    select * into c from private.referral_counts(b.passenger_id);
    if c.earned - c.used < 1 then
      return jsonb_build_object('ok', false, 'error', 'UPGRADE_UNAVAILABLE');
    end if;
  end if;

  v_percent := least(20, p_loyalty_percent + p_promo_percent);
  if p_discount_ngn <> floor((p_subtotal_ngn - p_upgrade_discount_ngn) * v_percent / 100.0)
     or p_total_ngn is distinct from p_subtotal_ngn - p_upgrade_discount_ngn - p_discount_ngn
     or p_total_ngn <= 0 then
    return jsonb_build_object('ok', false, 'error', 'PRICE_MISMATCH');
  end if;

  update public.bookings
     set status               = 'paid',
         paid_at              = now(),
         payment_method       = p_method,
         payment_provider     = p_provider,
         payment_reference    = p_payment_reference,
         amount_paid_ngn      = p_total_ngn,
         subtotal_ngn         = p_subtotal_ngn,
         loyalty_percent      = p_loyalty_percent,
         promo_percent        = p_promo_percent,
         discount_ngn         = p_discount_ngn,
         upgrade_discount_ngn = p_upgrade_discount_ngn
   where id = b.id;

  if b.promo_code_id is not null then
    update public.promo_codes set uses = uses + 1 where id = b.promo_code_id;
  end if;

  return jsonb_build_object('ok', true, 'reference_code', b.reference_code);
end;
$$;

comment on function public.confirm_priced_payment(uuid, text, text, text, integer, integer, integer, integer, integer, integer) is
  'Marks a live hold as paid at a checked, discounted price. Service role only.';

revoke execute on function public.confirm_priced_payment(uuid, text, text, text, integer, integer, integer, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.confirm_priced_payment(uuid, text, text, text, integer, integer, integer, integer, integer, integer) to service_role;

-- -----------------------------------------------------------------------------
-- get_hold: also returns the price breakdown and the promo code applied.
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
  left join public.promo_codes pc on pc.id = b.promo_code_id
  where b.id = p_booking_id;

  return v_result;
end;
$$;

-- A festive code to try the feature with (operators can turn it off).
insert into public.promo_codes (code, description, percent, starts_at, ends_at, max_uses)
values ('DETTY2026', 'Detty December: 10% off festive trips', 10,
        '2026-12-01 00:00:00+01', '2027-01-08 00:00:00+01', 500)
on conflict (code) do nothing;
