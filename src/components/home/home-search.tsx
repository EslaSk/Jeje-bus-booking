import { io } from "next/cache";
import { SearchForm } from "@/components/search/search-form";
import { DEFAULT_DESTINATION, HUB_CITY } from "@/lib/constants";
import { MAX_DAYS_AHEAD } from "@/lib/search";
import { addDays, lagosDateString } from "@/lib/time";
import { getRoutes, getScheduledVehicleTypes } from "@/lib/trips";
import { HOME_VEHICLE_FIELD_ID } from "@/lib/vehicle-choice";
import { getLocale } from "@/lib/i18n/server";
import { searchLabels } from "@/lib/i18n/search-labels";

export async function HomeSearch() {
  await io(); // "today" must be computed per request, in Lagos time
  const [routes, vehicleTypes, locale] = await Promise.all([getRoutes(), getScheduledVehicleTypes(), getLocale()]);
  const today = lagosDateString();
  return (
    <SearchForm
      routes={routes}
      today={today}
      maxDate={addDays(today, MAX_DAYS_AHEAD)}
      vehicleTypes={vehicleTypes}
      vehicleFieldId={HOME_VEHICLE_FIELD_ID}
      defaults={{ from: HUB_CITY, to: DEFAULT_DESTINATION, date: today }}
      labels={searchLabels(locale)}
    />
  );
}
