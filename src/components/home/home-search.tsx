import { io } from "next/cache";
import { SearchForm } from "@/components/search/search-form";
import { DEFAULT_DESTINATION, HUB_CITY } from "@/lib/constants";
import { MAX_DAYS_AHEAD } from "@/lib/search";
import { addDays, lagosDateString } from "@/lib/time";
import { getRoutes, getVehicleTypes } from "@/lib/trips";
import { HOME_VEHICLE_FIELD_ID } from "@/lib/vehicle-choice";

export async function HomeSearch() {
  await io(); // "today" must be computed per request, in Lagos time
  const [routes, vehicleTypes] = await Promise.all([getRoutes(), getVehicleTypes()]);
  const today = lagosDateString();
  return (
    <SearchForm
      routes={routes}
      today={today}
      maxDate={addDays(today, MAX_DAYS_AHEAD)}
      vehicleTypes={vehicleTypes}
      vehicleFieldId={HOME_VEHICLE_FIELD_ID}
      defaults={{ from: HUB_CITY, to: DEFAULT_DESTINATION, date: today }}
    />
  );
}
