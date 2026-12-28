-- =============================================================================
-- Milestone 18: record that a passenger agreed to the Terms and Privacy Policy
--
-- Why this schema change:
--  * Every new passenger must agree to the Terms and Conditions and the
--    Privacy Policy before their account is created. We keep which version
--    they agreed to and when, so it can be shown later and so a future
--    version can ask people to agree again.
--  * Passengers who signed up before the terms existed keep null in both
--    columns. Both are set together or not at all.
-- =============================================================================

alter table public.passengers
  add column terms_version     text check (terms_version is null or terms_version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  add column terms_accepted_at timestamptz,
  add constraint passengers_terms_together check ((terms_version is null) = (terms_accepted_at is null));

comment on column public.passengers.terms_version is 'Date-stamped version of the Terms and Privacy Policy the passenger agreed to at sign-up.';
comment on column public.passengers.terms_accepted_at is 'When they agreed.';
