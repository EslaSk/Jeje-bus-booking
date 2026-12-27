-- =============================================================================
-- Jeje: customer care messages and lost & found (Milestone 11, part 2)
-- =============================================================================
-- Why this migration:
--  * Passengers need a way to reach Jeje from their account, and the team needs
--    one inbox to answer them. Phone, WhatsApp, and email stay outside the app.
--  * support_threads holds one conversation; support_messages its messages.
--    Lost property is a thread with topic 'lost_item', so the team works lost
--    and found from the same inbox.
--  * Writes go through security-definer functions so the rules (who may post,
--    status changes, rate limits, booking ownership) live in one place.
--    Authenticated users only get SELECT on the tables, filtered by RLS.
-- =============================================================================

create table public.support_threads (
  id                uuid primary key default gen_random_uuid(),
  passenger_id      uuid not null references public.passengers (user_id) on delete cascade,
  topic             text not null check (topic in ('booking', 'lost_item', 'payment', 'feedback', 'other')),
  subject           text not null check (length(trim(subject)) between 3 and 120),
  booking_id        uuid references public.bookings (id) on delete set null,
  status            text not null default 'open' check (status in ('open', 'answered', 'closed')),
  created_at        timestamptz not null default now(),
  last_message_at   timestamptz not null default now(),
  passenger_seen_at timestamptz not null default now()
);

comment on table public.support_threads is
  'A passenger''s conversation with Jeje customer care. open: waiting for the team; answered: waiting for the passenger; closed: done.';

create index support_threads_passenger_idx on public.support_threads (passenger_id, last_message_at desc);
create index support_threads_inbox_idx on public.support_threads (status, last_message_at desc);

create table public.support_messages (
  id            uuid primary key default gen_random_uuid(),
  thread_id     uuid not null references public.support_threads (id) on delete cascade,
  from_operator boolean not null,
  author_id     uuid references auth.users (id) on delete set null,
  body          text not null check (length(trim(body)) between 1 and 2000),
  created_at    timestamptz not null default now()
);

create index support_messages_thread_idx on public.support_messages (thread_id, created_at);

alter table public.support_threads enable row level security;
alter table public.support_messages enable row level security;

create policy "Passengers read their threads, operators read all"
  on public.support_threads for select to authenticated
  using (passenger_id = (select auth.uid()) or (select public.is_operator()));

create policy "Messages follow their thread"
  on public.support_messages for select to authenticated
  using (exists (
    select 1 from public.support_threads t
     where t.id = thread_id
       and (t.passenger_id = (select auth.uid()) or (select public.is_operator()))
  ));

grant select on public.support_threads, public.support_messages to authenticated;
grant select, insert, update, delete on public.support_threads, public.support_messages to service_role;

-- -----------------------------------------------------------------------------
-- Start a conversation (passengers)
-- -----------------------------------------------------------------------------
create function public.start_support_thread(
  p_topic text,
  p_subject text,
  p_body text,
  p_booking_reference text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_booking uuid;
  v_thread uuid;
begin
  if v_uid is null then
    raise exception 'SIGN_IN_REQUIRED' using errcode = '42501';
  end if;
  if not exists (select 1 from public.passengers where user_id = v_uid) then
    raise exception 'PROFILE_INCOMPLETE' using errcode = '42501';
  end if;
  if (select count(*) from public.support_threads
       where passenger_id = v_uid and created_at > now() - interval '1 day') >= 5 then
    raise exception 'TOO_MANY_MESSAGES' using errcode = 'P0001';
  end if;

  if nullif(trim(p_booking_reference), '') is not null then
    select id into v_booking
      from public.bookings
     where reference_code = upper(trim(p_booking_reference))
       and passenger_id = v_uid;
    if v_booking is null then
      raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
    end if;
  end if;

  insert into public.support_threads (passenger_id, topic, subject, booking_id)
  values (v_uid, p_topic, trim(p_subject), v_booking)
  returning id into v_thread;

  insert into public.support_messages (thread_id, from_operator, author_id, body)
  values (v_thread, false, v_uid, trim(p_body));

  return v_thread;
end;
$$;

-- -----------------------------------------------------------------------------
-- Reply (the passenger on their own thread, or any operator)
-- -----------------------------------------------------------------------------
create function public.post_support_message(p_thread_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_thread public.support_threads%rowtype;
  v_operator boolean := public.is_operator();
  v_message uuid;
begin
  select * into v_thread from public.support_threads where id = p_thread_id for update;
  if v_thread.id is null or v_uid is null or (not v_operator and v_thread.passenger_id <> v_uid) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  if not v_operator and (
    select count(*) from public.support_messages m
      join public.support_threads t on t.id = m.thread_id
     where t.passenger_id = v_uid and not m.from_operator and m.created_at > now() - interval '1 hour'
  ) >= 20 then
    raise exception 'TOO_MANY_MESSAGES' using errcode = 'P0001';
  end if;

  insert into public.support_messages (thread_id, from_operator, author_id, body)
  values (p_thread_id, v_operator, v_uid, trim(p_body))
  returning id into v_message;

  update public.support_threads
     set status = case when v_operator then 'answered' else 'open' end,
         last_message_at = now(),
         passenger_seen_at = case when v_operator then passenger_seen_at else now() end
   where id = p_thread_id;

  return v_message;
end;
$$;

-- -----------------------------------------------------------------------------
-- Close or reopen. Passengers may close their own; operators any status.
-- -----------------------------------------------------------------------------
create function public.set_support_status(p_thread_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_owner uuid;
begin
  select passenger_id into v_owner from public.support_threads where id = p_thread_id;
  if v_owner is null or v_uid is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if public.is_operator() then
    if p_status not in ('open', 'answered', 'closed') then
      raise exception 'BAD_STATUS' using errcode = '22023';
    end if;
  elsif v_owner = v_uid then
    if p_status <> 'closed' then
      raise exception 'BAD_STATUS' using errcode = '22023';
    end if;
  else
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  update public.support_threads set status = p_status where id = p_thread_id;
end;
$$;

-- The passenger has read the latest replies (clears the unread badge).
create function public.mark_support_seen(p_thread_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.support_threads set passenger_seen_at = now()
   where id = p_thread_id and passenger_id = auth.uid();
$$;

-- -----------------------------------------------------------------------------
-- Operator inbox: threads with the passenger's name and phone.
-- -----------------------------------------------------------------------------
create function public.operator_support_threads(p_status text default null)
returns table (
  id               uuid,
  topic            text,
  subject          text,
  status           text,
  created_at       timestamptz,
  last_message_at  timestamptz,
  passenger_name   text,
  passenger_phone  text,
  booking_reference text,
  message_count    integer,
  last_from_operator boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_operator() then
    raise exception 'NOT_OPERATOR' using errcode = '42501';
  end if;
  return query
  select t.id, t.topic, t.subject, t.status, t.created_at, t.last_message_at,
         p.full_name, p.phone, b.reference_code,
         (select count(*)::int from public.support_messages m where m.thread_id = t.id),
         (select m.from_operator from public.support_messages m where m.thread_id = t.id order by m.created_at desc limit 1)
    from public.support_threads t
    join public.passengers p on p.user_id = t.passenger_id
    left join public.bookings b on b.id = t.booking_id
   where p_status is null or t.status = p_status
   order by (t.status = 'open') desc, t.last_message_at desc
   limit 200;
end;
$$;

revoke all on function public.start_support_thread(text, text, text, text) from public, anon;
revoke all on function public.post_support_message(uuid, text) from public, anon;
revoke all on function public.set_support_status(uuid, text) from public, anon;
revoke all on function public.mark_support_seen(uuid) from public, anon;
revoke all on function public.operator_support_threads(text) from public, anon;
grant execute on function public.start_support_thread(text, text, text, text) to authenticated;
grant execute on function public.post_support_message(uuid, text) to authenticated;
grant execute on function public.set_support_status(uuid, text) to authenticated;
grant execute on function public.mark_support_seen(uuid) to authenticated;
grant execute on function public.operator_support_threads(text) to authenticated;
