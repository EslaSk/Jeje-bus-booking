-- Data only, no schema change.
--
-- Abuja <-> Lagos ran only the 50-seat coach, so passengers on the busiest route
-- had no cheaper option. This adds one daily Toyota Hiace each way (07:30 Lagos
-- time, NGN 14,000 a seat, against NGN 18,500 for the coach).
--
-- It is a migration, not just a seed change, so it reaches the live project
-- (`supabase db push`). On a fresh database the migrations run before seed.sql,
-- when there are no vehicle types or routes yet, so every insert below matches
-- nothing and seed.sql (which carries the same rows) fills them in instead.
-- Safe to run more than once.

insert into public.vehicles (vehicle_type_id, name, plate_number, has_toilet)
select vt.id, v.name, v.plate, false
from (values
  ('Hiace 09', 'ABJ-772HK'),
  ('Hiace 10', 'KJA-883HL')
) as v(name, plate)
join public.vehicle_types vt on vt.slug = 'minibus'
on conflict (plate_number) do nothing;

insert into private.demo_timetable (origin, destination, plate_number, depart_local, price_ngn)
select s.origin, s.destination, s.plate, s.depart_local, s.price_ngn
from (values
  ('Abuja', 'Lagos', 'ABJ-772HK', time '07:30', 14000),
  ('Lagos', 'Abuja', 'KJA-883HL', time '07:30', 14000)
) as s(origin, destination, plate, depart_local, price_ngn)
where exists (select 1 from public.vehicles v where v.plate_number = s.plate)
  and exists (select 1 from public.routes r where r.origin = s.origin and r.destination = s.destination)
on conflict (plate_number, depart_local) do nothing;

-- Schedule the new departures for the next 21 days straight away; the nightly
-- pg_cron job keeps them topped up after that.
select private.schedule_demo_trips(21);
