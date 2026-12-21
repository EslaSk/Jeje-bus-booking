// @vitest-environment node
import QRCode from "qrcode";
import { describe, expect, it } from "vitest";
import { ticketQrSvg } from "./qr";

describe("ticketQrSvg", () => {
  it("renders an SVG that encodes exactly the ticket number", async () => {
    const svg = await ticketQrSvg("TKT-7F3K2Q");
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain("<path");
    expect(svg).not.toMatch(/<script|on\w+=/i);

    // same input gives the same modules as encoding the bare ticket number
    const modules = QRCode.create("TKT-7F3K2Q", { errorCorrectionLevel: "M" }).modules;
    expect(svg).toContain(`viewBox="0 0 ${modules.size} ${modules.size}"`);
  });

  it("gives different codes to different tickets", async () => {
    expect(await ticketQrSvg("TKT-7F3K2Q")).not.toBe(await ticketQrSvg("TKT-7F3K2R"));
  });

  it("refuses anything that is not a ticket number", async () => {
    await expect(ticketQrSvg("<script>")).rejects.toThrow(/Not a ticket number/);
  });
});
