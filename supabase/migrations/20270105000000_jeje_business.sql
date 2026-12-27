-- =============================================================================
-- Milestone 17: Jeje Business (corporate accounts)
--
-- Why this schema change:
--  * A company groups staff accounts so one travel admin can see, and export,
--    every work trip their staff book: bus seats and whole-vehicle charters.
--  * Staff join by an invite link the admin creates. A person belongs to at
--    most one company.
--  * Bookings and charters get a nullable company_id. The passenger marks a
--    trip as "for work"; prices do not change, so the booking and pricing
--    rules stay exactly as they are. Payment is still the mock checkout.
--  * Everything goes through security-definer functions: there is no direct
--    table access, so staff never see each other's trips and outsiders see
--    nothing. Only admins see the report.
-- =============================================================================

create table public.companies (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (length(trim(name)) between 2 and 120),
  rc_number     text check (rc_number is null or rc_number ~ '^(RC|BN|IT)?[0-9]{4,8}$'),
  billing_email text not null check (billing_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_by    uuid not null references auth.users (id) on delete restrict,
  created_at    timestamptz not null default now()
);

comment on column public.companies.rc_number is 'CAC registration number (RC, BN or IT prefix), format-checked only.';

create table public.company_members (
  company_id uuid not null references public.companies (id) on delete cascade,
  user_id    uuid not null unique references auth.users (id) on delete cascade,
  role       text not null check (role in ('admin', 'member')),
  joined_at  timestamptz not null default now(),
  primary key (company_id, user_id)
);

comment on column public.company_members.user_id is 'Unique: a person belongs to at most one company.';

create table public.company_invites (
  token      text primary key check (token ~ '^[0-9a-f]{32}$'),
  company_id uuid not null references public.companies (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_by    uuid references auth.users (id) on delete set null,
  used_at    timestamptz,
  revoked_at timestamptz
);

create index company_invites_company on public.company_invites (company_id);

alter table public.companies       enable row level security;
alter table public.company_members enable row level security;
alter table public.company_invites enable row level security;
-- No policies: all access is through the functions below.
revoke all on public.companies, public.company_members, public.company_invites from anon, authenticated;

alter table public.bookings add column company_id uuid references public.companies (id) on delete set null;
alter table public.charters add column company_id uuid references public.companies (id) on delete set null;
create index bookings_company on public.bookings (company_id) where company_id is not null;
create index charters_company on public.charters (company_id) where company_id is not null;

comment on column public.bookings.company_id is 'Set when the passenger marks the trip as a work trip for their company.';
comment on column public.charters.company_id is 'Set when the customer marks the hire as a work trip for their company.';

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------
create function private.my_membership()
returns public.company_members
language sql
stable
set search_path = ''
as $$
  select m.* from public.company_members m where m.user_id = auth.uid();
$$;

create function private.require_company_admin()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  v_member public.company_members%rowtype;
begin
  select * into v_member from private.my_membership();
  if v_member.company_id is null or v_member.role <> 'admin' then
    raise exception 'NOT_ADMIN' using errcode = '42501';
  end if;
  return v_member.company_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Create a company: the creator becomes its first admin.
-- -----------------------------------------------------------------------------
create function public.create_company(p_name text, p_rc_number text, p_billing_email text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null or not exists (select 1 from public.passengers where user_id = auth.uid()) then
    raise exception 'NOT_PASSENGER' using errcode = '42501';
  end if;
  if exists (select 1 from public.company_members where user_id = auth.uid()) then
    raise exception 'ALREADY_IN_COMPANY' using errcode = 'P0001';
  end if;
  insert into public.companies (name, rc_number, billing_email, created_by)
    values (trim(p_name), nullif(upper(replace(trim(coalesce(p_rc_number, '')), ' ', '')), ''), lower(trim(p_billing_email)), auth.uid())
    returning id into v_id;
  insert into public.company_members (company_id, user_id, role) values (v_id, auth.uid(), 'admin');
  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- My company: name, my role, and (admins only) members and open invites.
-- -----------------------------------------------------------------------------
create function public.my_company()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_member public.company_members%rowtype;
  v_company public.companies%rowtype;
  v_result jsonb;
begin
  select * into v_member from private.my_membership();
  if v_member.company_id is null then
    return null;
  end if;
  select * into v_company from public.companies where id = v_member.company_id;
  v_result := jsonb_build_object(
    'id', v_company.id, 'name', v_company.name, 'rc_number', v_company.rc_number,
    'billing_email', v_company.billing_email, 'created_at', v_company.created_at, 'role', v_member.role
  );
  if v_member.role = 'admin' then
    v_result := v_result || jsonb_build_object(
      'members', coalesce((
        select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'name', p.full_name, 'email', u.email, 'role', m.role, 'joined_at', m.joined_at) order by m.joined_at)
          from public.company_members m
          join auth.users u on u.id = m.user_id
          left join public.passengers p on p.user_id = m.user_id
         where m.company_id = v_member.company_id), '[]'::jsonb),
      'invites', coalesce((
        select jsonb_agg(jsonb_build_object('token', i.token, 'created_at', i.created_at, 'expires_at', i.expires_at) order by i.created_at desc)
          from public.company_invites i
         where i.company_id = v_member.company_id and i.used_at is null and i.revoked_at is null and i.expires_at > now()), '[]'::jsonb)
    );
  end if;
  return v_result;
end;
$$;

-- -----------------------------------------------------------------------------
-- Invites: admins create single-use links that work for 7 days.
-- -----------------------------------------------------------------------------
create function public.create_company_invite()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid := private.require_company_admin();
  v_token text;
begin
  if (select count(*) from public.company_invites
       where company_id = v_company and used_at is null and revoked_at is null and expires_at > now()) >= 20 then
    raise exception 'TOO_MANY_INVITES' using errcode = 'P0001';
  end if;
  v_token := replace(gen_random_uuid()::text, '-', '');
  insert into public.company_invites (token, company_id, created_by, expires_at)
    values (v_token, v_company, auth.uid(), now() + interval '7 days');
  return v_token;
end;
$$;

create function public.revoke_company_invite(p_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid := private.require_company_admin();
begin
  update public.company_invites set revoked_at = now()
   where token = p_token and company_id = v_company and used_at is null and revoked_at is null;
end;
$$;

-- What the join page shows before accepting (no sign-in needed to see the name).
create function public.company_invite(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('company', c.name, 'expires_at', i.expires_at)
    from public.company_invites i join public.companies c on c.id = i.company_id
   where i.token = p_token and i.used_at is null and i.revoked_at is null and i.expires_at > now();
$$;

create function public.join_company(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invite public.company_invites%rowtype;
begin
  if auth.uid() is null or not exists (select 1 from public.passengers where user_id = auth.uid()) then
    raise exception 'NOT_PASSENGER' using errcode = '42501';
  end if;
  select * into v_invite from public.company_invites
   where token = p_token and used_at is null and revoked_at is null and expires_at > now()
   for update;
  if v_invite.token is null then
    raise exception 'INVITE_INVALID' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.company_members where user_id = auth.uid()) then
    raise exception 'ALREADY_IN_COMPANY' using errcode = 'P0001';
  end if;
  insert into public.company_members (company_id, user_id, role) values (v_invite.company_id, auth.uid(), 'member');
  update public.company_invites set used_by = auth.uid(), used_at = now() where token = v_invite.token;
  return v_invite.company_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Members: admins change roles and remove people; anyone can leave. A company
-- always keeps at least one admin while it has members. Leaving unlinks
-- nothing: past work trips stay on the company's report.
-- -----------------------------------------------------------------------------
create function public.set_company_member_role(p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid := private.require_company_admin();
begin
  if p_role not in ('admin', 'member') then
    raise exception 'BAD_ROLE' using errcode = '22023';
  end if;
  if p_role = 'member' and (select count(*) from public.company_members where company_id = v_company and role = 'admin' and user_id <> p_user_id) = 0 then
    raise exception 'LAST_ADMIN' using errcode = 'P0001';
  end if;
  update public.company_members set role = p_role where company_id = v_company and user_id = p_user_id;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
end;
$$;

create function public.remove_company_member(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid;
  v_target public.company_members%rowtype;
begin
  if p_user_id = auth.uid() then
    select company_id into v_company from private.my_membership();
  else
    v_company := private.require_company_admin();
  end if;
  select * into v_target from public.company_members where company_id = v_company and user_id = p_user_id;
  if v_target.user_id is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_target.role = 'admin'
     and (select count(*) from public.company_members where company_id = v_company and role = 'admin') = 1
     and (select count(*) from public.company_members where company_id = v_company) > 1 then
    raise exception 'LAST_ADMIN' using errcode = 'P0001';
  end if;
  delete from public.company_members where company_id = v_company and user_id = p_user_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Work trips: the passenger tags their own booking or charter for their
-- company, or takes the tag off. Only while they are a member, and only for
-- trips that are not over.
-- -----------------------------------------------------------------------------
create function public.set_work_trip(p_code text, p_for_work boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.company_members%rowtype;
  v_code text := upper(trim(p_code));
  v_target uuid;
begin
  select * into v_member from private.my_membership();
  if v_member.company_id is null then
    raise exception 'NOT_IN_COMPANY' using errcode = '42501';
  end if;
  v_target := case when p_for_work then v_member.company_id else null end;

  if v_code like 'JJ-%' then
    update public.bookings b set company_id = v_target
      from public.trips t
     where b.reference_code = v_code and b.passenger_id = auth.uid() and t.id = b.trip_id
       and b.status in ('held', 'paid') and t.departure_at > now() - interval '2 days'
       and (b.company_id is null or b.company_id = v_member.company_id);
  elsif v_code like 'CH-%' then
    update public.charters set company_id = v_target
     where code = v_code and customer_id = auth.uid()
       and status in ('pending', 'paid', 'confirmed', 'completed') and ends_at > now() - interval '2 days'
       and (company_id is null or company_id = v_member.company_id);
  else
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  return case when p_for_work then 'work' else 'personal' end;
end;
$$;

-- For the toggle on a booking or charter page: null unless the signed-in
-- person is in a company and the trip is theirs.
create function public.work_trip_status(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_member public.company_members%rowtype;
  v_code text := upper(trim(p_code));
  v_company uuid;
  v_found boolean := false;
begin
  select * into v_member from private.my_membership();
  if v_member.company_id is null then
    return null;
  end if;
  if v_code like 'JJ-%' then
    select true, b.company_id into v_found, v_company from public.bookings b
     where b.reference_code = v_code and b.passenger_id = auth.uid();
  elsif v_code like 'CH-%' then
    select true, c.company_id into v_found, v_company from public.charters c
     where c.code = v_code and c.customer_id = auth.uid();
  end if;
  if not coalesce(v_found, false) or (v_company is not null and v_company <> v_member.company_id) then
    return null;
  end if;
  return jsonb_build_object('company', (select name from public.companies where id = v_member.company_id), 'for_work', v_company is not null);
end;
$$;

-- -----------------------------------------------------------------------------
-- The admin's report: every paid or cancelled work trip in a time range, with
-- what it cost after refunds.
-- -----------------------------------------------------------------------------
create function public.company_report(p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_company uuid := private.require_company_admin();
begin
  if p_to <= p_from or p_to - p_from > interval '400 days' then
    raise exception 'BAD_RANGE' using errcode = '22023';
  end if;
  return coalesce((
    select jsonb_agg(r order by r->>'travel_at')
      from (
        select jsonb_build_object(
                 'kind', 'seat', 'code', b.reference_code, 'travel_at', t.departure_at,
                 'origin', ro.origin, 'destination', ro.destination,
                 'traveller', coalesce(p.full_name, b.passenger_name), 'traveller_email', u.email,
                 'seats', (select count(*) from public.tickets tk where tk.booking_id = b.id) + coalesce(cardinality(b.cancelled_seats), 0),
                 'status', b.status::text, 'paid_ngn', b.amount_paid_ngn, 'refund_ngn', coalesce(b.refund_ngn, 0)
               ) as r
          from public.bookings b
          join public.trips t on t.id = b.trip_id
          join public.routes ro on ro.id = t.route_id
          left join auth.users u on u.id = b.passenger_id
          left join public.passengers p on p.user_id = b.passenger_id
         where b.company_id = v_company and b.status in ('paid', 'cancelled')
           and t.departure_at >= p_from and t.departure_at < p_to
        union all
        select jsonb_build_object(
                 'kind', 'charter', 'code', c.code, 'travel_at', c.pickup_at,
                 'origin', c.origin, 'destination', c.destination,
                 'traveller', p.full_name, 'traveller_email', u.email,
                 'seats', c.passenger_count,
                 'status', c.status, 'paid_ngn', c.price_ngn, 'refund_ngn', 0
               )
          from public.charters c
          left join auth.users u on u.id = c.customer_id
          left join public.passengers p on p.user_id = c.customer_id
         where c.company_id = v_company and c.status in ('paid', 'confirmed', 'completed')
           and c.pickup_at >= p_from and c.pickup_at < p_to
      ) rows
  ), '[]'::jsonb);
end;
$$;

-- -----------------------------------------------------------------------------
-- Grants: signed-in users only. Nothing for anon except the invite preview.
-- -----------------------------------------------------------------------------
revoke all on function private.my_membership() from public;
revoke all on function private.require_company_admin() from public;
revoke all on function public.create_company(text, text, text) from public, anon;
revoke all on function public.my_company() from public, anon;
revoke all on function public.create_company_invite() from public, anon;
revoke all on function public.revoke_company_invite(text) from public, anon;
revoke all on function public.company_invite(text) from public;
revoke all on function public.join_company(text) from public, anon;
revoke all on function public.set_company_member_role(uuid, text) from public, anon;
revoke all on function public.remove_company_member(uuid) from public, anon;
revoke all on function public.set_work_trip(text, boolean) from public, anon;
revoke all on function public.company_report(timestamptz, timestamptz) from public, anon;

grant execute on function public.create_company(text, text, text) to authenticated;
grant execute on function public.my_company() to authenticated;
grant execute on function public.create_company_invite() to authenticated;
grant execute on function public.revoke_company_invite(text) to authenticated;
grant execute on function public.company_invite(text) to anon, authenticated;
grant execute on function public.join_company(text) to authenticated;
grant execute on function public.set_company_member_role(uuid, text) to authenticated;
grant execute on function public.remove_company_member(uuid) to authenticated;
grant execute on function public.set_work_trip(text, boolean) to authenticated;
grant execute on function public.company_report(timestamptz, timestamptz) to authenticated;
revoke all on function public.work_trip_status(text) from public, anon;
grant execute on function public.work_trip_status(text) to authenticated;
