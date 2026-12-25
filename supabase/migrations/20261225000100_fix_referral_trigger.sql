-- =============================================================================
-- Jeje: fix the new-passenger referral trigger (Milestone 9 follow-up)
--
-- Why this migration exists: private.passengers_new_referral called
-- private.new_referral_code(). Trigger functions run as the caller, and the
-- API roles (authenticated, service_role) have no USAGE on the private schema,
-- so saving a new passenger profile failed with "permission denied for schema
-- private". The trigger now builds the code itself, without touching the
-- private schema. The unique constraint on referral_code still catches the
-- very rare clash (32^6 codes); saving again picks a fresh code.
-- =============================================================================

create or replace function private.passengers_new_referral()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text := '';
  i int;
begin
  for i in 1..6 loop
    v_code := v_code || substr(alphabet, 1 + floor(random() * 32)::int, 1);
  end loop;
  new.referral_code := v_code;
  if current_user in ('authenticated', 'anon') then
    new.referred_by := null;
    new.referred_at := null;
  end if;
  return new;
end;
$$;
