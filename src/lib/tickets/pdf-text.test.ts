import { describe, expect, it } from "vitest";
import { toPdfText } from "./pdf-text";

describe("toPdfText", () => {
  it("folds Yoruba, Igbo, and Hausa accents to plain letters", () => {
    expect(toPdfText("Ọlá Adébáyọ̀")).toBe("Ola Adebayo");
    expect(toPdfText("Chịnụa Ụzọ")).toBe("Chinua Uzo");
    expect(toPdfText("Ɓala")).toBe("?ala");
  });
  it("turns Intl's narrow spaces and symbols into safe text", () => {
    expect(toPdfText("8:00\u202fAM")).toBe("8:00 AM");
    expect(toPdfText("Lagos → Abuja")).toBe("Lagos -> Abuja");
    expect(toPdfText("₦5,000")).toBe("NGN 5,000");
  });
  it("leaves plain text alone", () => {
    expect(toPdfText("Seat 4B, TKT-7F3K2Q")).toBe("Seat 4B, TKT-7F3K2Q");
  });
});
