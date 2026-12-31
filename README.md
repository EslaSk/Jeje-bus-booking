# Jeje

Intercity bus booking for Nigeria. Search trips out of Abuja and across the
country, pick your exact seat on a top-down map of the real vehicle, pay through
a mock checkout, and get one QR-coded ticket per seat. Operators sign in to run
the timetable and see who is on every trip.

Built as a portfolio project. Payments are simulated and no money moves.

**Live demo:** [jejebus.vercel.app](https://jejebus.vercel.app)

![Seat map on a 50-seat coach](docs/screenshots/03-seat-map.png)

## Features

**Passengers** (search freely; an account is needed to book)

- Search by route, date, and vehicle type, with a seven-day strip of fares,
  vehicle and time-of-day filters, and sorting. Pick a vehicle straight from its
  card on the home page; if it does not run on your route, the results list the
  routes that have it.
- Seat maps drawn from each vehicle type's layout data: the 18-seat Toyota
  Hiace, the 7-seat Toyota Sienna, and the 50-seat coach. They work with a
  keyboard and a screen reader, and on a phone.
- Seats are held for 10 minutes while you add passenger details. If someone
  beats you to a seat, you see "Seat 4B was just taken".
- Mock checkout by card, bank transfer to a one-time account, OPay, or crypto
  (USDT, USDC, BTC at a fixed demo rate), then one ticket per seat, each with
  its own ticket number (`TKT-XXXXXX`) and QR code.
- Downloadable PDF boarding passes: one small slip per seat, with its QR code.
- Confirmation email with the slips attached, and a reminder email the day
  before the trip (through Resend, once a key is set).
- Reopen a booking on any device with its reference (`JJ-XXXXXX`) plus the
  email or phone used to book.

**Passenger accounts**

- Register with email and password (Google and Apple sign-in can be switched on,
  see below), with a "forgot password" email.
- Pick seats first: pressing Continue while signed out goes to sign in or
  register, then straight back to the same trip with the same seats selected.
- Registration asks Nigerians for their NIN (11 digits) and everyone else for a
  passport number and issuing country. Only the format is checked (no paid
  identity verification yet). Only the passenger can read it, and it is shown
  masked (`*******8901`) and never printed on tickets.
- `/account`: trips taken, upcoming trips (tickets, cancel), previous trips
  (book again), cancellations, profile, saved travellers for one-tap booking,
  change password, and delete account.
- Cancel a paid booking before departure for a mock refund: 100% at 24 hours or
  more, 80% from 2 to 24 hours, 50% under 2 hours, nothing after departure. The
  seats go straight back on sale. The tiers follow Nigerian consumer law (FCCPA
  2018 s.120 allows only a reasonable cancellation charge); have a lawyer check
  them before taking real passengers.

**Operators** (Supabase login)

- A dashboard of today's revenue, seats sold, departures, and live holds.
- Add, edit, and delete routes, vehicles, and trips.
- Every trip's seat map and passenger list, with revenue.

Money is stored as whole naira. Times are stored in UTC and shown in Lagos time,
and phone numbers are saved as +234.

## Screenshots

| | |
| --- | --- |
| ![Home](docs/screenshots/01-home.png) | ![Search results](docs/screenshots/02-search.png) |
| Home and search | Results with a fare strip |
| ![Seats held](docs/screenshots/04-hold.png) | ![Mock checkout](docs/screenshots/05-checkout.png) |
| Seats held for 10 minutes | Mock checkout |
| ![Tickets](docs/screenshots/06-tickets.png) | ![Operator trip](docs/screenshots/09-operator-trip.png) |
| One QR ticket per seat | Operator view of a trip |
| ![Operator dashboard](docs/screenshots/08-operator-dashboard.png) | <img src="docs/screenshots/07-phone-seat-map.png" alt="Seat map on a phone" width="260"> |
| Operator dashboard | Minibus seat map on a phone |

## Stack

Next.js 16 (App Router, TypeScript strict, Cache Components) · Tailwind CSS 4 ·
Supabase (Postgres, auth, row-level security) · Vitest and React Testing
Library · Playwright

## Photos and video

Free-to-use photos and video from Pexels, saved in `public/images/` and served through
Next.js image optimisation:

- Home hero: [Highway light trails at night](https://www.pexels.com/photo/dynamic-highway-light-trails-at-night-30195133/)
- Standard minibus: [Toyota HiAce](https://www.pexels.com/photo/custom-toyota-hiace-minivan-on-the-street-19548262/)
- Comfort ride: [Toyota Sienna](https://www.pexels.com/photo/car-near-wooden-house-at-night-12689694/)
- Long-distance coach: [White coach on a highway](https://www.pexels.com/photo/busy-highway-with-white-passenger-bus-in-eswatini-36972862/)
- Prestige hero background: [Mercedes-Benz V-Class/Vito](https://www.pexels.com/photo/33602221/) (`public/images/prestige-van.jpg`)
- Prestige 360° view: ["Prime Limousine (Mercedes-Benz V-class)"](https://sketchfab.com/3d-models/prime-limousine-mercedes-benz-v-class-034cce30564d4f6fb5569bb4faa91832) by monostudio, embedded with the Sketchfab viewer (`/prestige/360`)
- Jeje Express hero: [Woman handing over parcels](https://www.pexels.com/photo/man-delivering-parcels-6868623/) (`public/images/express-handover.jpg`)
- Loading intro video: [White van passing colonial buildings](https://www.pexels.com/video/white-van-passing-colonial-buildings-in-street-scene-28835675/)
  (a Toyota HiAce, trimmed to 3.6 seconds, played slightly slowed, and re-encoded for fast start; `public/intro/`,
  540p for phones and 720p for larger screens, about 250 KB and 170 KB).
  It plays once per browser tab, never with reduced motion, and is not
  downloaded at all when the intro is skipped.

To swap a vehicle photo, replace the file in `public/images/vehicles/` and
adjust its alt text and crop in `src/lib/vehicle-photos.ts`. The cards tint every
photo blue-teal (in `src/components/home/ride-types.tsx`) so they match the theme.

## Local setup

Requires Node 20+ and Docker (for the local Supabase stack).

```bash
npm install
npm run db:start            # starts local Supabase, prints the URL and keys
cp .env.example .env.local  # paste in the URL, anon key, and service role key
npm run db:reset            # applies migrations and loads supabase/seed.sql
npm run dev
```

The seed creates an operator account: `operator@jeje.test` /
`jeje-demo-operator`.

## Project layout

- `src/app/`: pages and server actions (`book/actions.ts` for passengers,
  `operator/actions.ts` for the console)
- `src/components/seat-map/`: the data-driven seat map
- `src/lib/`: pure logic with unit tests (pricing, seats, holds, codes,
  passenger details, payments, operator form checks)
- `src/proxy.ts`: keeps the operator session fresh and guards `/operator`
- `supabase/migrations/`: schema, constraints, row-level security, and the
  database functions for holds, payments, and the operator console
- `supabase/seed.sql`: vehicle types and layouts, 14 routes, 24 vehicles, a
  daily timetable, and sample bookings
- `e2e/`: Playwright tests

## Vehicle layouts

Each vehicle type stores its seat layout as JSON rows of seat letters and gaps
(`null` is an aisle or empty space). The seat map, the database's seat checks,
and the seat counts all read from that one source. Nothing is hard-coded in
components.

| Type | Seats | Layout |
| --- | --- | --- |
| Standard minibus (Toyota Hiace) | 18 | rows 1 to 4: 2 + aisle + 2, row 5: 2 |
| Comfort ride (Toyota Sienna) | 7 | 2, 3, 2 |
| Long-distance coach | 50 | rows 1 to 12: 2 + aisle + 2, row 13: 2 (toilet beside it) |

Long routes from Abuja (Lagos, Kano, Port Harcourt) and Kano to Lagos run
coaches. Shorter routes run the Hiace and the Sienna.

## How seat holds work

Passengers don't sign in. Choosing seats and pressing Continue calls the
`create_hold` database function, which in one transaction:

1. marks run-out holds on that trip as expired and deletes their tickets,
2. releases this device's previous hold, if there is one,
3. inserts a `held` booking (`expires_at` = now + 10 minutes) and one ticket per seat.

The unique constraint on `tickets (trip_id, seat_number)` is what stops double
booking. If two people race for a seat, Postgres makes the second insert wait
and then fail. The function reports that as `SEAT_TAKEN:4B`, and the seat map
shows "Seat 4B was just taken" and refreshes.

Expired holds never block anyone: every read (search, seat map) ignores held
bookings past `expires_at`. They are also tidied lazily, and every minute by
`pg_cron` where that extension is available.

The booking id is kept in an httpOnly cookie and never shown. A booking
reference on its own (`JJ-4KQ9TX`) can't open or change a hold. Booking status
only moves `held → paid` or `held → expired`, and a trigger enforces this.

## Mock checkout

Payments are simulated. Nothing connects to a real provider and no money moves.

| Test card | Result |
| --- | --- |
| `4111 1111 1111 1111` | succeeds |
| `4000 0000 0000 0002` | declined |
| any other number | declined: "Card declined. Try a test card." |

Use any future expiry and any 3-digit CVV. Bank transfer shows a demo account
number derived from the booking reference, so it is the same every time you
come back to that booking.

| Method | Demo behaviour |
| --- | --- |
| OPay | Enter any Nigerian mobile number and the request is approved. `0800 000 0000` declines. The number never leaves the browser. Plain labelled option, no OPay branding. |
| Crypto | Pick USDT (TRC-20), USDC (ERC-20) or BTC. The amount uses a fixed demo rate (₦1,600 per USDT/USDC, ₦160,000,000 per BTC), rounded up, and the address starts with `DEMO`: it is not valid on any network. Press "Simulate payment received". |

How it is built, so Paystack can replace the mock later:

- `src/lib/payments/types.ts` defines one `PaymentGateway` (runs in the browser)
  and one `PaymentVerifier` (runs on the server). The mock implements both.
- Card details stay in the browser. The card inputs have no `name` and the form
  has no action, and the only thing sent to the server is the gateway's result.
- The server checks the result (provider, booking, amount), then calls the
  `confirm_payment` database function with the service role key. Only that
  function can move a booking from `held` to `paid`, and the public anon key
  cannot call it. If the hold has run out it refuses and releases the seats.
- Paid bookings can be reopened on any device at `/bookings` with the
  reference plus the email or phone used to book.

`SUPABASE_SERVICE_ROLE_KEY` must be set in `.env.local` for payments to work.

## Boarding passes and emails

- **PDF slips:** `/bookings/<reference>/slips` downloads every seat's slip in
  one PDF; `?ticket=TKT-XXXXXX` downloads one. Each slip is 6 x 3 inches with
  the route, Lagos time, seat, ticket number and QR code. The ID number, phone
  and email are never printed. Same access rule as the booking page.
- **Confirmation email:** sent after payment, with the slips attached.
- **Reminder email:** Vercel Cron calls `/api/cron/reminders` every day at
  07:00 UTC (08:00 in Lagos) and reminds everyone travelling the next day.
  The same run retries any confirmation that failed in the last two days.
- Each email goes out once: the server claims the booking by setting
  `confirmation_sent_at` / `reminder_sent_at` before sending, and clears it
  again if sending fails.
- Without `RESEND_API_KEY` nothing is sent (the server logs "email skipped").
  With Resend's shared test sender (`onboarding@resend.dev`), Resend only
  delivers to your own Resend account email. To email passengers, verify a
  domain in Resend and set `EMAIL_FROM` to an address on it.

## Operator console

Sign in at `/operator/login`. The console is not linked from the public site; go to the address directly. With the seed
data, use `operator@jeje.test` / `jeje-demo-operator`.

- **Dashboard**: today's revenue, seats sold, departures, and live holds, plus
  today's trips with sold and held seats.
- **Trips**: one day at a time. Add, edit, or delete trips. Each trip page shows
  the seat map (press a seat to see who booked or is holding it), every paid
  booking and live hold, and revenue.
- **Routes** and **Vehicles**: add, edit, and delete. A minibus or Sienna can't be
  given a toilet, and plates are saved in capitals.

How access is enforced, in three layers:

1. `src/proxy.ts` refreshes the Supabase session and sends signed-out visitors
   to the login page.
2. Every operator page and server action calls `requireOperator()`, which checks
   the signed-in user against the `operators` table. Signing in with a passenger
   account is refused.
3. Row-level security has the final say. The console writes to the tables with
   the operator's own session, not the service key, so a passenger session can't
   change routes, vehicles, or trips even by calling the API directly. Totals and
   passenger lists come from `operator_*` database functions that check
   `is_operator()` first.

The database also refuses deletes that would break history: a route with trips,
a vehicle on trips, or a trip with bookings. The console explains why and what
to do instead.

Times are entered and shown in Lagos time and stored in UTC. To show the demo
login on a public deployment, set `JEJE_SHOW_DEMO_LOGIN=true` at build time.

## Tests

```bash
npm run test        # unit and component tests (Vitest)
npm run test:e2e    # Playwright, desktop and phone
```

Unit tests cover pricing, seat state, hold expiry, ticket and reference codes,
phone and email checks, the mock card rules, operator form checks, and the seat
map components.

The Playwright tests:

- search, select two seats, pay, and see two tickets with different seat numbers
  (and check that card details never leave the browser);
- a declined card leaves the seats held;
- the operator console is locked until an operator signs in;
- an operator schedules a trip, passengers find it in search, and the operator
  deletes it.

- signed out, a passenger picks a seat, signs in, comes back to the same seat,
  pays, sees the trip on their account, and cancels it for a refund.

Booking needs an account, so a global setup step creates (or resets) a confirmed
test passenger, `e2e-passenger@jeje.test`, with the service role key from
`.env.local` and a made-up NIN. They need a seeded database (`npm run db:reset`). They start `npm run dev`
automatically, or set `PLAYWRIGHT_BASE_URL` to use a running server.

## Deploying (Supabase and Vercel)

**1. Database.** Turn on **pg_cron** first (Dashboard > Database > Extensions)
in a new Supabase project. Then, from this folder:

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push --remote --dry-run        # lists the migrations, changes nothing
npx supabase db push --remote --include-seed  # migrations, then the demo data
```

With pg_cron on, the migrations schedule two jobs themselves:
- expiring run-out holds every minute;
- topping up the demo timetable every night, so the demo always has about three
  weeks of trips.

If you turned pg_cron on after pushing, run this once in the SQL editor:

```sql
select cron.schedule('jeje-expire-holds', '* * * * *', 'select public.expire_stale_holds()');
select cron.schedule('jeje-demo-timetable', '15 23 * * *', 'select private.schedule_demo_trips(21)');
```

Without pg_cron the app still works, because holds also expire whenever they are
read. Only the timetable stops growing; `select private.schedule_demo_trips(21);`
tops it up by hand.

**2. The operator password.** The seed's operator password is published in this
README, so pick one:
- Change it (Dashboard > Authentication > Users).
- Or keep it on purpose so visitors can try the console, and set
  `JEJE_SHOW_DEMO_LOGIN=true` to show it on the login page. Anyone can then edit
  the demo timetable.

To add a real operator, create the user under Authentication, then run:

```sql
insert into public.operators (user_id, full_name)
select id, 'Your Name' from auth.users where email = 'you@example.com';
```

**3. The app.** Import the repository into Vercel and set these environment
variables. The values are under Project Settings > API in Supabase.

| Variable | Notes |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon (publishable) key. Safe in the browser. |
| `SUPABASE_SERVICE_ROLE_KEY` | service role (secret) key. Server only: mark it sensitive and never prefix it with `NEXT_PUBLIC_`. |
| `JEJE_SHOW_DEMO_LOGIN` | Optional. `true` shows the demo operator login. Read at build time, so redeploy after changing it. |
| `NEXT_PUBLIC_AUTH_GOOGLE` | Optional. `on` shows "Continue with Google" once Google is set up in Supabase. |
| `NEXT_PUBLIC_AUTH_APPLE` | Optional. `on` shows "Continue with Apple" (needs a paid Apple Developer account). |
| `NEXT_PUBLIC_SITE_URL` | Optional. The public address used in sign-up, reset and booking emails. Without it the request's own address is used. |
| `RESEND_API_KEY` | Optional, secret. Turns on confirmation and reminder emails. Server only. |
| `EMAIL_FROM` | Optional. Sender, e.g. `Jeje <tickets@yourdomain.com>` on a domain verified in Resend. Defaults to Resend's test sender. |
| `EMAIL_REPLY_TO` | Optional. Where passenger replies go. |
| `CRON_SECRET` | Needed for reminders. Any long random string. Vercel sends it to the cron route; other callers are refused. |

Then deploy. Finally, set the Vercel URL as the Site URL under Supabase
Authentication > URL Configuration.

**4. Passenger sign-in.** Under Supabase Authentication > URL Configuration, add
these Redirect URLs so confirmation, password reset, and Google/Apple links come
back to the app:

```
https://<your-site>/auth/callback**
http://localhost:3000/auth/callback**
```

Supabase's built-in email sender allows only a few emails an hour, which is
fine for a demo. For real traffic, connect your own SMTP service (Authentication
> Emails > SMTP Settings), or turn off "Confirm email" (Authentication > Sign In
/ Providers > Email) so new accounts can book straight away.

For Google: create an OAuth client in Google Cloud (authorised redirect URI
`https://<project-ref>.supabase.co/auth/v1/callback`), paste its client ID
and secret into Supabase Authentication > Sign In / Providers > Google, then set
`NEXT_PUBLIC_AUTH_GOOGLE=on` in Vercel and redeploy. Apple works the same
way under the Apple provider.
