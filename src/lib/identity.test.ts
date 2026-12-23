import { describe, expect, it } from "vitest";
import { maskId, normalizeNin, normalizePassport, validateProfile } from "./identity";

const base = { fullName: "  Ada   Obi ", phone: "0803 123 4567" };

describe("validateProfile", () => {
  it("accepts a Nigerian with an 11-digit NIN, tidying spaces", () => {
    const r = validateProfile({ ...base, nationality: "nigerian", nin: "1234 5678 901" });
    expect(r).toEqual({
      ok: true,
      value: {
        fullName: "Ada Obi",
        phone: "+2348031234567",
        nationality: "nigerian",
        idType: "nin",
        idNumber: "12345678901",
        passportCountry: null,
      },
    });
  });

  it("rejects a NIN that is not 11 digits", () => {
    expect(validateProfile({ ...base, nationality: "nigerian", nin: "1234567890" })).toEqual({
      ok: false,
      errors: { nin: "Your NIN is 11 digits." },
    });
    expect(validateProfile({ ...base, nationality: "nigerian", nin: "1234567890A" })).toMatchObject({ ok: false });
    expect(validateProfile({ ...base, nationality: "nigerian" })).toEqual({ ok: false, errors: { nin: "Enter your NIN." } });
  });

  it("accepts a foreign passenger with a passport and issuing country", () => {
    const r = validateProfile({ ...base, nationality: "foreign", passportNumber: "x12 34567", passportCountry: " Ghana " });
    expect(r).toMatchObject({ ok: true, value: { idType: "passport", idNumber: "X1234567", passportCountry: "Ghana" } });
  });

  it("needs the passport number and country for foreign passengers", () => {
    expect(validateProfile({ ...base, nationality: "foreign" })).toEqual({
      ok: false,
      errors: {
        passportNumber: "Enter your passport number.",
        passportCountry: "Enter the country that issued your passport.",
      },
    });
    expect(validateProfile({ ...base, nationality: "foreign", passportNumber: "12", passportCountry: "Ghana" })).toMatchObject({
      ok: false,
      errors: { passportNumber: expect.stringContaining("6 to 12") },
    });
  });

  it("requires a nationality choice, a name, and a Nigerian mobile number", () => {
    expect(validateProfile({ fullName: "A", phone: "12345", nationality: "" })).toEqual({
      ok: false,
      errors: {
        fullName: "Enter your full name.",
        phone: "Enter a Nigerian mobile number, for example 0803 123 4567.",
        nationality: "Tell us whether you are Nigerian.",
      },
    });
  });

  it("checks only name and phone when editing later (the ID is fixed)", () => {
    expect(validateProfile({ ...base, nationality: "" }, { identity: false })).toMatchObject({ ok: true, value: { fullName: "Ada Obi" } });
  });
});

describe("identity helpers", () => {
  it("masks all but the last four characters", () => {
    expect(maskId("12345678901")).toBe("*******8901");
    expect(maskId("X1234567")).toBe("****4567");
    expect(maskId("123")).toBe("***");
  });

  it("normalises NIN and passport input", () => {
    expect(normalizeNin("123-456 789 01")).toBe("12345678901");
    expect(normalizePassport(" a12 345-678 ")).toBe("A12345678");
  });
});
