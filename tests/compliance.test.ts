import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import { BUSINESS, POLICY, POLICY_LINKS } from "@/lib/business";
import { privacyPolicy, returnsPolicy, shippingPolicy, termsOfSale, type PolicySection } from "@/lib/policies";
import { getPurchasable } from "@/lib/purchasable";
import { CHECKOUT_AGREEMENT, FREIGHT_NOTICE, PAYMENT_METHODS_NOTICE, SPLIT_PAYMENT_NOTICE } from "@/lib/store-copy";

vi.mock("@/lib/server/stripe", () => ({ getStripe: () => null, isLiveStripeKey: () => false }));
import { buildSessionParams } from "@/lib/server/checkout";

const root = process.cwd();
const read = (file: string) => readFileSync(join(root, file), "utf8");
const textOf = (sections: PolicySection[]) =>
  sections.flatMap((s) => [s.heading, ...s.paragraphs, ...(s.bullets ?? [])]).join("\n");

function sourceFiles(dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(join(root, path)).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe("business details", () => {
  it("uses the legal name, the address without the unit number, and the phone", () => {
    expect(BUSINESS.legalName).toBe("BT Engine Lab LLC");
    expect(BUSINESS.addressLines).toEqual(["6200 Variel Ave", "Woodland Hills, CA 91367"]);
    expect(BUSINESS.phoneDisplay).toBe("(347) 777-3990");
    expect(BUSINESS.phoneHref).toBe("tel:+13477773990");
  });

  it("shows the support email and return window the owner chose", () => {
    expect(BUSINESS.supportEmail).toBe("berdia@btenginelab.com");
    expect(POLICY.returnWindowDays).toBe(14);
  });
});

describe("policies", () => {
  const all = { returnsPolicy, shippingPolicy, termsOfSale, privacyPolicy };

  it("covers returns: window, condition, RMA, return freight, restocking fee and exclusions", () => {
    const text = textOf(returnsPolicy);
    expect(text).toContain(`${POLICY.returnWindowDays} days`);
    expect(text).toMatch(/RMA/);
    expect(text).toMatch(/original packaging/i);
    expect(text).toMatch(/return (freight|shipping)/i);
    expect(text).toContain(`${POLICY.restockingFeePercent}%`);
    expect(text).toMatch(/special[- ]order/i);
  });

  it("covers refunds and cancellation: when, how to ask, how long, and the payment method", () => {
    const text = textOf(returnsPolicy);
    expect(text).toMatch(/before (it|your order) ships/i);
    expect(text).toContain(`${POLICY.refundBusinessDays} business days`);
    expect(text).toMatch(/original payment method/i);
    expect(text).toMatch(/bank transfer|ACH/);
    expect(text).toContain(BUSINESS.phoneDisplay);
  });

  it("covers shipping: US only, freight by separate Stripe invoice, and damage claims", () => {
    const text = textOf(shippingPolicy);
    expect(text).toMatch(/United States only/);
    expect(text).toContain(FREIGHT_NOTICE);
    expect(text).toMatch(/invoice[^.]*Stripe|Stripe[^.]*invoice/i);
    expect(text).toMatch(/damage/i);
    expect(text).toMatch(/lead time/i);
    expect(text).toMatch(/own shipping charge for each unit/i);
  });

  it("covers terms: California law, warranty, liability, research use and export", () => {
    const text = textOf(termsOfSale);
    expect(text).toContain(BUSINESS.legalName);
    expect(text).toMatch(/State of California/);
    expect(text).toMatch(/manufacturer's warranty/i);
    expect(text).toMatch(/limit[^.]*liab/i);
    expect(text).toMatch(/research use only/i);
    expect(text).toMatch(/export/i);
    expect(text).toMatch(/quote/i);
  });

  it("covers privacy: what is collected, Stripe, cookies, California rights and a contact", () => {
    const text = textOf(privacyPolicy);
    expect(text).toMatch(/quote/i);
    expect(text).toMatch(/Stripe/);
    expect(text).toMatch(/card number/i);
    // Wallets on Stripe's page hand the saved card to Apple or Google, and Google may use page data for analytics.
    expect(text).toMatch(/Apple Pay or Google Pay/);
    expect(text).toMatch(/Google may use[^.]*analytics/);
    expect(text).toMatch(/cookies/i);
    // Stripe's script shows the Affirm message on product pages and in the cart, before checkout.
    expect(text).toMatch(/Stripe[^.]*script[^.]*product pages and in the cart/i);
    expect(text).toMatch(/California Consumer Privacy Act|CCPA/);
    expect(text).toMatch(/do not sell/i);
    expect(text).toContain(BUSINESS.phoneDisplay);
  });

  it("has no placeholder wording or owner markers in the text people read", () => {
    for (const [name, sections] of Object.entries(all)) {
      const text = textOf(sections);
      expect(sections.length, name).toBeGreaterThanOrEqual(4);
      for (const banned of ["[[OWNER", "TODO", "to be added", "placeholder", "lorem"]) {
        expect(text.toLowerCase(), `${name}: ${banned}`).not.toContain(banned.toLowerCase());
      }
    }
  });
});

describe("policy pages and links", () => {
  it("has a page for every policy link, and each is in the sitemap", () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(POLICY_LINKS.map((l) => l.href)).toEqual([
      "/legal/shipping",
      "/legal/returns",
      "/legal/terms-of-sale",
      "/legal/privacy",
    ]);
    for (const link of POLICY_LINKS) {
      expect(existsSync(join(root, "app", link.href, "page.tsx")), link.href).toBe(true);
      expect(urls.some((url) => url.endsWith(link.href)), link.href).toBe(true);
    }
  });

  it("links only to pages that exist from the footer", () => {
    const footer = read("components/Footer.tsx");
    expect(footer).not.toContain("/privacy-policy");
    expect(footer).not.toContain('"/terms"');
    expect(footer).toContain("POLICY_LINKS");
    expect(footer).toContain("PAYMENT_METHODS_NOTICE");
    expect(footer).toContain("BUSINESS.legalName");
  });

  it("names the accepted payment methods", () => {
    for (const method of ["Visa", "Mastercard", "American Express", "Discover", "Apple Pay", "Google Pay", "ACH", "Affirm", "Sunbit"]) {
      expect(PAYMENT_METHODS_NOTICE).toContain(method);
    }
  });

  it("leaves no placeholder banner, dead link or removed page behind", () => {
    expect(read("components/LegalPage.tsx")).not.toMatch(/TODO|placeholder/i);
    const sources = [...sourceFiles("app"), ...sourceFiles("components")];
    for (const file of sources) {
      const source = read(file);
      expect(source, file).not.toContain('href="#"');
      expect(source.toLowerCase(), file).not.toContain("lorem");
      expect(source, file).not.toContain("[[OWNER");
    }
    expect(sitemap().some((entry) => entry.url.endsWith("/resources"))).toBe(false);
  });
});

describe("checkout", () => {
  // A freight item, so the freight notice appears too (the catalog has none today).
  const item = { ...getPurchasable("BTE-CLT-INC-0002")!, shippingClass: "freight" as const };
  const opts = { siteUrl: "https://shop.test", priceMap: {}, parcelShippingCents: 2500 };

  it("links the Terms of Sale and Returns policy beside the terms checkbox", () => {
    const params = buildSessionParams([{ item, quantity: 1 }], opts);
    expect(params.custom_text).toEqual({
      terms_of_service_acceptance: {
        message:
          "I agree to the [Terms of Sale](https://shop.test/legal/terms-of-sale) and the [Returns & Refunds policy](https://shop.test/legal/returns).",
      },
      submit: { message: FREIGHT_NOTICE },
    });
  });

  it("states the agreement next to the cart's checkout button", () => {
    expect(CHECKOUT_AGREEMENT).toMatch(/By placing this order you agree to our/);
    const cart = read("components/cart/CartDrawer.tsx");
    expect(cart).toContain("CHECKOUT_AGREEMENT");
    expect(cart).toContain("/legal/terms-of-sale");
    expect(cart).toContain("/legal/returns");
    expect(cart).toContain("USD");
  });
});

describe("split payment wording", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("is in the Terms of Sale only while paying with two cards is switched on", async () => {
    vi.resetModules();
    vi.stubEnv("SPLIT_PAYMENT_ENABLED", "true");
    const on = await import("@/lib/policies");
    expect(textOf(on.termsOfSale)).toContain(SPLIT_PAYMENT_NOTICE);

    vi.resetModules();
    vi.stubEnv("SPLIT_PAYMENT_ENABLED", "");
    const off = await import("@/lib/policies");
    expect(textOf(off.termsOfSale)).not.toMatch(/two payments/i);
  });

  it("promises that neither payment is charged unless both are approved", () => {
    expect(SPLIT_PAYMENT_NOTICE).toMatch(/two payments/);
    expect(SPLIT_PAYMENT_NOTICE).toMatch(/credit card or with Affirm/);
    expect(SPLIT_PAYMENT_NOTICE).toMatch(/neither payment is charged unless both are approved/i);
  });
});
