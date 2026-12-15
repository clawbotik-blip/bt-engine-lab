/**
 * Creates or updates Stripe Products and Prices from the catalog and records
 * the price ids in lib/stripe-prices.json.
 *
 *   npm run stripe:sync              sync against the test-mode key
 *   npm run stripe:sync -- --dry-run show what would change, change nothing
 *   npm run stripe:sync -- --live    required to run with a live key
 *
 * Stripe prices cannot be edited, so a changed price becomes a new Price and
 * the old one is archived. Run this again after changing any catalog price.
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import Stripe from "stripe";
import { listPurchasable } from "@/lib/purchasable";
import { planSync, type ExistingStripeProduct, type StripePricesFile } from "@/lib/stripe-sync";
import { PRODUCT_TAX_CODE } from "@/lib/tax";

const OUTPUT_FILE = resolve(process.cwd(), "lib/stripe-prices.json");

async function main(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  const dryRun = args.has("--dry-run");

  try {
    process.loadEnvFile(resolve(process.cwd(), ".env.local"));
  } catch {
    // No .env.local: rely on the environment.
  }

  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY is not set. Add it to .env.local (see .env.example) and run again.");
  }
  const livemode = key.startsWith("sk_live_") || key.startsWith("rk_live_");
  if (livemode && !args.has("--live")) {
    throw new Error("This is a live Stripe key. Re-run with --live if you mean to change live products and prices.");
  }

  const stripe = new Stripe(key);
  const catalog = listPurchasable();
  const catalogSkus = new Set(catalog.map((item) => item.sku));

  // What Stripe already has for the catalog's SKUs.
  const existing: ExistingStripeProduct[] = [];
  for await (const product of stripe.products.list({ active: true, limit: 100 })) {
    const sku = product.metadata?.sku;
    if (!sku || !catalogSkus.has(sku)) continue;
    const prices = await stripe.prices.list({ product: product.id, active: true, limit: 100 });
    existing.push({
      sku,
      productId: product.id,
      activePrices: prices.data.map((p) => ({ id: p.id, unit_amount: p.unit_amount })),
    });
  }

  const plan = planSync(catalog, existing);
  console.log(
    `${livemode ? "LIVE" : "Test"} mode — ${catalog.length} catalog items: ` +
      `${plan.createProducts.length} products to create, ${plan.createPrices.length} prices to create, ` +
      `${plan.archivePrices.length} prices to archive, ${Object.keys(plan.keep).length} unchanged.`,
  );
  if (dryRun) {
    console.log("Dry run: nothing was changed.");
    return;
  }

  const productIdBySku = new Map(existing.map((e) => [e.sku, e.productId]));
  for (const item of plan.createProducts) {
    const product = await stripe.products.create({
      name: item.name,
      tax_code: PRODUCT_TAX_CODE,
      shippable: true,
      metadata: { sku: item.sku, catalogProductId: item.productId },
    });
    productIdBySku.set(item.sku, product.id);
  }

  const prices = { ...plan.keep };
  for (const { sku, amount } of plan.createPrices) {
    const product = productIdBySku.get(sku);
    if (!product) throw new Error(`No Stripe product for SKU ${sku}`);
    const price = await stripe.prices.create({
      product,
      currency: "usd",
      unit_amount: amount,
      tax_behavior: "exclusive",
      metadata: { sku },
    });
    prices[sku] = { priceId: price.id, amount };
  }

  for (const priceId of plan.archivePrices) {
    await stripe.prices.update(priceId, { active: false });
  }

  const sorted = Object.fromEntries(Object.entries(prices).sort(([a], [b]) => a.localeCompare(b)));
  const file: StripePricesFile = { livemode, prices: sorted };
  writeFileSync(OUTPUT_FILE, `${JSON.stringify(file, null, 2)}\n`);
  console.log(`Wrote ${Object.keys(sorted).length} prices to lib/stripe-prices.json. Commit that file.`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
