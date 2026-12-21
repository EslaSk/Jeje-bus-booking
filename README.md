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
