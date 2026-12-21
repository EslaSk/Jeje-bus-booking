import { describe, expect, it } from "vitest";
import { formatNigerianPhone, isValidEmail, normalizeNigerianPhone, validatePassenger } from "./passenger";

describe("normalizeNigerianPhone", () => {
  it.each([
    ["08031234567", "+2348031234567"],
    ["0803 123 4567", "+2348031234567"],
    ["803 123 4567", "+2348031234567"],
    ["+234 803 123 4567", "+2348031234567"],
    ["+234-803-123-4567", "+2348031234567"],
    ["2348031234567", "+2348031234567"],
    ["(0809) 123-4567", "+2348091234567"],
    ["07011112222", "+2347011112222"],
    ["09151234567", "+2349151234567"],
  ])("%s -> %s", (input, expected) => {
    expect(normalizeNigerianPhone(input)).toBe(expected);
  });

  it.each(["", "0803123456", "080312345678", "+44 7700 900123", "06031234567", "08231234567", "phone"])(
    "rejects %j",
    (input) => {
      expect(normalizeNigerianPhone(input)).toBeNull();
    },
  );

  it("always produces the format the database checks", () => {
    expect(normalizeNigerianPhone("0803 123 4567")).toMatch(/^\+234[789][01][0-9]{8}$/);
  });
});

describe("formatNigerianPhone", () => {
  it("groups digits for display", () => {
    expect(formatNigerianPhone("+2348031234567")).toBe("+234 803 123 4567");
    expect(formatNigerianPhone("oops")).toBe("oops");
  });
});

describe("isValidEmail", () => {
  it("accepts ordinary addresses and rejects broken ones", () => {
    expect(isValidEmail("ada@example.com")).toBe(true);
    expect(isValidEmail("ada.obi+trip@mail.example.ng")).toBe(true);
    expect(isValidEmail("ada@example")).toBe(false);
    expect(isValidEmail("ada example.com")).toBe(false);
    expect(isValidEmail("ada@exa mple.com")).toBe(false);
    expect(isValidEmail("@example.com")).toBe(false);
  });
});

describe("validatePassenger", () => {
  it("returns cleaned values", () => {
    expect(validatePassenger({ name: "  Ada   Obi ", phone: "0803 123 4567", email: " Ada@Example.com" })).toEqual({
      ok: true,
      value: { name: "Ada Obi", phone: "+2348031234567", email: "ada@example.com" },
    });
  });

  it("reports every problem field", () => {
    const result = validatePassenger({ name: "A", phone: "123", email: "nope" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.errors).sort()).toEqual(["email", "name", "phone"]);
      expect(result.errors.phone).toMatch(/Nigerian mobile number/);
    }
  });

  it("asks for missing fields", () => {
    const result = validatePassenger({ name: "", phone: " ", email: "" });
    expect(result).toEqual({
      ok: false,
      errors: {
        name: "Enter the passenger's full name.",
        phone: "Enter a phone number.",
        email: "Enter an email address.",
      },
    });
  });
});
