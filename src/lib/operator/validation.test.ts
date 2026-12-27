import { describe, expect, it } from "vitest";
import { friendlyDbError } from "./db-errors";
import { normalizePlate, parsePromoForm, parseRouteForm, parseDriverForm, parseSettingsForm, parseTripForm, parseVehicleForm, parseWholeNumber } from "./validation";

const ROUTE_ID = "1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed";
const VEHICLE_ID = "2c9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed";
const COACH_TYPE = "3d9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed";
const MINIBUS_TYPE = "4e9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed";

describe("parseWholeNumber", () => {
  it("accepts whole numbers with commas or a naira sign", () => {
    expect(parseWholeNumber("5000")).toBe(5000);
    expect(parseWholeNumber("₦18,500")).toBe(18500);
  });
  it("rejects decimals, signs, and exponents", () => {
    for (const bad of ["5000.50", "-5", "5e3", "", "abc"]) expect(parseWholeNumber(bad)).toBeNull();
  });
});

describe("parseRouteForm", () => {
  const good = { origin: " Abuja ", originTerminal: "Utako  Terminal", destination: "Jos", destinationTerminal: "Jos Terminal", distanceKm: "285" };

  it("cleans up a valid route", () => {
    expect(parseRouteForm(good)).toEqual({
      ok: true,
      value: { origin: "Abuja", originTerminal: "Utako Terminal", destination: "Jos", destinationTerminal: "Jos Terminal", distanceKm: 285, durationMinutes: null },
    });
  });

  it("rejects a route to the same city, whatever the case", () => {
    const r = parseRouteForm({ ...good, destination: "abuja" });
    expect(r.ok === false && r.errors.destination).toBe("Destination must be a different city.");
  });

  it("rejects missing fields and bad distances", () => {
    const r = parseRouteForm({ origin: "", originTerminal: "", destination: "", destinationTerminal: "", distanceKm: "12.5" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["destination", "destinationTerminal", "distanceKm", "origin", "originTerminal"]);
  });
});

describe("parseVehicleForm", () => {
  it("normalises plates", () => {
    expect(normalizePlate(" kja 214ha ")).toBe("KJA-214HA");
    expect(normalizePlate("abj--603he")).toBe("ABJ-603HE");
  });

  it("accepts a coach with a toilet", () => {
    expect(parseVehicleForm({ vehicleTypeId: COACH_TYPE, name: "Coach 12", plateNumber: "abj 777 cc", hasToilet: "on" }, [COACH_TYPE])).toEqual({
      ok: true,
      value: { vehicleTypeId: COACH_TYPE, name: "Coach 12", plateNumber: "ABJ-777-CC", hasToilet: true },
    });
  });

  it("refuses a toilet on a minibus", () => {
    const r = parseVehicleForm({ vehicleTypeId: MINIBUS_TYPE, name: "Hiace 9", plateNumber: "KJA-999HA", hasToilet: "on" }, [COACH_TYPE]);
    expect(r.ok === false && r.errors.hasToilet).toBe("Only long-distance coaches can have a toilet.");
  });

  it("treats an unticked checkbox as no toilet", () => {
    const r = parseVehicleForm({ vehicleTypeId: MINIBUS_TYPE, name: "Hiace 9", plateNumber: "KJA-999HA" }, [COACH_TYPE]);
    expect(r.ok && r.value.hasToilet).toBe(false);
  });

  it("rejects bad plates and missing type", () => {
    const r = parseVehicleForm({ vehicleTypeId: "", name: "X", plateNumber: "A!" }, []);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["name", "plateNumber", "vehicleTypeId"]);
  });
});

describe("parseTripForm", () => {
  const now = new Date("2026-12-21T12:00:00Z");
  const good = { routeId: ROUTE_ID, vehicleId: VEHICLE_ID, date: "2026-12-22", time: "06:30", pricePerSeatNgn: "18,500" };

  it("converts Lagos time to UTC and keeps price in whole naira", () => {
    expect(parseTripForm(good, { now })).toEqual({
      ok: true,
      value: { routeId: ROUTE_ID, vehicleId: VEHICLE_ID, driverId: null, departureAt: "2026-12-22T05:30:00.000Z", pricePerSeatNgn: 18500 },
    });
  });

  it("refuses departures in the past unless editing", () => {
    const past = { ...good, date: "2026-12-21", time: "12:59" }; // 11:59 UTC
    const r = parseTripForm(past, { now });
    expect(r.ok === false && r.errors.date).toBe("Departure must be in the future.");
    expect(parseTripForm(past, { now, allowPast: true }).ok).toBe(true);
  });

  it("explains bad dates, times, and prices", () => {
    const r = parseTripForm({ routeId: "x", vehicleId: "", date: "2026-02-30", time: "6pm", pricePerSeatNgn: "1500.50" }, { now });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.date).toBe("Enter the departure date.");
      expect(r.errors.pricePerSeatNgn).toMatch(/whole naira/);
      expect(r.errors.routeId).toBeDefined();
      expect(r.errors.vehicleId).toBeDefined();
    }
    const t = parseTripForm({ ...good, time: "25:00" }, { now });
    expect(t.ok === false && t.errors.time).toBe("Enter the departure time as HH:MM.");
  });

  it("caps the price", () => {
    expect(parseTripForm({ ...good, pricePerSeatNgn: "10000001" }, { now }).ok).toBe(false);
    expect(parseTripForm({ ...good, pricePerSeatNgn: "0" }, { now }).ok).toBe(false);
  });
});

describe("friendlyDbError", () => {
  it("explains duplicates", () => {
    expect(friendlyDbError("route", { code: "23505", message: 'violates unique constraint "routes_unique_pair"' })).toMatch(/already exists/);
    expect(friendlyDbError("vehicle", { code: "23505", message: "vehicles_plate_number_key", details: "Key (plate_number)=(X)" })).toBe(
      "Another vehicle already has this plate number.",
    );
    expect(friendlyDbError("trip", { code: "23505", message: "trips_vehicle_departure_unique" })).toMatch(/already has a trip/);
  });

  it("explains blocked deletes for both restrict and foreign-key codes", () => {
    expect(friendlyDbError("route", { code: "23001" }, "delete")).toMatch(/has trips/);
    expect(friendlyDbError("trip", { code: "23503" }, "delete")).toMatch(/has bookings/);
    expect(friendlyDbError("vehicle", { code: "23001" }, "delete")).toMatch(/scheduled on trips/);
  });

  it("explains a vehicle swap that would orphan seats, and permission errors", () => {
    expect(friendlyDbError("trip", { code: "23514", message: "This trip has tickets for seats that the new vehicle does not have" })).toMatch(
      /same type/,
    );
    expect(friendlyDbError("trip", { code: "42501", message: "new row violates row-level security policy" })).toMatch(/isn't allowed/);
  });

  it("never echoes raw database text for unknown errors", () => {
    expect(friendlyDbError("trip", { code: "XX000", message: "internal: relation foo" })).toBe("We couldn't save this trip. Please try again.");
  });
});

describe("parsePromoForm", () => {
  const good = { code: " sallah-27 ", description: "Sallah: 15% off", percent: "15", startDate: "2027-03-18", endDate: "2027-03-22", maxUses: "", active: "on" };

  it("runs whole Lagos days and normalises the code", () => {
    const r = parsePromoForm(good);
    expect(r).toEqual({
      ok: true,
      value: {
        code: "SALLAH27",
        description: "Sallah: 15% off",
        percent: 15,
        startsAt: "2027-03-17T23:00:00.000Z",
        endsAt: "2027-03-22T23:00:00.000Z",
        maxUses: null,
        active: true,
      },
    });
  });

  it("allows a one-day code and a use limit", () => {
    const r = parsePromoForm({ ...good, endDate: good.startDate, maxUses: "200", active: undefined });
    expect(r.ok && r.value).toMatchObject({ maxUses: 200, active: false });
  });

  it("refuses more than 20%, bad codes, backwards dates, and bad limits", () => {
    const r = parsePromoForm({ ...good, code: "X!", percent: "25", endDate: "2027-03-01", maxUses: "0" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["code", "endDate", "maxUses", "percent"]);
  });
});

describe("parseSettingsForm", () => {
  const good = { maxContinuousDrivingMinutes: "300", breakEveryMinutes: "180", breakMinutes: "30", minRestMinutes: "480", maxDailyDrivingMinutes: "750", vehicleTurnaroundMinutes: "60" };
  it("accepts the FRSC-based defaults", () => {
    expect(parseSettingsForm(good)).toEqual({ ok: true, value: { maxContinuousDrivingMinutes: 300, breakEveryMinutes: 180, breakMinutes: 30, minRestMinutes: 480, maxDailyDrivingMinutes: 750, vehicleTurnaroundMinutes: 60 } });
  });
  it("refuses values outside the allowed range and breaks after the limit", () => {
    const r = parseSettingsForm({ ...good, minRestMinutes: "60", breakEveryMinutes: "360", breakMinutes: "x" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["breakEveryMinutes", "breakMinutes", "minRestMinutes"]);
  });
});

describe("parseDriverForm", () => {
  it("normalises phone and licence", () => {
    expect(parseDriverForm({ fullName: " Musa  Bello ", phone: "0803 123 4567", licenceNumber: "abc 123456", yearsDriving: "12", active: "on" })).toEqual({
      ok: true,
      value: { fullName: "Musa Bello", phone: "+2348031234567", licenceNumber: "ABC123456", yearsDriving: 12, active: true },
    });
  });
  it("reports each bad field", () => {
    const r = parseDriverForm({ fullName: "M", phone: "12345", licenceNumber: "ab", yearsDriving: "70" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["fullName", "licenceNumber", "phone", "yearsDriving"]);
  });
});

describe("route duration and trip driver", () => {
  const route = { origin: "Lagos", originTerminal: "Jibowu", destination: "Ibadan", destinationTerminal: "Iwo Road", distanceKm: "130" };
  it("leaves a blank duration for the database to estimate", () => {
    const r = parseRouteForm(route);
    expect(r.ok && r.value.durationMinutes).toBe(null);
    const r2 = parseRouteForm({ ...route, durationMinutes: "150" });
    expect(r2.ok && r2.value.durationMinutes).toBe(150);
    expect(parseRouteForm({ ...route, durationMinutes: "5" }).ok).toBe(false);
  });
});
