/**
 * Turns Postgres / PostgREST errors from operator writes into messages an
 * operator can act on. Unknown errors get a generic message (and are logged
 * by the caller), never raw SQL.
 */
export type DbError = { code?: string; message?: string; details?: string | null };
export type Entity = "route" | "vehicle" | "trip" | "promo code" | "driver" | "settings";

export function friendlyDbError(entity: Entity, error: DbError, action: "save" | "delete" = "save"): string {
  const text = `${error.message ?? ""} ${error.details ?? ""}`;

  switch (error.code) {
    case "23505": // unique_violation
      if (text.includes("routes_unique_pair")) return "A route between these two cities already exists.";
      if (text.includes("plate_number")) return "Another vehicle already has this plate number.";
      if (text.includes("trips_vehicle_departure_unique")) return "This vehicle already has a trip at that exact time.";
      if (text.includes("promo_codes_code_key")) return "Another promo code already uses this code.";
      if (text.includes("licence_number")) return "Another driver already has this licence number.";
      return `This ${entity} already exists.`;
    case "23503": // foreign_key_violation
    case "23001": // restrict_violation (ON DELETE RESTRICT)
      if (action === "delete") {
        if (entity === "route") return "This route has trips. Delete or move those trips first.";
        if (entity === "vehicle") return "This vehicle is scheduled on trips. Move or delete those trips first.";
        if (entity === "promo code") return "This code has been used on bookings, so it can't be deleted. Switch it off instead.";
        return "This trip has bookings, so it can't be deleted. Change its time or vehicle instead.";
      }
      return "The route or vehicle you chose no longer exists. Reload and try again.";
    case "23514": // check_violation (includes our trigger checks)
      if (text.includes("new vehicle does not have")) {
        return "Passengers already hold seats that the new vehicle doesn't have. Pick a vehicle of the same type.";
      }
      if (text.includes("routes_distinct_ends")) return "Origin and destination must be different cities.";
      return `Some of these ${entity} details aren't allowed. Check the values and try again.`;
    case "42501": // insufficient_privilege / RLS
      return "Your account isn't allowed to make this change.";
    default:
      return `We couldn't ${action} this ${entity}. Please try again.`;
  }
}
