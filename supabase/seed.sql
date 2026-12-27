-- =============================================================================
-- Jeje: seed data
--
-- Loaded by `supabase db reset` after the migrations. Safe to re-run on a reset
-- database. Trips are generated relative to "today" in Africa/Lagos, so the
-- demo always has upcoming departures for the next 21 days.
--
-- Terminal names are generic area names. No real transport companies are used.
-- =============================================================================

-- Random code from an unambiguous alphabet (no 0/O, no 1/I). Session-only helper.
create function pg_temp.random_code(len integer)
returns text
language sql
volatile
as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::integer, 1), '')
  from generate_series(1, len);
$$;

-- -----------------------------------------------------------------------------
-- Vehicle types and their seat layouts
-- Driver sits front-left and the door is front-right (Nigeria drives on the right).
-- -----------------------------------------------------------------------------

insert into public.vehicle_types (slug, name, seat_count, description, amenities, layout) values
(
  'minibus',
  'Standard minibus',
  18,
  '18-seater Toyota Hiace. The plain, budget option for short and mid-range routes.',
  '{}',
  '{
    "columns": 5,
    "front": { "driver": "left", "door": "right" },
    "rows": [
      { "row": 1, "cells": ["A", "B", null, "C", "D"] },
      { "row": 2, "cells": ["A", "B", null, "C", "D"] },
      { "row": 3, "cells": ["A", "B", null, "C", "D"] },
      { "row": 4, "cells": ["A", "B", null, "C", "D"] },
      { "row": 5, "cells": ["A", "B", null, null, null] }
    ]
  }'
),
(
  'comfort',
  'Comfort ride',
  7,
  'Toyota Sienna with 7 passenger seats. Air conditioning, more legroom, and a private feel.',
  '{"Air conditioning", "Extra legroom", "Private ride"}',
  '{
    "columns": 3,
    "front": { "driver": "left", "door": "right" },
    "rows": [
      { "row": 1, "cells": ["A", null, "B"] },
      { "row": 2, "cells": ["A", "B", "C"] },
      { "row": 3, "cells": ["A", null, "B"] }
    ]
  }'
),
(
  'coach',
  'Long-distance coach',
  50,
  '50-seater luxury coach for long routes. Air conditioning and reclining seats; some coaches have an on-board toilet.',
  '{"Air conditioning", "Reclining seats"}',
  jsonb_build_object(
    'columns', 5,
    'front', jsonb_build_object('driver', 'left', 'door', 'right'),
    'rows',
      (select jsonb_agg(jsonb_build_object('row', r, 'cells', '["A", "B", null, "C", "D"]'::jsonb) order by r)
       from generate_series(1, 12) as r)
      || '[{ "row": 13, "cells": ["A", "B", null, null, null] }]'::jsonb
  )
);

-- -----------------------------------------------------------------------------
-- Routes (both directions). Abuja is the hub; the other routes keep the demo
-- covering the west (Lagos, Ibadan), north (Kano), east (Enugu) and south
-- (Port Harcourt). Distances are approximate road distances.
-- -----------------------------------------------------------------------------

insert into public.routes (origin, origin_terminal, destination, destination_terminal, distance_km) values
  -- Abuja hub
  ('Abuja',         'Utako Terminal',      'Lagos',         'Ojota Terminal',      758),
  ('Lagos',         'Ojota Terminal',      'Abuja',         'Utako Terminal',      758),
  ('Abuja',         'Utako Terminal',      'Kano',          'Naibawa Terminal',    358),
  ('Kano',          'Naibawa Terminal',    'Abuja',         'Utako Terminal',      358),
  ('Abuja',         'Utako Terminal',      'Enugu',         'Holy Ghost Terminal', 390),
  ('Enugu',         'Holy Ghost Terminal', 'Abuja',         'Utako Terminal',      390),
  ('Abuja',         'Utako Terminal',      'Port Harcourt', 'Mile 1 Terminal',     600),
  ('Port Harcourt', 'Mile 1 Terminal',     'Abuja',         'Utako Terminal',      600),
  -- Regional routes
  ('Lagos',         'Ojota Terminal',      'Ibadan',        'Iwo Road Terminal',   128),
  ('Ibadan',        'Iwo Road Terminal',   'Lagos',         'Ojota Terminal',      128),
  ('Enugu',         'Holy Ghost Terminal', 'Port Harcourt', 'Mile 1 Terminal',     254),
  ('Port Harcourt', 'Mile 1 Terminal',     'Enugu',         'Holy Ghost Terminal', 254),
  ('Kano',          'Naibawa Terminal',    'Lagos',         'Ojota Terminal',      1003),
  ('Lagos',         'Ojota Terminal',      'Kano',          'Naibawa Terminal',    1003);

-- -----------------------------------------------------------------------------
-- Vehicles. Plate numbers are fictional.
-- -----------------------------------------------------------------------------

insert into public.vehicles (vehicle_type_id, name, plate_number, has_toilet)
select vt.id, v.name, v.plate, v.has_toilet
from (values
  ('minibus', 'Hiace 01',  'KJA-214HA', false),
  ('minibus', 'Hiace 02',  'KJA-358HB', false),
  ('minibus', 'Hiace 03',  'IBD-472HC', false),
  ('minibus', 'Hiace 04',  'IBD-519HD', false),
  ('minibus', 'Hiace 05',  'ABJ-603HE', false),
  ('minibus', 'Hiace 06',  'ENU-741HF', false),
  ('minibus', 'Hiace 07',  'ENU-826HG', false),
  ('minibus', 'Hiace 08',  'PHC-935HH', false),
  ('minibus', 'Hiace 09',  'ABJ-772HK', false),
  ('minibus', 'Hiace 10',  'KJA-883HL', false),
  ('comfort', 'Sienna 01', 'KJA-118SA', false),
  ('comfort', 'Sienna 02', 'IBD-227SB', false),
  ('comfort', 'Sienna 03', 'ABJ-336SC', false),
  ('comfort', 'Sienna 04', 'ENU-445SD', false),
  ('comfort', 'Sienna 05', 'ENU-554SE', false),
  ('coach',   'Coach 01',  'ABJ-501CA', true),
  ('coach',   'Coach 02',  'ABJ-602CB', true),
  ('coach',   'Coach 03',  'KJA-703CC', true),
  ('coach',   'Coach 04',  'KJA-804CD', true),
  ('coach',   'Coach 05',  'ABJ-905CE', false),
  ('coach',   'Coach 06',  'ABJ-116CF', false),
  ('coach',   'Coach 07',  'KAN-227CG', false),
  ('coach',   'Coach 08',  'ABJ-338CH', true),
  ('coach',   'Coach 09',  'PHC-449CJ', true),
  ('coach',   'Coach 10',  'KAN-551CK', true),
  ('coach',   'Coach 11',  'KJA-662CL', true)
) as v(type_slug, name, plate, has_toilet)
join public.vehicle_types vt on vt.slug = v.type_slug;

-- -----------------------------------------------------------------------------
-- Trips: a daily timetable for the next 21 days (Lagos dates and times).
-- Long routes (Abuja to Lagos, Kano, Port Harcourt; Kano to Lagos) run the
-- 50-seat coach; Abuja <-> Lagos also has a cheaper daily Hiace. Shorter routes
-- run the Hiace and the Sienna.
-- Each slot has its own vehicle and its own price per seat (whole naira).
-- -----------------------------------------------------------------------------

insert into private.demo_timetable (origin, destination, plate_number, depart_local, price_ngn) values
  -- Abuja <-> Lagos: long haul, coach (day and night) plus a budget Hiace
  ('Abuja',         'Lagos',         'ABJ-501CA', time '06:00', 18500),
  ('Abuja',         'Lagos',         'ABJ-602CB', time '18:00', 19500),
  ('Abuja',         'Lagos',         'ABJ-772HK', time '07:30', 14000),
  ('Lagos',         'Abuja',         'KJA-703CC', time '06:00', 18500),
  ('Lagos',         'Abuja',         'KJA-804CD', time '18:00', 19500),
  ('Lagos',         'Abuja',         'KJA-883HL', time '07:30', 14000),
  -- Abuja <-> Kano: coach
  ('Abuja',         'Kano',          'ABJ-905CE', time '07:00',  8000),
  ('Abuja',         'Kano',          'ABJ-116CF', time '13:00',  8000),
  ('Kano',          'Abuja',         'KAN-227CG', time '08:00',  8000),
  -- Abuja <-> Port Harcourt: coach
  ('Abuja',         'Port Harcourt', 'ABJ-338CH', time '06:30', 16000),
  ('Port Harcourt', 'Abuja',         'PHC-449CJ', time '06:30', 16000),
  -- Abuja <-> Enugu: minibus and comfort
  ('Abuja',         'Enugu',         'ABJ-603HE', time '07:00',  9000),
  ('Abuja',         'Enugu',         'ABJ-336SC', time '09:00', 22000),
  ('Enugu',         'Abuja',         'ENU-741HF', time '08:00',  9000),
  ('Enugu',         'Abuja',         'ENU-445SD', time '10:00', 22000),
  -- Lagos <-> Ibadan: short hop, minibus and comfort
  ('Lagos',         'Ibadan',        'KJA-214HA', time '07:00',  5000),
  ('Lagos',         'Ibadan',        'KJA-358HB', time '14:00',  5000),
  ('Lagos',         'Ibadan',        'KJA-118SA', time '09:00', 12000),
  ('Ibadan',        'Lagos',         'IBD-472HC', time '08:00',  5000),
  ('Ibadan',        'Lagos',         'IBD-519HD', time '16:00',  5000),
  ('Ibadan',        'Lagos',         'IBD-227SB', time '15:00', 12000),
  -- Enugu <-> Port Harcourt: minibus and comfort
  ('Enugu',         'Port Harcourt', 'ENU-826HG', time '07:00',  7500),
  ('Enugu',         'Port Harcourt', 'ENU-554SE', time '10:00', 15000),
  ('Port Harcourt', 'Enugu',         'PHC-935HH', time '08:00',  7500),
  -- Kano <-> Lagos: the longest run, coach only
  ('Kano',          'Lagos',         'KAN-551CK', time '05:30', 24000),
  ('Lagos',         'Kano',          'KJA-662CL', time '05:30', 24000);

-- Trips for the next 21 days (today's already-departed slots are skipped).
-- In production pg_cron tops this up nightly, so the demo never runs dry.
select private.schedule_demo_trips(21);

-- -----------------------------------------------------------------------------
-- Sample paid bookings, so search shows realistic "seats left" and seat maps
-- show taken seats. Trips closer to departure are fuller. Seats in the same row
-- on the same trip are grouped into one booking (a family or group of friends),
-- and each seat gets its own ticket.
-- -----------------------------------------------------------------------------

do $$
declare
  passenger_names text[] := array[
    'Adaeze Okafor', 'Tunde Bakare', 'Chinedu Eze', 'Aisha Bello', 'Folake Adeyemi',
    'Ibrahim Musa', 'Ngozi Nwankwo', 'Emeka Obi', 'Halima Yusuf', 'Segun Ogunleye',
    'Funmilayo Akande', 'Uche Okonkwo', 'Zainab Abdullahi', 'Kelechi Uzor', 'Bisi Lawal',
    'Musa Danjuma', 'Chiamaka Ibe', 'Yemi Alade', 'Amina Sani', 'Obinna Chukwu'
  ];
  grp            record;
  seat           text;
  passenger      text;
  new_booking_id uuid;
  booked_at      timestamptz;
begin
  for grp in
    select
      t.id as trip_id,
      t.departure_at,
      t.price_per_seat_ngn,
      s.row_no,
      array_agg(s.seat_number order by s.col_index) as seats
    from public.trips t
    join public.vehicles v       on v.id = t.vehicle_id
    join public.vehicle_types vt on vt.id = v.vehicle_type_id
    cross join lateral public.layout_seats(vt.layout) s
    -- fill falls from about 60% for tomorrow to 10% three weeks out
    where abs(hashtext(t.id::text || s.seat_number)::bigint) % 100
          < greatest(10, 60 - 3 * floor(extract(epoch from (t.departure_at - now())) / 86400)::integer)
    group by t.id, t.departure_at, t.price_per_seat_ngn, s.row_no
  loop
    passenger := passenger_names[1 + abs(hashtext(grp.trip_id::text || grp.row_no::text)::bigint) % array_length(passenger_names, 1)];
    booked_at := least(now(), grp.departure_at - interval '1 hour') - (random() * interval '3 days');

    -- retry on the (very unlikely) chance of a reference code collision
    loop
      begin
        insert into public.bookings (
          reference_code, trip_id, passenger_name, phone, email, status, paid_at, created_at,
          payment_method, payment_provider, payment_reference, amount_paid_ngn
        ) values (
          'JJ-' || pg_temp.random_code(6),
          grp.trip_id,
          passenger,
          '+23480' || lpad((abs(hashtext(passenger || grp.trip_id::text)::bigint) % 100000000)::text, 8, '0'),
          lower(replace(passenger, ' ', '.')) || '@example.com',
          'paid',
          booked_at + interval '4 minutes',
          booked_at,
          case when abs(hashtext(passenger)::bigint) % 3 = 0 then 'bank_transfer' else 'card' end,
          'mock',
          'MOCK-' || pg_temp.random_code(10),
          grp.price_per_seat_ngn * cardinality(grp.seats)
        )
        returning id into new_booking_id;
        exit;
      exception when unique_violation then
        -- collided on reference_code or payment_reference; try new ones
      end;
    end loop;

    foreach seat in array grp.seats loop
      loop
        begin
          insert into public.tickets (booking_id, trip_id, seat_number, ticket_number, created_at)
          values (new_booking_id, grp.trip_id, seat, 'TKT-' || pg_temp.random_code(6), booked_at + interval '4 minutes');
          exit;
        exception when unique_violation then
          -- collided on ticket_number; try a new one
        end;
      end loop;
    end loop;
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- Demo operator account: LOCAL DEVELOPMENT ONLY.
--   email:    operator@jeje.test
--   password: jeje-demo-operator
-- On a hosted project, create the user in the Supabase dashboard instead and
-- insert their id into public.operators.
-- -----------------------------------------------------------------------------

do $$
declare
  operator_id uuid := '6f1c2a9e-0b7d-4c35-9a52-3f8e1d4b7c10';
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', operator_id, 'authenticated', 'authenticated',
    'operator@jeje.test', extensions.crypt('jeje-demo-operator', extensions.gen_salt('bf')), now(),
    '{"provider": "email", "providers": ["email"]}', '{"full_name": "Demo Operator"}', now(), now(),
    '', '', '', ''
  );

  insert into auth.identities (
    provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) values (
    operator_id::text, operator_id,
    jsonb_build_object('sub', operator_id::text, 'email', 'operator@jeje.test', 'email_verified', true),
    'email', now(), now(), now()
  );

  insert into public.operators (user_id, full_name, role) values (operator_id, 'Demo Operator', 'owner');
end;
$$;

-- Jeje Express hold space per vehicle type (units: small parcel 1, medium 2, large 4).
update public.vehicle_types set parcel_capacity = case slug when 'minibus' then 20 when 'comfort' then 6 when 'coach' then 60 else 0 end;

-- Jeje Charter: vehicles kept for whole-vehicle hire (Milestone 13).
insert into public.vehicles (vehicle_type_id, name, plate_number, has_toilet, for_charter)
select vt.id, v.name, v.plate, v.has_toilet, true
  from (values
    ('minibus', 'Charter Hiace 1', 'LND-101CH', false),
    ('minibus', 'Charter Hiace 2', 'LND-102CH', false),
    ('minibus', 'Charter Hiace 3', 'ABJ-103CH', false),
    ('comfort', 'Charter Sienna 1', 'LND-201CH', false),
    ('comfort', 'Charter Sienna 2', 'LND-202CH', false),
    ('comfort', 'Charter Sienna 3', 'ABJ-203CH', false),
    ('comfort', 'Charter Sienna 4', 'ABJ-204CH', false),
    ('coach', 'Charter Coach 1', 'LND-301CH', true)
  ) as v(slug, name, plate, has_toilet)
  join public.vehicle_types vt on vt.slug = v.slug
on conflict (plate_number) do nothing;
