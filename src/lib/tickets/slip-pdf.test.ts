import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { renderSlipsPdf, slipFileName, type Slip } from "./slip-pdf";

const slip = (seat: string, ticket: string, i: number): Slip => ({
  reference: "JJ-4KQ9TX",
  passengerName: "Ọlá Adébáyọ̀",
  origin: "Lagos",
  originTerminal: "Jibowu Terminal",
  destination: "Abuja",
  destinationTerminal: "Utako Park",
  departureAt: "2026-12-30T06:30:00.000Z",
  vehicleTypeName: "Long-distance coach",
  plateNumber: "KJA-214HA",
  seatNumber: seat,
  ticketNumber: ticket,
  index: i,
  count: 2,
});

describe("renderSlipsPdf", () => {
  it("makes one slip page per seat, even with accented names", async () => {
    const bytes = await renderSlipsPdf([slip("4A", "TKT-AAAAA2", 1), slip("4B", "TKT-BBBBB2", 2)]);
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(2);
    expect(doc.getPage(0).getSize()).toEqual({ width: 432, height: 216 });
  });

  it("refuses bad ticket numbers and empty lists", async () => {
    await expect(renderSlipsPdf([])).rejects.toThrow();
    await expect(renderSlipsPdf([slip("4A", "not-a-ticket", 1)])).rejects.toThrow(/ticket number/);
  });
});

describe("slipFileName", () => {
  it("names one seat or the whole booking", () => {
    expect(slipFileName("JJ-4KQ9TX", "4B")).toBe("Jeje-JJ-4KQ9TX-seat-4B.pdf");
    expect(slipFileName("JJ-4KQ9TX")).toBe("Jeje-JJ-4KQ9TX-boarding-passes.pdf");
  });
});
