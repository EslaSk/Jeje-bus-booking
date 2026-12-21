import { describe, expect, it } from "vitest";
import { loginHref, safeOperatorPath } from "./paths";

describe("safeOperatorPath", () => {
  it("keeps console paths", () => {
    expect(safeOperatorPath("/operator/trips")).toBe("/operator/trips");
    expect(safeOperatorPath("/operator/trips?date=2026-12-22")).toBe("/operator/trips?date=2026-12-22");
  });

  it("falls back to the dashboard for anything else", () => {
    for (const bad of [
      undefined,
      "",
      "https://evil.example/operator",
      "//evil.example",
      "/operator//evil.example",
      "/operatorx",
      "/book/JJ-ABCDEF",
      "/operator/login",
      "/operator/<script>",
    ]) {
      expect(safeOperatorPath(bad)).toBe("/operator");
    }
  });
});

describe("loginHref", () => {
  it("adds next and error only when useful", () => {
    expect(loginHref()).toBe("/operator/login");
    expect(loginHref("/operator")).toBe("/operator/login");
    expect(loginHref("/operator/routes")).toBe("/operator/login?next=%2Foperator%2Froutes");
    expect(loginHref(undefined, "not-operator")).toBe("/operator/login?error=not-operator");
  });
});
