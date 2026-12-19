import { describe, expect, it } from "vitest";
import { SPLIT_MIN_PART_CENTS, SPLIT_REASON_MESSAGE, checkSplit, dollarsToCents, splitConfirmation, splitOffered } from "@/lib/split";

describe("splitOffered", () => {
  it("needs room for the minimum on both cards", () => {
    expect(SPLIT_MIN_PART_CENTS).toBe(5000);
    expect(splitOffered(9999)).toBe(false);
    expect(splitOffered(10000)).toBe(true);
  });
});

describe("checkSplit", () => {
  it("gives the second card the remainder", () => {
    expect(checkSplit(418800, 250000)).toEqual({ ok: true, firstCents: 250000, secondCents: 168800 });
  });

  it("accepts the smallest possible split", () => {
    expect(checkSplit(10000, 5000)).toEqual({ ok: true, firstCents: 5000, secondCents: 5000 });
  });

  it.each([
    [4999, "first_too_small"],
    [-5, "first_too_small"],
    [0, "first_too_small"],
    [413801, "second_too_small"],
    [418800, "second_too_small"],
    [500000, "second_too_small"],
    [2500.5, "not_whole_cents"],
    [Number.NaN, "not_whole_cents"],
    [Number.POSITIVE_INFINITY, "not_whole_cents"],
  ])("rejects %s on the first card as %s", (first, reason) => {
    expect(checkSplit(418800, first)).toEqual({ ok: false, reason });
  });

  it("is not offered on an order too small to split", () => {
    expect(checkSplit(9000, 5000)).toEqual({ ok: false, reason: "not_offered" });
  });

  it("has a message for every reason", () => {
    for (const message of Object.values(SPLIT_REASON_MESSAGE)) expect(message.length).toBeGreaterThan(10);
    expect(SPLIT_REASON_MESSAGE.first_too_small).toContain("$50.00");
    expect(SPLIT_REASON_MESSAGE.second_too_small).toContain("$50.00");
  });
});

describe("dollarsToCents", () => {
  it.each([
    ["2,500", 250000],
    ["$2500.00", 250000],
    [" 2500.5 ", 250050],
    ["0.1", 10],
    ["1,234,567.89", 123456789],
    ["19.99", 1999],
  ])("reads %s", (input, cents) => {
    expect(dollarsToCents(input)).toBe(cents);
  });

  it.each(["abc", "", "   ", "-5", "2500.005", "1e3", "12.3.4", "2,50", "$", "5 0"])("rejects %j", (input) => {
    expect(dollarsToCents(input)).toBeNull();
  });
});

describe("splitConfirmation", () => {
  it("confirms the order only once both cards have been charged", () => {
    expect(splitConfirmation("paid")).toMatchObject({ confirmed: true, totalLabel: "Total paid" });
    expect(splitConfirmation("paid").message).toMatch(/charged/i);
  });

  it("says the cards are approved, not charged, while the order is being finalised", () => {
    const text = splitConfirmation("first_held");
    expect(text).toMatchObject({ confirmed: true, totalLabel: "Total" });
    expect(text.message).toMatch(/approved/i);
    expect(text.message).not.toMatch(/charged|paid/i);
  });

  it.each(["cancelled", "started", null] as const)("does not confirm an order for a split that is %s", (status) => {
    const text = splitConfirmation(status);
    expect(text.confirmed).toBe(false);
    expect(`${text.heading} ${text.message}`).not.toMatch(/thank you|confirmed|on its way/i);
  });

  it("tells the buyer of a cancelled order that neither payment was charged", () => {
    expect(splitConfirmation("cancelled").message).toMatch(/neither payment (was|has been) charged/i);
  });
});
