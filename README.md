# Jeje

Bus terminal booking for Nigerian intercity travel: search trips, pick seats on a
top-down vehicle map, and get one QR-coded ticket per seat.

> Work in progress. The full write-up (seat-locking design, vehicle layouts,
> ticket design, screenshots) lands with the final milestone.

## Stack

Next.js (App Router, TypeScript) · Tailwind CSS · Supabase (Postgres, auth, RLS) ·
Vitest · Playwright

## Local setup

Requires Node 20+ and Docker (for the local Supabase stack).

```bash
npm install
npm run db:start          # starts local Supabase, prints the URL and anon key
cp .env.example .env.local  # paste the URL and anon key in
npm run db:reset          # applies migrations and loads supabase/seed.sql
npm run dev
```

The seed creates a local-only operator account: `operator@jeje.test` /
`jeje-demo-operator`.

## Database

- `supabase/migrations/`: schema, constraints, and row-level security
- `supabase/seed.sql`: vehicle types and layouts, routes, vehicles, 21 days of trips, sample bookings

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

## Operator console

Sign in at `/operator/login` (there is also a link in the footer). With the seed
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
npm run test:e2e    # Playwright: card payment success and decline, desktop and phone
```

The end-to-end tests need a seeded database (`npm run db:reset`). They start
`npm run dev` automatically, or set `PLAYWRIGHT_BASE_URL` to use a running server.
