# Bus Terminal Booking App: Project Instructions

This file is read by Claude Code at the start of every session. Follow it on every task. The full product spec is in the build prompt; this file holds the standing rules.

## Stack
- Next.js (App Router) with TypeScript (strict mode on)
- Tailwind CSS for all styling
- Supabase for Postgres, auth, and row-level security
- Vitest and React Testing Library for unit tests
- Playwright for end-to-end tests
- Deploy target: Vercel or Netlify

Do not add a new library without asking first. Prefer what is already in the project.

## Commands
- `npm run dev`: start the local server
- `npm run build`: production build, must pass before a milestone is done
- `npm run lint`: lint, must pass
- `npm run test`: unit tests (Vitest)
- `npm run test:e2e`: Playwright tests

Run lint, type check, and unit tests before saying a task is done.

## Working rules
- Work in the milestone order from the build prompt. Stop at the end of each milestone, summarise what changed, and wait for approval before starting the next one.
- Make small, focused commits with clear messages.
- Do not change the schema without writing the migration file and explaining why.
- If a requirement in the spec is unclear or contradicts another part, ask before guessing.

## Money
- Store all money as whole-naira integers. Never use floats for money.
- Display money with `Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' })`.
- Pricing logic lives in one pure function with unit tests. Do not duplicate it in components.

## Time
- Store timestamps as `timestamptz` in UTC.
- Display all dates and times in `Africa/Lagos`.

## Seats, holds, and tickets
- The unique constraint on (trip_id, seat_number) in the tickets table is the source of truth for double-booking. Never rely on frontend checks alone.
- Create seat holds inside a database transaction.
- A hold lasts 10 minutes. Expired holds must not block seats.
- Each selected seat gets its own ticket with a unique ticket number and its own QR code.
- Seat layouts come from the vehicle type's layout data. Do not hard-code seat maps in components.

## Vehicle types
- Standard minibus: 18-seater Toyota Hiace
- Comfort ride: Toyota Sienna, 7 passenger seats
- Long-distance coach: 50-seater

Each vehicle type has its own layout. There is no standard/comfort split inside one vehicle.

## Payments
- Mock payment only. Never connect to a real payment provider or process real money.

## Security and secrets
- Never commit `.env`, `.env.local`, or any Supabase service role key.
- Use the Supabase anon key only in the browser. Keep service role access on the server.
- Operator pages require login. Row-level security must block passenger users from editing routes, vehicles, and trips.

## Accessibility and mobile
- Every seat needs a screen-reader label, for example "Seat 4B, available, ₦5,000".
- Seat maps must work on a phone screen and support keyboard navigation.

## Testing expectations
- Pricing, seat state, hold expiry, and ticket number generation all need unit tests.
- One Playwright test covers search, selecting two seats, booking, and seeing two tickets with different seat numbers.

## Git workflow
- Remote: https://github.com/EslaSk/Jeje-bus-booking.git. Work on `main` only. Do not create other branches unless asked.
- Authorship: the repo owner is the sole author. Commit only with the existing Git identity on this machine, and never change the Git user name or email.
- Never add a "Co-authored-by" trailer (for Claude or anyone else), and never add a "Generated with Claude Code" or similar footer or credit to commit messages, PR descriptions, or the README. A commit message is the subject line plus an optional body, with no attribution lines.
- When a milestone is finished and lint, type check, unit tests, and build all pass, commit and push before stopping for review.
- One commit per milestone, or one per logical change within a milestone. Keep commits small and focused.
- Subject format: "Milestone N: short description", for example "Milestone 3: seat map with real bus layout".
- Body: two to four lines listing what changed and anything the owner should check.
- Push to `main` after each commit. Never force push and never rewrite pushed history.
- Never commit `.env` files, keys, tokens, or passwords. If one is staged, unstage it and tell the owner.
- If a push fails, stop and report the error. Do not overwrite remote changes to fix it.
- After pushing, report the commit hash and the milestone it covers.
