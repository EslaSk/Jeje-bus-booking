-- =============================================================================
-- Jeje: a "cancelled" booking status
--
-- Why this migration exists: milestone 8 lets passengers cancel a paid booking
-- for a (mock) refund. Postgres cannot use a new enum value in the same
-- transaction that adds it, so the value is added on its own here and used by
-- the next migration.
-- =============================================================================

alter type public.booking_status add value if not exists 'cancelled';
