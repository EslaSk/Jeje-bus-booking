import { describe, expect, it } from "vitest";
import { mapLink, minutesAgo, parseLiveTrip, tripProgress, whatsappShare } from "./trip-live";

const trip = { departureAt: "2026-12-30T07:00:00.000Z", durationMinutes: 120, delayMinutes: 0, departedAt: null, arrivedAt: null };
const at = (iso: string) => new Date(iso);

describe("tripProgress", () => {
  it("is before departure until the planned time", () => {
    expect(tripProgress(trip, at("2026-12-30T06:30:00Z"))).toEqual({ phase: "before", leavesAt: "2026-12-30T07:00:00.000Z" });
  });
  it("moves the departure by a posted delay", () => {
    expect(tripProgress({ ...trip, delayMinutes: 30 }, at("2026-12-30T07:15:00Z"))).toEqual({ phase: "before", leavesAt: "2026-12-30T07:30:00.000Z" });
  });
  it("counts progress on the road from the actual departure", () => {
    expect(tripProgress({ ...trip, departedAt: "2026-12-30T07:10:00.000Z" }, at("2026-12-30T08:10:00Z"))).toEqual({
      phase: "on_road",
      percent: 50,
      arrivesAt: "2026-12-30T09:10:00.000Z",
    });
  });
  it("a bus marked departed early is on the road", () => {
    expect(tripProgress({ ...trip, departedAt: "2026-12-30T06:50:00.000Z" }, at("2026-12-30T06:55:00Z")).phase).toBe("on_road");
  });
  it("a departed bus running late stays at 99% with an arrival of now", () => {
    expect(tripProgress({ ...trip, departedAt: "2026-12-30T07:00:00.000Z" }, at("2026-12-30T09:30:00Z"))).toEqual({
      phase: "on_road",
      percent: 99,
      arrivesAt: "2026-12-30T09:30:00.000Z",
    });
  });
  it("arrives when the terminal says so, or by the clock without any news", () => {
    expect(tripProgress({ ...trip, arrivedAt: "2026-12-30T08:55:00.000Z" }, at("2026-12-30T09:00:00Z"))).toEqual({ phase: "arrived", arrivedAt: "2026-12-30T08:55:00.000Z" });
    expect(tripProgress(trip, at("2026-12-30T10:00:00Z"))).toEqual({ phase: "arrived", arrivedAt: "2026-12-30T09:00:00.000Z" });
  });
});

describe("parseLiveTrip", () => {
  it("reads the database shape", () => {
    const t = parseLiveTrip({
      trip_id: "t1",
      origin: "Lagos",
      origin_terminal: "Jibowu",
      destination: "Ibadan",
      destination_terminal: "Iwo Road",
      departure_at: "2026-12-30T07:00:00Z",
      duration_minutes: 120,
      delay_minutes: null,
      departed_at: null,
      arrived_at: null,
      vehicle_name: "Hiace 01",
      plate_number: "KJA-214HA",
      driver_first_name: "",
      position: { lat: "7.38712", lng: "3.93451", accuracy_m: null, recorded_at: "2026-12-30T07:40:00Z" },
      passenger_first_name: "Funke",
    });
    expect(t).toMatchObject({ delayMinutes: 0, driverFirstName: null, position: { lat: 7.38712, lng: 3.93451, accuracyM: null }, passengerFirstName: "Funke" });
    expect(parseLiveTrip(null)).toBeNull();
  });
});

describe("links", () => {
  it("builds a map link, an age, and a WhatsApp message", () => {
    expect(mapLink(7.387123, 3.9)).toBe("https://www.google.com/maps/search/?api=1&query=7.38712,3.90000");
    expect(minutesAgo("2026-12-30T07:40:00Z", at("2026-12-30T07:52:00Z"))).toBe("12 min ago");
    expect(minutesAgo("2026-12-30T07:40:00Z", at("2026-12-30T07:40:20Z"))).toBe("just now");
    expect(whatsappShare("https://jeje.test/share/abc", "Funke", "Ibadan")).toBe(
      "https://wa.me/?text=Follow%20my%20Jeje%20trip%20to%20Ibadan%20live%20(Funke)%3A%20https%3A%2F%2Fjeje.test%2Fshare%2Fabc",
    );
  });
});
