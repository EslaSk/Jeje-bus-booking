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
