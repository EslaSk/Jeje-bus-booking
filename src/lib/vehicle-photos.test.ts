// @vitest-environment node
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { vehiclePhoto } from "./vehicle-photos";

describe("vehiclePhoto", () => {
  it.each(["minibus", "comfort", "coach"])("has a photo with alt text for %s that exists on disk", (slug) => {
    const photo = vehiclePhoto(slug);
    expect(photo).not.toBeNull();
    expect(photo!.alt.length).toBeGreaterThan(10);
    const publicDir = fileURLToPath(new URL("../../public", import.meta.url));
    expect(existsSync(join(publicDir, photo!.src))).toBe(true);
  });

  it("returns null for an unknown vehicle type", () => {
    expect(vehiclePhoto("hovercraft")).toBeNull();
  });
});
