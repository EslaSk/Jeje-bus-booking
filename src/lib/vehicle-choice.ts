/**
 * Keeps the home page's ride cards and the search form's vehicle field in step.
 * Either side announces a choice (a vehicle type slug, or "" for any vehicle) and
 * the other listens (see use-vehicle-choice.ts). A browser event keeps the two
 * components independent. This file has no React imports, so server code can read
 * the field id.
 */
export const VEHICLE_CHOICE_EVENT = "jeje:vehicle-choice";

/** Id of the search form's vehicle field on the home page, so a card can bring it into view. */
export const HOME_VEHICLE_FIELD_ID = "home-search-vehicle";

export function announceVehicleChoice(slug: string): void {
  window.dispatchEvent(new CustomEvent<string>(VEHICLE_CHOICE_EVENT, { detail: slug }));
}
