-- Milestone 17 follow-up: the server (service role) needs table access to the
-- company tables for maintenance, such as the end-to-end test reset. This
-- project does not grant new tables to service_role by default. Browsers
-- (anon, authenticated) still have no direct access.
grant select, insert, update, delete on public.companies, public.company_members, public.company_invites to service_role;
