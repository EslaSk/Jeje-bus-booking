import { io } from "next/cache";
import { SearchForm } from "@/components/search/search-form";
import { DEFAULT_DESTINATION, HUB_CITY } from "@/lib/constants";
import { MAX_DAYS_AHEAD } from "@/lib/search";
import { addDays, lagosDateString } from "@/lib/time";
import { getRoutes } from "@/lib/trips";

export async function HomeSearch() {
  await io(); // "today" must be computed per request, in Lagos time
  const routes = await getRoutes();
  const today = lagosDateString();
  return (
    <SearchForm
      routes={routes}
      today={today}
      maxDate={addDays(today, MAX_DAYS_AHEAD)}
      defaults={{ from: HUB_CITY, to: DEFAULT_DESTINATION, date: today }}
    />
  );
}
