/**
 * Assigns a BT Engine Lab SKU (BTE-<BRAND>-<TYPE>-<NNNN>) to every sellable
 * unit and writes it into the product data files and docs/sku-map.csv.
 *
 *   npm run skus:generate            write the SKUs
 *   npm run skus:generate -- --check change nothing; fail if a SKU is out of date
 *
 * The numbering depends only on which units exist (see assignSkus in
 * lib/sku.ts), so running it again changes nothing. Adding or removing a
 * product renumbers the units after it within the same brand and type: once
 * orders or Stripe products exist for a SKU, do not run this without a plan
 * for those records.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { products } from "@/lib/products";
import { SKU_FORMAT, assignSkus, catalogUnits, unitKey, type SkuUnit } from "@/lib/sku";

const MAP_FILE = "docs/sku-map.csv";
const MAP_HEADER = "slug,variant,old_value,new_sku,mpn";

function sourceFile(brand: string): string {
  if (brand === "LW Scientific") return "lib/products-lw-scientific.ts";
  if (brand === "Labnet") return "lib/products-labnet.ts";
  return "lib/products.ts";
}

const csvField = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quoted && char === '"' && line[i + 1] === '"') {
      current += '"';
      i++;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      fields.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  return [...fields, current];
}

/** Old values recorded by an earlier run, so the mapping survives re-runs. */
function recordedOldValues(): Map<string, string> {
  const path = resolve(process.cwd(), MAP_FILE);
  const recorded = new Map<string, string>();
  if (!existsSync(path)) return recorded;
  for (const line of readFileSync(path, "utf8").split("\n").slice(1)) {
    if (!line.trim()) continue;
    const [slug, variant, oldValue] = parseCsvLine(line);
    recorded.set(`${slug}|${variant}`, oldValue);
  }
  return recorded;
}

function main(): void {
  const check = process.argv.includes("--check");
  const brandBySlug = new Map(products.map((p) => [p.slug, p.brand]));
  const units = catalogUnits(products);
  const assigned = assignSkus(units);

  const newSku = (unit: SkuUnit): string => {
    const sku = assigned.get(unitKey(unit));
    if (!sku || !SKU_FORMAT.test(sku)) throw new Error(`No valid SKU for ${unitKey(unit)}.`);
    return sku;
  };

  const all = units.map(newSku);
  if (new Set(all).size !== all.length) throw new Error("Two units would get the same SKU.");

  const stale = units.filter((unit) => unit.sku !== newSku(unit));
  if (check) {
    if (stale.length > 0) {
      throw new Error(`${stale.length} SKUs are out of date, e.g. ${unitKey(stale[0])}. Run npm run skus:generate.`);
    }
    console.log(`${units.length} SKUs are up to date.`);
    return;
  }

  // Each data file lists its units in catalog order: a product's own SKU, then
  // its models. So the nth SKU literal in a file belongs to the nth unit.
  const byFile = new Map<string, SkuUnit[]>();
  for (const unit of units) {
    const file = sourceFile(brandBySlug.get(unit.slug)!);
    byFile.set(file, [...(byFile.get(file) ?? []), unit]);
  }
  for (const [file, fileUnits] of byFile) {
    const path = resolve(process.cwd(), file);
    const source = readFileSync(path, "utf8");
    const literal = /\b(sku|sku_115v|sku_230v): "([^"]*)"/g;
    const found = [...source.matchAll(literal)];
    if (found.length !== fileUnits.length) {
      throw new Error(`${file}: found ${found.length} SKU values for ${fileUnits.length} units. Nothing was written.`);
    }
    found.forEach((match, i) => {
      if (match[2] !== fileUnits[i].sku) {
        throw new Error(`${file}: SKU value ${i + 1} is "${match[2]}", expected "${fileUnits[i].sku}". Nothing was written.`);
      }
    });
    let n = 0;
    writeFileSync(path, source.replace(literal, (_whole, field: string) => `${field}: "${newSku(fileUnits[n++])}"`));
  }

  const recorded = recordedOldValues();
  const rows = units.map((unit) => {
    const variant = unit.label;
    const oldValue = recorded.get(`${unit.slug}|${variant}`) ?? (SKU_FORMAT.test(unit.sku) ? "" : unit.sku);
    return [unit.slug, variant, oldValue, newSku(unit), unit.mpn ?? ""].map(csvField).join(",");
  });
  writeFileSync(resolve(process.cwd(), MAP_FILE), `${[MAP_HEADER, ...rows].join("\n")}\n`);

  console.log(`${units.length} SKUs assigned, ${stale.length} changed. Wrote ${MAP_FILE}.`);
}

try {
  main();
} catch (err: unknown) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
