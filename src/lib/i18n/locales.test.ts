import { describe, expect, it } from "vitest";
import { LOCALES, MESSAGES, pickLocale, translate } from "./locales";
import { en } from "./messages/en";

describe("messages", () => {
  const keys = Object.keys(en).sort();
  it.each(LOCALES.map((l) => l.code))("%s has every key, and none empty", (code) => {
    expect(Object.keys(MESSAGES[code]).sort()).toEqual(keys);
    for (const value of Object.values(MESSAGES[code])) expect(value.trim().length).toBeGreaterThan(0);
  });
  it("keeps the brand names untranslated", () => {
    for (const { code } of LOCALES) expect(MESSAGES[code]["nav.express"]).toBe("Jeje Express");
  });
});

describe("pickLocale", () => {
  it("prefers the saved choice", () => {
    expect(pickLocale("yo", "ha,en;q=0.5")).toBe("yo");
  });
  it("ignores a bad cookie and reads the browser's languages in order of preference", () => {
    expect(pickLocale("xx", "fr;q=0.9, ha;q=0.8, en;q=0.5")).toBe("ha");
    expect(pickLocale(undefined, "en-GB,ig;q=0.9")).toBe("en");
    expect(pickLocale(undefined, "ig-NG;q=0.4,yo;q=0.7")).toBe("yo");
  });
  it("defaults to English", () => {
    expect(pickLocale(undefined, undefined)).toBe("en");
    expect(pickLocale(undefined, "fr, de")).toBe("en");
  });
});

describe("translate", () => {
  it("returns the language's text", () => {
    expect(translate("ha", "search.find")).toBe("Nemo tafiya");
    expect(translate("en", "search.find")).toBe("Find trips");
  });
});
