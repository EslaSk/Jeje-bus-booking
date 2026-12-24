/**
 * Input checks for the operator console forms. The database enforces the same
 * rules (and more); these give clear messages before a round trip.
 */
import { MAX_COMBINED_DISCOUNT_PERCENT } from "../pricing";
import { normalizePromoCode } from "../promo";
import { addDays, isDateString, lagosLocalToUtc } from "../time";

export type FieldErrors<K extends string> = Partial<Record<K, string>>;
export type Parsed<T, K extends string> = { ok: true; value: T } | { ok: false; errors: FieldErrors<K> };

type Input = Record<string, FormDataEntryValue | null | undefined>;

const text = (input: Input, key: string) => String(input[key] ?? "").trim().replace(/\s+/g, " ");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Whole numbers only: "5,000" and "5000" are fine; "5000.50" and "5e3" are not. */
export function parseWholeNumber(raw: string): number | null {
  const cleaned = raw.replace(/[,\s₦]/g, "");
  if (!/^\d+$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isSafeInteger(n) ? n : null;
}

export function formToObject(formData: FormData): Input {
  return Object.fromEntries(formData.entries());
}

// --- Routes --------------------------------------------------------------------

export type RouteField = "origin" | "originTerminal" | "destination" | "destinationTerminal" | "distanceKm";
export type RouteInput = {
  origin: string;
  originTerminal: string;
  destination: string;
  destinationTerminal: string;
  distanceKm: number;
};

export function parseRouteForm(input: Input): Parsed<RouteInput, RouteField> {
  const errors: FieldErrors<RouteField> = {};
  const origin = text(input, "origin");
  const originTerminal = text(input, "originTerminal");
  const destination = text(input, "destination");
  const destinationTerminal = text(input, "destinationTerminal");
  const distance = parseWholeNumber(text(input, "distanceKm"));

  if (origin.length < 2 || origin.length > 60) errors.origin = "Enter the departure city.";
  if (originTerminal.length < 2 || originTerminal.length > 80) errors.originTerminal = "Enter the departure terminal.";
  if (destination.length < 2 || destination.length > 60) errors.destination = "Enter the destination city.";
  else if (destination.toLowerCase() === origin.toLowerCase()) errors.destination = "Destination must be a different city.";
  if (destinationTerminal.length < 2 || destinationTerminal.length > 80) errors.destinationTerminal = "Enter the arrival terminal.";
  if (distance === null || distance < 1 || distance > 3000) errors.distanceKm = "Distance must be a whole number of km, 1 to 3,000.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { origin, originTerminal, destination, destinationTerminal, distanceKm: distance! } };
}

// --- Vehicles ------------------------------------------------------------------

export type VehicleField = "vehicleTypeId" | "name" | "plateNumber" | "hasToilet";
export type VehicleInput = { vehicleTypeId: string; name: string; plateNumber: string; hasToilet: boolean };

/** "kja 214 ha" -> "KJA-214HA" style: upper case, spaces become hyphens. */
export function normalizePlate(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "-").replace(/-+/g, "-");
}

/**
 * `toiletTypeIds`: vehicle types that can have an on-board toilet (coaches).
 * A minibus or a Sienna with a toilet is a data-entry mistake.
 */
export function parseVehicleForm(input: Input, toiletTypeIds: readonly string[]): Parsed<VehicleInput, VehicleField> {
  const errors: FieldErrors<VehicleField> = {};
  const vehicleTypeId = text(input, "vehicleTypeId");
  const name = text(input, "name");
  const plateNumber = normalizePlate(String(input.plateNumber ?? ""));
  const hasToilet = input.hasToilet === "on" || input.hasToilet === "true";

  if (!UUID.test(vehicleTypeId)) errors.vehicleTypeId = "Choose a vehicle type.";
  if (name.length < 2 || name.length > 60) errors.name = "Enter a name, for example Coach 12.";
  if (!/^[A-Z0-9-]{4,12}$/.test(plateNumber)) errors.plateNumber = "Plate must be 4 to 12 letters, digits, or hyphens, for example KJA-214HA.";
  if (hasToilet && UUID.test(vehicleTypeId) && !toiletTypeIds.includes(vehicleTypeId)) {
    errors.hasToilet = "Only long-distance coaches can have a toilet.";
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { vehicleTypeId, name, plateNumber, hasToilet } };
}

// --- Trips ---------------------------------------------------------------------

export type TripField = "routeId" | "vehicleId" | "date" | "time" | "pricePerSeatNgn";
export type TripInput = { routeId: string; vehicleId: string; departureAt: string; pricePerSeatNgn: number };

export const MAX_PRICE_NGN = 10_000_000;

/**
 * Date and time are Lagos wall-clock values from the form. New trips must
 * depart in the future; `allowPast` is for editing a trip that already left.
 */
export function parseTripForm(
  input: Input,
  { now = new Date(), allowPast = false }: { now?: Date; allowPast?: boolean } = {},
): Parsed<TripInput, TripField> {
  const errors: FieldErrors<TripField> = {};
  const routeId = text(input, "routeId");
  const vehicleId = text(input, "vehicleId");
  const date = text(input, "date");
  const time = text(input, "time");
  const price = parseWholeNumber(text(input, "pricePerSeatNgn"));
  const departureAt = lagosLocalToUtc(date, time);

  if (!UUID.test(routeId)) errors.routeId = "Choose a route.";
  if (!UUID.test(vehicleId)) errors.vehicleId = "Choose a vehicle.";
  if (!departureAt) {
    if (!lagosLocalToUtc(date, "12:00")) errors.date = "Enter the departure date.";
    else errors.time = "Enter the departure time as HH:MM.";
  } else if (!allowPast && new Date(departureAt).getTime() <= now.getTime()) {
    errors.date = "Departure must be in the future.";
  }
  if (price === null || price < 1 || price > MAX_PRICE_NGN) {
    errors.pricePerSeatNgn = "Price must be whole naira, from ₦1 to ₦10,000,000.";
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { routeId, vehicleId, departureAt: departureAt!, pricePerSeatNgn: price! } };
}

// --- Promo codes -----------------------------------------------------------------

export type PromoField = "code" | "description" | "percent" | "startDate" | "endDate" | "maxUses";
export type PromoInput = {
  code: string;
  description: string;
  percent: number;
  /** UTC instants: the start of the first day and the end of the last day, in Lagos. */
  startsAt: string;
  endsAt: string;
  maxUses: number | null;
  active: boolean;
};

/** Dates are whole Lagos days: a code runs from 00:00 on the start date to 24:00 on the end date. */
export function parsePromoForm(input: Input): Parsed<PromoInput, PromoField> {
  const errors: FieldErrors<PromoField> = {};
  const code = normalizePromoCode(text(input, "code"));
  const description = text(input, "description");
  const percent = parseWholeNumber(text(input, "percent"));
  const startDate = text(input, "startDate");
  const endDate = text(input, "endDate");
  const rawMax = text(input, "maxUses");
  const maxUses = rawMax === "" ? null : parseWholeNumber(rawMax);

  if (!code) errors.code = "Use 4 to 20 letters and numbers, for example SALLAH27.";
  if (description.length < 3 || description.length > 120) errors.description = "Describe the offer in 3 to 120 characters.";
  if (percent === null || percent < 1 || percent > MAX_COMBINED_DISCOUNT_PERCENT) {
    errors.percent = `Use a whole percent from 1 to ${MAX_COMBINED_DISCOUNT_PERCENT}. Loyalty + promo never go above ${MAX_COMBINED_DISCOUNT_PERCENT}%.`;
  }
  const startsAt = isDateString(startDate) ? lagosLocalToUtc(startDate, "00:00") : null;
  const endsAt = isDateString(endDate) ? lagosLocalToUtc(addDays(endDate, 1), "00:00") : null;
  if (!startsAt) errors.startDate = "Pick the first day.";
  if (!endsAt) errors.endDate = "Pick the last day.";
  else if (startsAt && endDate < startDate) errors.endDate = "The last day can't be before the first day.";
  if (rawMax !== "" && (maxUses === null || maxUses < 1 || maxUses > 1_000_000)) {
    errors.maxUses = "Leave empty for no limit, or use a whole number from 1.";
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      code: code!,
      description,
      percent: percent!,
      startsAt: startsAt!,
      endsAt: endsAt!,
      maxUses,
      active: input.active === "on",
    },
  };
}
