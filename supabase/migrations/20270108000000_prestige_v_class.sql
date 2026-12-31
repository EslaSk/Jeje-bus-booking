-- =============================================================================
-- Jeje Prestige becomes a 6-seat Mercedes-Benz V-Class (Milestone 18)
-- =============================================================================
-- Why this migration:
--  * The owner chose the Mercedes-Benz V-Class for Prestige instead of the
--    Sprinter. A V-Class takes at most 7 passengers, and the VIP layout Jeje
--    uses is 6 leather captain's chairs in three rows of two. The site must not
--    promise 9 seats, so the Prestige vehicle type gets the new name, seat
--    count, description and layout, and the two Prestige vans are renamed.
--  * seat_count and layout change in one statement, so the
--    vehicle_types_layout_valid check sees a matching pair. create_charter
--    already caps passengers at seat_count, so Prestige hires now allow 6.
--  * Existing charters keep their recorded passenger count; only new hires
--    are checked against the new limit.
-- =============================================================================

update public.vehicle_types
   set name = 'Prestige V-Class',
       seat_count = 6,
       description = 'Mercedes-Benz V-Class with 6 leather captain''s chairs in three rows of two. Drinks, snacks, a welcome pack and meet & greet included.',
       amenities = '{"Leather captain''s chairs", "Wi-Fi", "Drinks and snacks", "Welcome pack", "Meet & greet", "USB-C charging", "Air conditioning"}',
       layout = '{
         "columns": 3,
         "front": { "driver": "left", "door": "right" },
         "rows": [
           { "row": 1, "cells": ["A", null, "B"] },
           { "row": 2, "cells": ["A", null, "B"] },
           { "row": 3, "cells": ["A", null, "B"] }
         ]
       }'::jsonb
 where slug = 'prestige';

update public.vehicles v
   set name = replace(v.name, 'Prestige Sprinter', 'Prestige V-Class')
  from public.vehicle_types vt
 where vt.id = v.vehicle_type_id
   and vt.slug = 'prestige'
   and v.name like 'Prestige Sprinter%';
