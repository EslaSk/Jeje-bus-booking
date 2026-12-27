-- =============================================================================
-- Jeje: daily figures for the operator dashboard charts (Milestone 11, part 4)
-- =============================================================================
-- Why this migration: the dashboard gains week and month views. One function
-- returns a row per Lagos calendar day so the app can chart it without reading
-- bookings directly (staff can't). Money (net revenue after refunds) is null
-- unless the caller is an owner, the same rule as operator_dashboard.
-- =============================================================================

create function public.operator_daily_stats(p_from date, p_to date)
returns table (
  day             date,
  bookings_paid   integer,
  seats_sold      integer,
  cancellations   integer,
  revenue_ngn     bigint,
  ratings         integer,
  average_stars   numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_owner boolean := public.is_owner();
begin
  perform private.require_operator();
  if p_to < p_from or p_to - p_from > 92 then
    raise exception 'BAD_RANGE' using errcode = '22023';
  end if;

  return query
  with days as (
    select d::date as day,
           (d::timestamp at time zone 'Africa/Lagos') as day_start,
           ((d + interval '1 day')::timestamp at time zone 'Africa/Lagos') as day_end
      from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') d
  )
  select
    days.day,
    (select count(*)::int from public.bookings b
      where b.status in ('paid', 'cancelled') and b.paid_at >= days.day_start and b.paid_at < days.day_end),
    (select count(*)::int from public.tickets tk join public.bookings b on b.id = tk.booking_id
      where b.status = 'paid' and b.paid_at >= days.day_start and b.paid_at < days.day_end),
    (select count(*)::int from public.bookings b
      where b.status = 'cancelled' and b.cancelled_at >= days.day_start and b.cancelled_at < days.day_end),
    case when v_owner then (
      select coalesce(sum(coalesce(b.amount_paid_ngn, 0) - coalesce(b.refund_ngn, 0)), 0)::bigint from public.bookings b
       where b.status in ('paid', 'cancelled') and b.paid_at >= days.day_start and b.paid_at < days.day_end
    ) end,
    (select count(*)::int from public.trip_ratings r where r.created_at >= days.day_start and r.created_at < days.day_end),
    (select round(avg(r.stars), 2) from public.trip_ratings r where r.created_at >= days.day_start and r.created_at < days.day_end)
  from days
  order by days.day;
end;
$$;

revoke all on function public.operator_daily_stats(date, date) from public, anon;
grant execute on function public.operator_daily_stats(date, date) to authenticated;
