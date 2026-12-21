import { describe, expect, it } from "vitest";
import { FINANCING_OPTIONS, FINANCING_PRODUCT_NOTICE, financingQuoteHref, wantsFinancing } from "@/lib/financing";

describe("financingQuoteHref", () => {
  it("opens the quote form for the product with financing asked for", () => {
    const href = financingQuoteHref({ name: "BioVID 4K & Kit", sku: "BTE-1" });
    const url = new URL(href, "https://shop.test");
    expect(url.pathname).toBe("/request-quote");
    expect(url.searchParams.get("product")).toBe("BioVID 4K & Kit");
    expect(url.searchParams.get("sku")).toBe("BTE-1");
    expect(wantsFinancing(url.searchParams.get("financing"))).toBe(true);
  });

  it("asks for financing with no product named", () => {
    const url = new URL(financingQuoteHref(), "https://shop.test");
    expect(url.pathname).toBe("/request-quote");
    expect(url.searchParams.has("product")).toBe(false);
    expect(wantsFinancing(url.searchParams.get("financing"))).toBe(true);
  });
});

describe("wantsFinancing", () => {
  it("is off unless the link asked for it", () => {
    expect(wantsFinancing(null)).toBe(false);
    expect(wantsFinancing("")).toBe(false);
    expect(wantsFinancing("0")).toBe(false);
  });
});

describe("financing copy", () => {
  const copy = [FINANCING_PRODUCT_NOTICE, ...FINANCING_OPTIONS.flatMap((o) => [o.title, o.summary, o.detail])].join(" ");

  it("quotes no lease payment, since no lender's rates stand behind one", () => {
    expect(copy).not.toMatch(/\$\s?\d[\d,.]*\s*(\/|per|a)\s*(mo|month)/i);
    expect(copy).not.toMatch(/\bAPR\b|\d\s?%/i);
  });

  it("promises no approval", () => {
    expect(copy).not.toMatch(/guarantee|pre-?approved|instant approval|everyone (is )?approved|no credit check/i);
  });

  it("covers Affirm, split payments, equipment financing and purchase orders", () => {
    expect(FINANCING_OPTIONS.map((o) => o.id)).toEqual(["affirm", "split", "equipment", "invoice"]);
  });
});
