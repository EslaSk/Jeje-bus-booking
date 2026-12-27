import { describe, expect, it } from "vitest";
import {
  generateCollectionCode,
  generateCharterCode,
  generateConciergeCode,
  generateParcelCode,
  isCharterCode,
  normalizeCharterCode,
  isParcelCode,
  isPaymentReference,
  normalizeParcelCode,
  CODE_ALPHABET,
  generateReferenceCode,
  generateTicketNumber,
  generateTicketNumbers,
  isReferenceCode,
  isTicketNumber,
  normalizeReferenceCode,
  type RandomSource,
} from "./codes";

/** Deterministic byte source: returns the given bytes in order, cycling. */
function fixedBytes(...values: number[]): RandomSource {
  let i = 0;
  return (bytes) => {
    for (let j = 0; j < bytes.length; j++) bytes[j] = values[i++ % values.length];
    return bytes;
  };
}

describe("code alphabet", () => {
  it("has 32 unambiguous characters", () => {
    expect(CODE_ALPHABET).toHaveLength(32);
    expect(new Set(CODE_ALPHABET).size).toBe(32);
    for (const confusing of ["0", "O", "1", "I"]) expect(CODE_ALPHABET).not.toContain(confusing);
  });
});

describe("generateTicketNumber", () => {
  it("matches the TKT-XXXXXX format the database accepts", () => {
    for (let i = 0; i < 500; i++) {
      const code = generateTicketNumber();
      expect(code).toMatch(/^TKT-[A-HJ-NP-Z2-9]{6}$/);
      expect(isTicketNumber(code)).toBe(true);
    }
  });

  it("maps each random byte onto the alphabet without bias (byte mod 32)", () => {
    expect(generateTicketNumber(fixedBytes(0, 1, 2, 31, 32, 255))).toBe("TKT-ABC9A9");
  });

  it("produces distinct codes across many draws", () => {
    const codes = new Set(Array.from({ length: 2000 }, () => generateTicketNumber()));
    expect(codes.size).toBeGreaterThan(1995);
  });
});

describe("generateTicketNumbers", () => {
  it("returns the requested number of unique ticket numbers", () => {
    const numbers = generateTicketNumbers(6);
    expect(numbers).toHaveLength(6);
    expect(new Set(numbers).size).toBe(6);
  });

  it("draws again when the random source repeats itself", () => {
    // first two draws are identical, third is different
    const source = fixedBytes(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 5, 5, 5, 5, 5);
    expect(generateTicketNumbers(2, source)).toEqual(["TKT-AAAAAA", "TKT-FFFFFF"]);
  });

  it("returns nothing for zero and rejects bad counts", () => {
    expect(generateTicketNumbers(0)).toEqual([]);
    expect(() => generateTicketNumbers(-1)).toThrow(RangeError);
    expect(() => generateTicketNumbers(1.5)).toThrow(RangeError);
  });
});

describe("booking references", () => {
  it("matches the JJ-XXXXXX format", () => {
    const code = generateReferenceCode();
    expect(code).toMatch(/^JJ-[A-HJ-NP-Z2-9]{6}$/);
    expect(isReferenceCode(code)).toBe(true);
  });

  it("rejects ticket numbers and ambiguous characters", () => {
    expect(isReferenceCode("TKT-4KQ9TX")).toBe(false);
    expect(isReferenceCode("JJ-4KQ0TX")).toBe(false);
    expect(isTicketNumber("TKT-4KQ1TX")).toBe(false);
    expect(isTicketNumber("tkt-4kq9tx")).toBe(false);
  });

  it("normalises what a passenger types", () => {
    expect(normalizeReferenceCode(" jj-4kq9tx ")).toBe("JJ-4KQ9TX");
    expect(normalizeReferenceCode("JJ 4KQ9TX")).toBe("JJ-4KQ9TX");
    expect(normalizeReferenceCode("4kq9tx")).toBe("JJ-4KQ9TX");
    expect(normalizeReferenceCode("JJ-4KQ9T")).toBeNull();
    expect(normalizeReferenceCode("JJ-4KQ0TX")).toBeNull();
  });
});

describe("parcel codes", () => {
  it("generates and recognises JX codes, distinct from bookings", () => {
    const code = generateParcelCode();
    expect(isParcelCode(code)).toBe(true);
    expect(isReferenceCode(code)).toBe(false);
    expect(isPaymentReference(code)).toBe(true);
    expect(isPaymentReference("JJ-4KQ9TX")).toBe(true);
    expect(isPaymentReference("XX-4KQ9TX")).toBe(false);
  });
  it("normalises what people type", () => {
    expect(normalizeParcelCode(" jx 4kq9tx ")).toBe("JX-4KQ9TX");
    expect(normalizeParcelCode("4KQ9TX")).toBe("JX-4KQ9TX");
    expect(normalizeParcelCode("JX-0O1I00")).toBe(null);
  });
  it("makes 4-digit collection codes", () => {
    expect(generateCollectionCode((b) => b.fill(57))).toBe("7777");
    expect(generateCollectionCode()).toMatch(/^\d{4}$/);
  });
});

describe("charter codes", () => {
  it("generates CH- codes that count as payment references", () => {
    const code = generateCharterCode();
    expect(isCharterCode(code)).toBe(true);
    expect(isPaymentReference(code)).toBe(true);
  });
  it("normalizes what people type", () => {
    expect(normalizeCharterCode(" ch 4kq9tx ")).toBe("CH-4KQ9TX");
    expect(normalizeCharterCode("4KQ9TX")).toBe("CH-4KQ9TX");
    expect(normalizeCharterCode("CHABCD")).toBe("CH-CHABCD");
    expect(normalizeCharterCode("JX-4KQ9TX")).toBeNull();
  });
});

describe("concierge codes", () => {
  it("are CC- codes that count as payment references", () => {
    expect(isPaymentReference(generateConciergeCode())).toBe(true);
    expect(isPaymentReference("CC-0000OO")).toBe(false);
  });
});
