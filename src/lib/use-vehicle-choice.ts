"use client";

import { useEffect } from "react";
import { VEHICLE_CHOICE_EVENT } from "./vehicle-choice";

/** Calls `onChoice` whenever a ride card or the search form announces a vehicle choice. */
export function useVehicleChoiceListener(onChoice: (slug: string) => void): void {
  useEffect(() => {
    const handle = (event: Event) => onChoice((event as CustomEvent<string>).detail);
    window.addEventListener(VEHICLE_CHOICE_EVENT, handle);
    return () => window.removeEventListener(VEHICLE_CHOICE_EVENT, handle);
  }, [onChoice]);
}
