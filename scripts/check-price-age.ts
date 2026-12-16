/**
 * Lists buyable products whose price has not been checked recently.
 *
 *   npm run prices:check-age            prices checked more than 90 days ago
 *   npm run prices:check-age -- 30      use another number of days
 *
 * A product's `priceCheckedAt` is the day its price was last compared with the
 * manufacturer and distributor sources (see docs/price-proposal.csv). Exits
 * with status 1 when anything is listed, so it can run on a schedule.
 */
import { products } from "@/lib/products";
import { stalePrices } from "@/lib/price-age";

const days = Number(process.argv[2] ?? 90);
if (!Number.isInteger(days) || days < 0) {
  console.error("Give the age limit as a whole number of days.");
  process.exit(2);
}

const stale = stalePrices(products, new Date(), days);
if (stale.length === 0) {
  console.log(`All buyable prices were checked within the last ${days} days.`);
} else {
  console.log(`${stale.length} buyable products have a price older than ${days} days or never checked:`);
  for (const item of stale) {
    console.log(`  ${item.slug}  ${item.checkedAt ? `checked ${item.checkedAt} (${item.ageDays} days ago)` : "never checked"}`);
  }
  process.exit(1);
}
