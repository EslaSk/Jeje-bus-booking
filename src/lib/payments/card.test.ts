import { describe, expect, it } from "vitest";
import {
  formatCardNumber,
  formatCvv,
  formatExpiry,
  maskCardNumber,
  validateCard,
  validateCardNumber,
  validateCvv,
  validateExpiry,
} from "./card";

// 15 June 2027, midday in Lagos
const NOW = new Date("2027-06-15T11:00:00Z");

describe("formatCardNumber", () => {
  it("groups digits in fours as you type", () => {
    expect(formatCardNumber("4")).toBe("4");
    expect(formatCardNumber("4111")).toBe("4111");
    expect(formatCardNumber("41111")).toBe("4111 1");
    expect(formatCardNumber("4111111111111111")).toBe("4111 1111 1111 1111");
  });

  it("drops non-digits and stops at 16 digits", () => {
    expect(formatCardNumber("4111-1111 abc 1111")).toBe("4111 1111 1111");
    expect(formatCardNumber("41111111111111119999")).toBe("4111 1111 1111 1111");
  });
});

describe("formatExpiry", () => {
  it("builds MM/YY", () => {
    expect(formatExpiry("1")).toBe("1");
    expect(formatExpiry("12")).toBe("12/");
    expect(formatExpiry("123")).toBe("12/3");
    expect(formatExpiry("1229")).toBe("12/29");
    expect(formatExpiry("12/2999")).toBe("12/29");
  });

  it("pads single-digit months that can't take a second digit", () => {
    expect(formatExpiry("8")).toBe("08/");
  });

  it("doesn't re-add the slash while deleting", () => {
    expect(formatExpiry("12", true)).toBe("12");
  });
});

describe("formatCvv", () => {
  it("keeps three digits", () => {
    expect(formatCvv("12a34")).toBe("123");
  });
});

describe("validateCardNumber", () => {
  it("needs exactly 16 digits", () => {
    expect(validateCardNumber("")).toBe("Enter the card number.");
    expect(validateCardNumber("4111 1111 1111")).toBe("Card number must be 16 digits.");
    expect(validateCardNumber("4111 1111 1111 1111")).toBeUndefined();
  });

  it("accepts any 16-digit number so the gateway can decline unknown cards", () => {
    expect(validateCardNumber("1234 5678 9012 3456")).toBeUndefined();
  });
});

describe("validateExpiry", () => {
  it("accepts this month and later", () => {
    expect(validateExpiry("06/27", NOW)).toBeUndefined();
    expect(validateExpiry("01/30", NOW)).toBeUndefined();
  });

  it("rejects past dates, bad months, bad format, and far-future years", () => {
    expect(validateExpiry("05/27", NOW)).toBe("This card has expired.");
    expect(validateExpiry("13/27", NOW)).toBe("Month must be between 01 and 12.");
    expect(validateExpiry("00/28", NOW)).toBe("Month must be between 01 and 12.");
    expect(validateExpiry("6/27", NOW)).toBe("Use MM/YY, for example 08/29.");
    expect(validateExpiry("", NOW)).toBe("Enter the expiry date.");
    expect(validateExpiry("12/99", NOW)).toBe("Check the expiry year.");
  });

  it("uses the Lagos calendar month", () => {
    // 23:30 UTC on 31 May is already 1 June in Lagos (UTC+1)
    expect(validateExpiry("05/27", new Date("2027-05-31T23:30:00Z"))).toBe("This card has expired.");
  });
});

describe("validateCvv", () => {
  it("needs three digits", () => {
    expect(validateCvv("")).toBe("Enter the 3-digit security code.");
    expect(validateCvv("12")).toBe("Security code must be 3 digits.");
    expect(validateCvv("123")).toBeUndefined();
  });
});

describe("validateCard", () => {
  it("returns no errors for a complete test card", () => {
    expect(validateCard({ number: "4111 1111 1111 1111", expiry: "12/29", cvv: "123" }, NOW)).toEqual({});
  });

  it("returns every problem", () => {
    expect(Object.keys(validateCard({ number: "4111", expiry: "01/20", cvv: "1" }, NOW)).sort()).toEqual([
      "cvv",
      "expiry",
      "number",
    ]);
  });
});

describe("maskCardNumber", () => {
  it("shows only the last four digits", () => {
    expect(maskCardNumber("4111 1111 1111 1111")).toBe("•••• 1111");
  });
});
