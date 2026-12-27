"use server";

import { redirect } from "next/navigation";
import { requireOperator, requireOwner } from "@/lib/operator/auth";
import { getScheduleLimits, listVehicleTypes, scheduledTripsFor, toiletTypeIds } from "@/lib/operator/data";
import { checkDriverSchedule, checkVehicleSchedule, type ScheduledTrip } from "@/lib/operator/schedule";
import { friendlyDbError, type DbError, type Entity } from "@/lib/operator/db-errors";
import { loginHref, OPERATOR_HOME, safeOperatorPath } from "@/lib/operator/paths";
import {
  formToObject,
  parseDriverForm,
  parsePromoForm,
  parseRouteForm,
  parseSettingsForm,
  parseTripForm,
  parseVehicleForm,
  type FieldErrors,
} from "@/lib/operator/validation";
import { isValidEmail } from "@/lib/passenger";
import { createClient } from "@/lib/supabase/server";
import { lagosDateString } from "@/lib/time";
import { isUuid } from "@/lib/trips";

/**
 * Operator console actions. Each one checks the operator first
 * (requireOperator), then writes to the table with the operator's own
 * session, so row-level security in the database is the final guard.
 */

export type FormState<K extends string = string> = {
  error?: string;
  fieldErrors?: FieldErrors<K>;
  /** What was typed, so the form keeps it after a failed save. */
  values?: Record<string, string>;
};

const typed = (formData: FormData) =>
  Object.fromEntries([...formData.entries()].filter(([k]) => !k.startsWith("$")).map(([k, v]) => [k, String(v)]));

// --- Sign in and out -----------------------------------------------------------

export async function signIn(_prev: FormState<"email" | "password">, formData: FormData): Promise<FormState<"email" | "password">> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const values = { email };

  const fieldErrors: FieldErrors<"email" | "password"> = {};
  if (!isValidEmail(email)) fieldErrors.email = "Enter your work email.";
  if (!password) fieldErrors.password = "Enter your password.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    // Same message for an unknown email and a wrong password.
    return { error: "Email or password is incorrect.", values };
  }

  const { data: operator } = await supabase.from("operators").select("user_id").eq("user_id", data.user.id).maybeSingle();
  if (!operator) {
    await supabase.auth.signOut();
    return { error: "This account isn't an operator account.", values };
  }

  redirect(safeOperatorPath(formData.get("next")));
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(loginHref(undefined, "signed-out"));
}

// --- Shared write helpers ------------------------------------------------------

function failure(entity: Entity, error: DbError, action: "save" | "delete", values?: Record<string, string>): FormState {
  if (!["23505", "23503", "23001", "23514", "42501"].includes(error.code ?? "")) {
    console.error(`Operator ${action} ${entity} failed`, error.code, error.message);
  }
  return { error: friendlyDbError(entity, error, action), values };
}

const GONE = (entity: Entity): FormState => ({
  error: `This ${entity} no longer exists, or your account can't change it. Reload and try again.`,
});

// --- Routes --------------------------------------------------------------------

export async function saveRoute(routeId: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireOperator();
  const values = typed(formData);
  const parsed = parseRouteForm(formToObject(formData));
  if (!parsed.ok) return { fieldErrors: parsed.errors, values };

  const row = {
    origin: parsed.value.origin,
    origin_terminal: parsed.value.originTerminal,
    destination: parsed.value.destination,
    destination_terminal: parsed.value.destinationTerminal,
    distance_km: parsed.value.distanceKm,
    // Null: the database estimates driving time from the distance.
    duration_minutes: parsed.value.durationMinutes,
  };
  const supabase = await createClient();
  const query = routeId && isUuid(routeId) ? supabase.from("routes").update(row).eq("id", routeId) : supabase.from("routes").insert(row);
  // RLS hides blocked rows instead of raising, so check that a row actually changed.
  const { data, error } = await query.select("id");
  if (error) return failure("route", error, "save", values);
  if (!data?.length) return GONE("route");
  redirect(`${OPERATOR_HOME}/routes?saved=${data[0].id}`);
}

export async function deleteRoute(routeId: string): Promise<FormState> {
  await requireOperator();
  if (!isUuid(routeId)) return GONE("route");
  const supabase = await createClient();
  const { data, error } = await supabase.from("routes").delete().eq("id", routeId).select("id");
  if (error) return failure("route", error, "delete");
  if (!data?.length) return GONE("route");
  redirect(`${OPERATOR_HOME}/routes?deleted=1`);
}

// --- Promo codes -------------------------------------------------------------------

export async function savePromo(promoId: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireOwner();
  const values = typed(formData);
  const parsed = parsePromoForm(formToObject(formData));
  if (!parsed.ok) return { fieldErrors: parsed.errors, values };

  const p = parsed.value;
  const row = {
    code: p.code,
    description: p.description,
    percent: p.percent,
    starts_at: p.startsAt,
    ends_at: p.endsAt,
    max_uses: p.maxUses,
    active: p.active,
  };
  const supabase = await createClient();
  const query = promoId && isUuid(promoId) ? supabase.from("promo_codes").update(row).eq("id", promoId) : supabase.from("promo_codes").insert(row);
  const { data, error } = await query.select("id");
  if (error) return failure("promo code", error, "save", values);
  if (!data?.length) return GONE("promo code");
  redirect(`${OPERATOR_HOME}/promos?saved=${data[0].id}`);
}

export async function deletePromo(promoId: string): Promise<FormState> {
  await requireOwner();
  if (!isUuid(promoId)) return GONE("promo code");
  const supabase = await createClient();
  const { data, error } = await supabase.from("promo_codes").delete().eq("id", promoId).select("id");
  if (error) return failure("promo code", error, "delete");
  // RLS only lets unused codes go.
  if (!data?.length) return { error: "This code has been used on bookings, so it can't be deleted. Switch it off instead." };
  redirect(`${OPERATOR_HOME}/promos?deleted=1`);
}

// --- Vehicles ------------------------------------------------------------------

export async function saveVehicle(vehicleId: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireOperator();
  const values = typed(formData);
  const parsed = parseVehicleForm(formToObject(formData), toiletTypeIds(await listVehicleTypes()));
  if (!parsed.ok) return { fieldErrors: parsed.errors, values };

  const row = {
    vehicle_type_id: parsed.value.vehicleTypeId,
    name: parsed.value.name,
    plate_number: parsed.value.plateNumber,
    has_toilet: parsed.value.hasToilet,
  };
  const supabase = await createClient();
  const query =
    vehicleId && isUuid(vehicleId) ? supabase.from("vehicles").update(row).eq("id", vehicleId) : supabase.from("vehicles").insert(row);
  const { data, error } = await query.select("id");
  if (error) {
    // Changing the type of a vehicle that already has trips with tickets would orphan seats.
    return failure("vehicle", error, "save", values);
  }
  if (!data?.length) return GONE("vehicle");
  redirect(`${OPERATOR_HOME}/vehicles?saved=${data[0].id}`);
}

export async function deleteVehicle(vehicleId: string): Promise<FormState> {
  await requireOperator();
  if (!isUuid(vehicleId)) return GONE("vehicle");
  const supabase = await createClient();
  const { data, error } = await supabase.from("vehicles").delete().eq("id", vehicleId).select("id");
  if (error) return failure("vehicle", error, "delete");
  if (!data?.length) return GONE("vehicle");
  redirect(`${OPERATOR_HOME}/vehicles?deleted=1`);
}

// --- Trips ---------------------------------------------------------------------

export async function saveTrip(tripId: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireOperator();
  const values = typed(formData);
  const editing = tripId && isUuid(tripId) ? tripId : null;
  const supabase = await createClient();

  // An existing trip may keep a departure that is now in the past (to fix its
  // price or vehicle); a new or moved departure must be in the future.
  let currentDeparture: string | null = null;
  if (editing) {
    const { data } = await supabase.from("trips").select("departure_at").eq("id", editing).maybeSingle();
    if (!data) return GONE("trip");
    currentDeparture = new Date(data.departure_at as string).toISOString();
  }
  const first = parseTripForm(formToObject(formData), { allowPast: true });
  const unchangedTime = first.ok && currentDeparture === first.value.departureAt;
  const parsed = unchangedTime ? first : parseTripForm(formToObject(formData));
  if (!parsed.ok) return { fieldErrors: parsed.errors, values };

  const scheduleProblem = await checkTripSchedule(editing, parsed.value);
  if (scheduleProblem) return { ...scheduleProblem, values };

  const row = {
    route_id: parsed.value.routeId,
    vehicle_id: parsed.value.vehicleId,
    driver_id: parsed.value.driverId,
    departure_at: parsed.value.departureAt,
    price_per_seat_ngn: parsed.value.pricePerSeatNgn,
  };
  const query = editing ? supabase.from("trips").update(row).eq("id", editing) : supabase.from("trips").insert(row);
  const { data, error } = await query.select("id");
  if (error) return failure("trip", error, "save", values);
  if (!data?.length) return GONE("trip");
  redirect(`${OPERATOR_HOME}/trips/${data[0].id}?saved=1`);
}

export async function deleteTrip(tripId: string): Promise<FormState> {
  await requireOperator();
  if (!isUuid(tripId)) return GONE("trip");
  const supabase = await createClient();
  const { data: trip } = await supabase.from("trips").select("departure_at").eq("id", tripId).maybeSingle();
  const { data, error } = await supabase.from("trips").delete().eq("id", tripId).select("id");
  if (error) return failure("trip", error, "delete");
  if (!data?.length) return GONE("trip");
  const day = trip ? lagosDateString(new Date(trip.departure_at as string)) : "";
  redirect(`${OPERATOR_HOME}/trips?deleted=1${day ? `&date=${day}` : ""}`);
}

/**
 * Runs the driver and vehicle rules (operator_settings limits) against the
 * trips around the new departure. Only problems this trip adds count, so an
 * older clash elsewhere doesn't block an unrelated save.
 */
async function checkTripSchedule(
  tripId: string | null,
  trip: { routeId: string; vehicleId: string; driverId: string | null; departureAt: string },
): Promise<FormState<"vehicleId" | "driverId"> | null> {
  const supabase = await createClient();
  const { data: route } = await supabase
    .from("routes")
    .select("origin, destination, duration_minutes")
    .eq("id", trip.routeId)
    .maybeSingle<{ origin: string; destination: string; duration_minutes: number }>();
  if (!route) return null; // the insert will fail with a clear foreign-key message
  const limits = await getScheduleLimits();
  const self: ScheduledTrip = {
    tripId: tripId ?? "new",
    departureAt: trip.departureAt,
    drivingMinutes: route.duration_minutes,
    label: "this trip",
  };
  const others = async (column: "driver_id" | "vehicle_id", id: string) =>
    (await scheduledTripsFor(column, id, trip.departureAt)).filter((t) => t.tripId !== tripId);
  // Problems this trip adds: with it, minus what the schedule already had without it.
  const added = (check: (t: ScheduledTrip[], l: typeof limits) => string[], rest: ScheduledTrip[]) => {
    const before = new Set(check(rest, limits));
    return check([self, ...rest], limits)
      .filter((p) => !before.has(p))
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1));
  };

  const fieldErrors: FieldErrors<"vehicleId" | "driverId"> = {};
  const vehicle = added(checkVehicleSchedule, await others("vehicle_id", trip.vehicleId));
  if (vehicle.length) fieldErrors.vehicleId = vehicle[0];
  if (trip.driverId) {
    const driver = added(checkDriverSchedule, await others("driver_id", trip.driverId));
    if (driver.length) fieldErrors.driverId = driver[0];
  }
  if (!Object.keys(fieldErrors).length) return null;
  return { error: "This trip breaks the schedule rules. Pick another vehicle or driver, or change the time.", fieldErrors };
}

// --- Drivers -------------------------------------------------------------------

export async function saveDriver(driverId: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireOperator();
  const values = typed(formData);
  const parsed = parseDriverForm(formToObject(formData));
  if (!parsed.ok) return { fieldErrors: parsed.errors, values };

  const row = {
    full_name: parsed.value.fullName,
    phone: parsed.value.phone,
    licence_number: parsed.value.licenceNumber,
    years_driving: parsed.value.yearsDriving,
    active: parsed.value.active,
  };
  const supabase = await createClient();
  const query = driverId && isUuid(driverId) ? supabase.from("drivers").update(row).eq("id", driverId) : supabase.from("drivers").insert(row);
  const { data, error } = await query.select("id");
  if (error) return failure("driver", error, "save", values);
  if (!data?.length) return GONE("driver");
  redirect(`${OPERATOR_HOME}/drivers?saved=${data[0].id}`);
}

export async function deleteDriver(driverId: string): Promise<FormState> {
  await requireOperator();
  if (!isUuid(driverId)) return GONE("driver");
  const supabase = await createClient();
  // Trips keep running; they just lose their driver (on delete set null).
  const { data, error } = await supabase.from("drivers").delete().eq("id", driverId).select("id");
  if (error) return failure("driver", error, "delete");
  if (!data?.length) return GONE("driver");
  redirect(`${OPERATOR_HOME}/drivers?deleted=1`);
}

// --- Schedule settings (owner only) --------------------------------------------------

export async function saveSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireOwner();
  const values = typed(formData);
  const parsed = parseSettingsForm(formToObject(formData));
  if (!parsed.ok) return { fieldErrors: parsed.errors, values };
  const v = parsed.value;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("operator_settings")
    .update({
      max_continuous_driving_minutes: v.maxContinuousDrivingMinutes,
      break_every_minutes: v.breakEveryMinutes,
      break_minutes: v.breakMinutes,
      min_rest_minutes: v.minRestMinutes,
      max_daily_driving_minutes: v.maxDailyDrivingMinutes,
      vehicle_turnaround_minutes: v.vehicleTurnaroundMinutes,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1)
    .select("id");
  if (error) return failure("settings", error, "save", values);
  if (!data?.length) return { error: "Only the owner can change these settings.", values };
  redirect(`${OPERATOR_HOME}/settings?saved=1`);
}
