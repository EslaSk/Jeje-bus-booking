-- =============================================================================
-- Jeje: explicit table privileges for the API roles
--
-- Why this migration exists: newer Supabase projects no longer grant the API
-- roles (anon, authenticated, service_role) access to new tables by default.
-- The earlier migrations relied on those default grants, so on a fresh hosted
-- project the home page's route list and the whole operator console were
-- refused with "permission denied". Search, seat maps, holds, and payments
-- kept working because they go through database functions.
--
-- These grants say which roles may *attempt* each statement. Row-level
-- security (first migration) still decides which rows they can see or change:
-- for example, authenticated users may attempt an update on routes, but only
-- operators pass the policy. Bookings, tickets, and operators stay hidden from
-- anon entirely; passengers reach their own booking only through functions.
-- =============================================================================

grant usage on schema public to anon, authenticated, service_role;

-- Catalogue data: anyone can read (passenger search, home page, trip pages).
grant select on public.vehicle_types, public.routes, public.vehicles, public.trips
  to anon, authenticated;

-- Operator console writes. RLS allows them for operators only.
grant insert, update, delete on public.routes, public.vehicles, public.trips
  to authenticated;

-- Signed-in reads guarded by RLS: an operator's own row, and bookings and
-- tickets for operators only.
grant select on public.operators, public.bookings, public.tickets
  to authenticated;

-- Server-side admin access (the service role bypasses RLS). The app itself only
-- uses it to call confirm_payment, but dashboard tooling expects table access.
grant select, insert, update, delete on all tables in schema public to service_role;
