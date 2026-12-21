-- =============================================================================
-- Jeje: seat map
--
-- Why this migration exists: the seat picker needs the vehicle's layout plus
-- which seats are held or taken on one trip. Tickets and bookings are not
-- publicly readable, so this security-definer function returns seat numbers
-- and their status only, never passenger details or booking ids.
--
-- Status rules (hold expiry is applied at read time):
--   'taken' : the seat's booking is paid
--   'held'  : the seat's booking is held and expires_at is still in the future
--   expired holds are left out entirely, so those seats show as available
-- =============================================================================

create function public.get_seat_map(p_trip_id uuid)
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
    ), '[]'::jsonb)
  )
  from public.trips t
  join public.vehicles v       on v.id = t.vehicle_id
  join public.vehicle_types vt on vt.id = v.vehicle_type_id
  where t.id = p_trip_id;
$$;

comment on function public.get_seat_map(uuid) is
  'Layout and held/taken seats for one trip. No passenger data. Returns null for an unknown trip.';

revoke execute on function public.get_seat_map(uuid) from public;
grant execute on function public.get_seat_map(uuid) to anon, authenticated;
