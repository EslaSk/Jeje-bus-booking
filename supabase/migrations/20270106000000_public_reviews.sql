-- =============================================================================
-- Milestone 18: public reviews
--
-- Why this schema change:
--  * Trip ratings (Milestone 11) were private: only operators saw them. Now a
--    passenger can choose to publish their review. is_public defaults to
--    false, so every rating given before stays private.
--  * Published reviews show only a first name and initial ("Ada O."), the
--    route, the vehicle type and the month of travel. Never the booking,
--    seat, phone, email or ID.
--  * Operators can hide a review (abuse, personal details) and post one
--    public reply. A hidden review stays hidden even if the passenger edits
--    it, so editing can't undo moderation.
--  * Star averages count every rating, public or not, so the score isn't
--    skewed towards people who chose to publish.
-- =============================================================================

alter table public.trip_ratings
  add column is_public  boolean not null default false,
  add column hidden_at  timestamptz,
  add column hidden_by  uuid references auth.users (id) on delete set null,
  add column reply      text check (reply is null or length(trim(reply)) between 1 and 500),
  add column replied_at timestamptz,
  add column replied_by uuid references auth.users (id) on delete set null;

comment on column public.trip_ratings.is_public is 'The passenger chose to show this review on the public reviews page.';
comment on column public.trip_ratings.hidden_at is 'Set by an operator to take a review off the public page.';

create index trip_ratings_public_idx on public.trip_ratings (created_at desc)
  where is_public and hidden_at is null and comment is not null;

-- -----------------------------------------------------------------------------
-- rate_trip gains p_public. Same rules as before otherwise.
-- -----------------------------------------------------------------------------
drop function public.rate_trip(text, integer, text);

create function public.rate_trip(p_reference text, p_stars integer, p_comment text default null, p_public boolean default false)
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

  insert into public.trip_ratings (booking_id, trip_id, passenger_id, stars, comment, is_public)
  values (v_booking.id, v_booking.trip_id, v_uid, p_stars, nullif(trim(p_comment), ''), coalesce(p_public, false))
  on conflict (booking_id) do update
     set stars = excluded.stars, comment = excluded.comment, is_public = excluded.is_public, updated_at = now();
end;
$$;

-- "Ada Okafor" -> "Ada O." ; "Ada" -> "Ada"
create function private.reviewer_name(p_full_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_full_name is null or trim(p_full_name) = '' then 'A Jeje passenger'
    when position(' ' in trim(p_full_name)) = 0 then initcap(trim(p_full_name))
    else initcap(split_part(trim(p_full_name), ' ', 1)) || ' '
         || upper(left(regexp_replace(trim(p_full_name), '^.*\s', ''), 1)) || '.'
  end;
$$;

-- -----------------------------------------------------------------------------
-- Public: published reviews, newest first, optionally for one route (by
-- origin and destination) or one vehicle type. Anyone can read them.
-- -----------------------------------------------------------------------------
create function public.public_reviews(
  p_origin text default null,
  p_destination text default null,
  p_vehicle_type text default null,
  p_limit integer default 20,
  p_offset integer default 0
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x.review order by x.created_at desc), '[]'::jsonb)
    from (
      select tr.created_at, jsonb_build_object(
               'id',           left(md5(tr.booking_id::text), 12),
               'name',         private.reviewer_name(p.full_name),
               'stars',        tr.stars,
               'comment',      tr.comment,
               'origin',       r.origin,
               'destination',  r.destination,
               'vehicle_type', vt.name,
               'vehicle_slug', vt.slug,
               'travelled_at', date_trunc('month', t.departure_at at time zone 'Africa/Lagos'),
               'created_at',   tr.created_at,
               'reply',        tr.reply,
               'replied_at',   tr.replied_at
             ) as review
        from public.trip_ratings tr
        join public.trips t          on t.id = tr.trip_id
        join public.routes r         on r.id = t.route_id
        join public.vehicles v       on v.id = t.vehicle_id
        join public.vehicle_types vt on vt.id = v.vehicle_type_id
        left join public.passengers p on p.user_id = tr.passenger_id
       where tr.is_public and tr.hidden_at is null and tr.comment is not null
         and (p_origin is null or r.origin = p_origin)
         and (p_destination is null or r.destination = p_destination)
         and (p_vehicle_type is null or vt.slug = p_vehicle_type)
       order by tr.created_at desc
       limit least(greatest(coalesce(p_limit, 20), 1), 50)
      offset greatest(coalesce(p_offset, 0), 0)
    ) x;
$$;

-- Public: the average and spread of ALL ratings (public or not) for the same filters.
create function public.review_summary(
  p_origin text default null,
  p_destination text default null,
  p_vehicle_type text default null
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
           'count',   count(*),
           'average', round(avg(tr.stars)::numeric, 1),
           'written', count(*) filter (where tr.is_public and tr.hidden_at is null and tr.comment is not null),
           'stars',   jsonb_build_array(
                        count(*) filter (where tr.stars = 1), count(*) filter (where tr.stars = 2),
                        count(*) filter (where tr.stars = 3), count(*) filter (where tr.stars = 4),
                        count(*) filter (where tr.stars = 5))
         )
    from public.trip_ratings tr
    join public.trips t          on t.id = tr.trip_id
    join public.routes r         on r.id = t.route_id
    join public.vehicles v       on v.id = t.vehicle_id
    join public.vehicle_types vt on vt.id = v.vehicle_type_id
   where (p_origin is null or r.origin = p_origin)
     and (p_destination is null or r.destination = p_destination)
     and (p_vehicle_type is null or vt.slug = p_vehicle_type);
$$;

-- -----------------------------------------------------------------------------
-- Operators: every rating with a comment, to moderate and reply.
-- -----------------------------------------------------------------------------
create function public.operator_reviews(p_filter text default 'all', p_limit integer default 50)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_operator() then
    raise exception 'NOT_OPERATOR' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(x.review order by x.created_at desc)
      from (
        select tr.created_at, jsonb_build_object(
                 'booking_id',  tr.booking_id,
                 'name',        private.reviewer_name(p.full_name),
                 'stars',       tr.stars,
                 'comment',     tr.comment,
                 'is_public',   tr.is_public,
                 'hidden',      tr.hidden_at is not null,
                 'reply',       tr.reply,
                 'origin',      r.origin,
                 'destination', r.destination,
                 'departure_at', t.departure_at,
                 'trip_id',     t.id,
                 'created_at',  tr.created_at
               ) as review
          from public.trip_ratings tr
          join public.trips t  on t.id = tr.trip_id
          join public.routes r on r.id = t.route_id
          left join public.passengers p on p.user_id = tr.passenger_id
         where tr.comment is not null
           and case coalesce(p_filter, 'all')
                 when 'public' then tr.is_public and tr.hidden_at is null
                 when 'hidden' then tr.hidden_at is not null
                 when 'unanswered' then tr.reply is null and tr.stars <= 3
                 else true
               end
         order by tr.created_at desc
         limit least(greatest(coalesce(p_limit, 50), 1), 200)
      ) x
  ), '[]'::jsonb);
end;
$$;

create function public.set_review_hidden(p_booking_id uuid, p_hidden boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_operator() then
    raise exception 'NOT_OPERATOR' using errcode = '42501';
  end if;
  update public.trip_ratings
     set hidden_at = case when p_hidden then coalesce(hidden_at, now()) else null end,
         hidden_by = case when p_hidden then auth.uid() else null end
   where booking_id = p_booking_id;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
end;
$$;

-- Empty text removes the reply.
create function public.reply_to_review(p_booking_id uuid, p_reply text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reply text := nullif(trim(coalesce(p_reply, '')), '');
begin
  if not public.is_operator() then
    raise exception 'NOT_OPERATOR' using errcode = '42501';
  end if;
  update public.trip_ratings
     set reply = v_reply,
         replied_at = case when v_reply is null then null else now() end,
         replied_by = case when v_reply is null then null else auth.uid() end
   where booking_id = p_booking_id;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function private.reviewer_name(text) from public;
revoke all on function public.rate_trip(text, integer, text, boolean) from public, anon;
revoke all on function public.public_reviews(text, text, text, integer, integer) from public;
revoke all on function public.review_summary(text, text, text) from public;
revoke all on function public.operator_reviews(text, integer) from public, anon;
revoke all on function public.set_review_hidden(uuid, boolean) from public, anon;
revoke all on function public.reply_to_review(uuid, text) from public, anon;

grant execute on function public.rate_trip(text, integer, text, boolean) to authenticated;
grant execute on function public.public_reviews(text, text, text, integer, integer) to anon, authenticated;
grant execute on function public.review_summary(text, text, text) to anon, authenticated;
grant execute on function public.operator_reviews(text, integer) to authenticated;
grant execute on function public.set_review_hidden(uuid, boolean) to authenticated;
grant execute on function public.reply_to_review(uuid, text) to authenticated;
