import { describe, expect, it } from "vitest";
import { parseSeatsParam, safeNext, tripWithSeats, withNext } from "./paths";

describe("safeNext", () => {
  it("keeps paths on this site", () => {
    expect(safeNext("/trips/abc?seats=4B,4C")).toBe("/trips/abc?seats=4B,4C");
    expect(safeNext("/account")).toBe("/account");
  });

  it("refuses other sites and odd input", () => {
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil", "account", "", 42, null, "/a b", `/${"x".repeat(400)}`]) {
      expect(safeNext(bad)).toBe("/account");
    }
  });

  it("never loops back to the sign-in pages", () => {
    expect(safeNext("/sign-in?next=/x")).toBe("/account");
    expect(safeNext("/register")).toBe("/account");
    expect(safeNext("/auth/callback?code=1")).toBe("/account");
    expect(safeNext("/sign-inside")).toBe("/sign-inside");
  });

  it("uses the fallback given", () => {
    expect(safeNext("//x", "/")).toBe("/");
  });
});

describe("withNext and seats", () => {
  it("adds a safe next parameter only", () => {
    expect(withNext("/sign-in", "/trips/1?seats=4B")).toBe("/sign-in?next=%2Ftrips%2F1%3Fseats%3D4B");
    expect(withNext("/sign-in", "https://evil.example")).toBe("/sign-in");
    expect(withNext("/sign-in", null, { notice: "reset" })).toBe("/sign-in?notice=reset");
  });

  it("round-trips a seat selection", () => {
    expect(tripWithSeats("t1", ["4B", "4C"])).toBe("/trips/t1?seats=4B,4C");
    expect(tripWithSeats("t1", [])).toBe("/trips/t1");
    expect(parseSeatsParam("4b, 4C,4B,99Z9,<x>")).toEqual(["4B", "4C"]);
    expect(parseSeatsParam(undefined)).toEqual([]);
    expect(parseSeatsParam("1A,1B,1C,1D,2A,2B,2C")).toHaveLength(6);
  });
});
