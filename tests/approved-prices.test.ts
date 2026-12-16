import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { products } from "@/lib/products";
import { getPurchasable, listPurchasable } from "@/lib/purchasable";

/** Minimal CSV reader for docs/price-proposal.csv (quoted fields, doubled quotes). */
function readCsv(file: string): Record<string, string>[] {
  const text = readFileSync(join(process.cwd(), file), "utf8");
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted && char === '"' && text[i + 1] === '"') {
      field += '"';
      i++;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      record.push(field);
      field = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[i + 1] === "\n") i++;
      record.push(field);
      if (record.some((f) => f !== "")) records.push(record);
      record = [];
      field = "";
    } else {
      field += char;
    }
  }
  const [header, ...rows] = records;
  return rows.map((row) => Object.fromEntries(header.map((name, i) => [name, row[i] ?? ""])));
}

const proposal = readCsv("docs/price-proposal.csv");
const approved = proposal.filter((row) => row.owner_decision.startsWith("approved"));
const quoteOnly = proposal.filter((row) => !row.owner_decision.startsWith("approved"));
const productBySlug = new Map(products.map((p) => [p.slug, p]));
const cents = (dollars: string) => Math.round(Number(dollars) * 100);

describe("prices approved by the owner (docs/price-proposal.csv)", () => {
  it("covers every researched item, each either approved or quote-only", () => {
    expect(proposal).toHaveLength(153);
    expect(approved).toHaveLength(114);
    expect(quoteOnly).toHaveLength(39);
    for (const row of quoteOnly) expect(row.status, row.sku).toBe("NOT FOUND");
    for (const row of approved) expect(["OK", "CHECK"], row.sku).toContain(row.status);
  });

  it("sells each approved item at exactly the approved price, in cents", () => {
    for (const row of approved) {
      const item = getPurchasable(row.sku);
      expect(item, row.sku).toBeDefined();
      expect(item!.price, row.sku).toBe(cents(row.proposed_price_usd));
      expect(item!.price, row.sku).toBeGreaterThan(0);
      expect(item!.productSlug, row.sku).toBe(row.slug);
    }
  });

  it("keeps quote requests available on every newly priced product", () => {
    for (const row of approved) {
      expect(productBySlug.get(row.slug)!.purchaseMode, row.slug).toBe("both");
    }
  });

  it("leaves every item that was not approved unbuyable", () => {
    for (const row of quoteOnly) expect(getPurchasable(row.sku), row.sku).toBeUndefined();
  });

  it("makes nothing buyable beyond the approved items and the incubators", () => {
    const allowed = new Set(approved.map((row) => row.sku));
    for (const item of listPurchasable()) {
      const product = productBySlug.get(item.productSlug)!;
      expect(allowed.has(item.sku) || product.models !== undefined, item.sku).toBe(true);
    }
    expect(listPurchasable()).toHaveLength(46 + approved.length);
  });

  it("records the manufacturer part number the price was researched under", () => {
    for (const row of approved) {
      if (row.mpn) expect(getPurchasable(row.sku)!.mpn, row.sku).toBe(row.mpn);
    }
  });

  it("dates every newly priced product with the day its price was checked", () => {
    for (const row of approved) {
      expect(productBySlug.get(row.slug)!.priceCheckedAt, row.slug).toBe(row.date_checked);
    }
  });

  it("never charges a reference price: only the approved price is used", () => {
    for (const row of approved) {
      const product = productBySlug.get(row.slug)!;
      if (typeof product.referencePriceUsd === "number" && cents(String(product.referencePriceUsd)) !== cents(row.proposed_price_usd)) {
        expect(getPurchasable(row.sku)!.price, row.sku).not.toBe(cents(String(product.referencePriceUsd)));
      }
    }
  });
});
