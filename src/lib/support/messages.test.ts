import { describe, expect, it } from "vitest";
import { whatsappHref } from "./contact";
import { hasUnreadReply, parseNewThread, parseReply, supportErrorMessage } from "./messages";

describe("parseNewThread", () => {
  it("accepts a lost-item report and tidies the booking reference", () => {
    expect(parseNewThread({ topic: "lost_item", subject: "  Black   backpack ", body: "Left it under seat 4B, Lagos to Ibadan.", bookingReference: "jj 4kq9tx" })).toEqual({
      ok: true,
      value: { topic: "lost_item", subject: "Black backpack", body: "Left it under seat 4B, Lagos to Ibadan.", bookingReference: "JJ-4KQ9TX" },
    });
  });
  it("leaves the booking out when none is given", () => {
    const r = parseNewThread({ topic: "other", subject: "Question", body: "Do you go to Jos?" });
    expect(r.ok && r.value.bookingReference).toBe(null);
  });
  it("reports each problem", () => {
    const r = parseNewThread({ topic: "spam", subject: "x", body: "", bookingReference: "nope" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["body", "bookingReference", "subject", "topic"]);
  });
  it("asks for detail on lost items", () => {
    const r = parseNewThread({ topic: "lost_item", subject: "My bag", body: "bag" });
    expect(!r.ok && r.errors.body).toMatch(/Describe the item/);
  });
  it("limits the length", () => {
    expect(parseNewThread({ topic: "other", subject: "Long one", body: "a".repeat(2001) }).ok).toBe(false);
  });
});

describe("parseReply", () => {
  it("needs some text, within the limit", () => {
    expect(parseReply({ body: "  Thanks!  " })).toEqual({ ok: true, body: "Thanks!" });
    expect(parseReply({ body: "   " }).ok).toBe(false);
    expect(parseReply({ body: "a".repeat(2001) }).ok).toBe(false);
  });
});

describe("supportErrorMessage", () => {
  it("maps database errors to plain words", () => {
    expect(supportErrorMessage("TOO_MANY_MESSAGES")).toMatch(/wait/);
    expect(supportErrorMessage("BOOKING_NOT_FOUND")).toMatch(/couldn't find that booking/);
    expect(supportErrorMessage("boom")).toMatch(/try again/);
  });
});

describe("hasUnreadReply", () => {
  it("is true only for a team reply after the passenger last looked", () => {
    const seen = "2026-12-27T10:00:00Z";
    expect(hasUnreadReply({ lastFromOperator: true, lastMessageAt: "2026-12-27T10:05:00Z", passengerSeenAt: seen })).toBe(true);
    expect(hasUnreadReply({ lastFromOperator: true, lastMessageAt: "2026-12-27T09:55:00Z", passengerSeenAt: seen })).toBe(false);
    expect(hasUnreadReply({ lastFromOperator: false, lastMessageAt: "2026-12-27T10:05:00Z", passengerSeenAt: seen })).toBe(false);
  });
});

describe("whatsappHref", () => {
  it("builds a wa.me link with an encoded message", () => {
    expect(whatsappHref("Booking JJ-4KQ9TX & seat 4B")).toBe("https://wa.me/2348000000000?text=Booking%20JJ-4KQ9TX%20%26%20seat%204B");
  });
});
