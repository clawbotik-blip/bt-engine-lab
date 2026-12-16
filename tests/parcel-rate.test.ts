import { describe, expect, it } from "vitest";
import { DEFAULT_PARCEL_SHIPPING_CENTS, parcelShippingCents } from "@/lib/server/parcel-rate";

describe("flat parcel shipping rate", () => {
  it("is $25.00 unless the environment sets another", () => {
    expect(DEFAULT_PARCEL_SHIPPING_CENTS).toBe(2500);
    expect(parcelShippingCents(undefined)).toBe(2500);
    expect(parcelShippingCents("")).toBe(2500);
  });

  it("uses a whole number of cents from the environment", () => {
    expect(parcelShippingCents("1800")).toBe(1800);
    expect(parcelShippingCents(" 0 ")).toBe(0);
  });

  it("falls back to the default for anything that is not whole cents", () => {
    for (const bad of ["25.00", "-5", "$25", "abc"]) expect(parcelShippingCents(bad), bad).toBe(2500);
  });
});

describe("unitShippingNotice", () => {
  it("states the per-unit shipping charge in dollars", async () => {
    const { unitShippingNotice } = await import("@/lib/store-copy");
    expect(unitShippingNotice(15000)).toBe("Shipping is $150.00 for each unit, added at checkout.");
  });
});
