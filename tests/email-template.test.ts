import { describe, expect, it } from "vitest";
import type { OrderRecord } from "@/lib/server/orders";
import { LOGO_CID, orderReference, renderBuyerEmail, renderSalesEmail } from "@/lib/server/email-template";

const ORDER: OrderRecord = {
  id: "cmxqlfp3p0000jq084v24s0fd",
  createdAt: new Date("2026-12-16T20:39:12Z"),
  notifiedStatus: null,
  stripeSessionId: "cs_test_1",
  stripeCustomerId: "cus_1",
  email: "buyer@lab.test",
  customerName: "Dr. Buyer",
  phone: "+13105550100",
  items: [
    { sku: "BTE-LWS-CAM-0001", name: "LW Scientific BioVID 4K", quantity: 2, unitAmount: 175000 },
    { sku: "", name: "Stage <clips> & holder", quantity: 1, unitAmount: 2500 },
  ],
  subtotal: 352500,
  tax: 36131,
  shipping: 4500,
  total: 393131,
  currency: "usd",
  shippingAddress: {
    name: "Dr. Buyer",
    address: { line1: "1 Lab Way", line2: "Suite 4", city: "Pasadena", state: "CA", postal_code: "91101", country: "US" },
  },
  hasFreight: false,
  status: "paid",
  payments: [],
};

describe("orderReference", () => {
  it("is the last eight characters of the order id, in capitals", () => {
    expect(orderReference("cmxqlfp3p0000jq084v24s0fd")).toBe("4V24S0FD");
  });

  it("uses the whole id when it is shorter than eight characters", () => {
    expect(orderReference("ab12")).toBe("AB12");
  });
});

describe("renderBuyerEmail", () => {
  const email = renderBuyerEmail(ORDER);

  it("puts the short order reference in the subject", () => {
    expect(email.subject).toBe("Your BT Engine Lab order #4V24S0FD");
  });

  it("shows the logo as an inline image with the business name as alt text", () => {
    expect(email.html).toContain(`src="cid:${LOGO_CID}"`);
    expect(email.html).toContain('alt="BT Engine Lab"');
  });

  it("uses the site's navy and cyan", () => {
    expect(email.html).toContain("#0B1F3A");
    expect(email.html).toContain("#06B6D4");
  });

  it("lists each item with its quantity, SKU and line total", () => {
    expect(email.html).toContain("LW Scientific BioVID 4K");
    expect(email.html).toContain("BTE-LWS-CAM-0001");
    expect(email.html).toContain("Qty 2");
    expect(email.html).toContain("$3,500.00");
  });

  it("shows subtotal, shipping, tax and the total paid", () => {
    for (const amount of ["$3,525.00", "$45.00", "$361.31", "$3,931.31"]) expect(email.html).toContain(amount);
    expect(email.html).toContain("Total paid");
  });

  it("shows where the order ships", () => {
    expect(email.html).toContain("1 Lab Way");
    expect(email.html).toContain("Suite 4");
    expect(email.html).toContain("Pasadena, CA 91101");
  });

  it("escapes text that came from the order", () => {
    expect(email.html).toContain("Stage &lt;clips&gt; &amp; holder");
    expect(email.html).not.toContain("<clips>");
  });

  it("keeps a plain-text version with the same order details", () => {
    expect(email.text).toContain("Order #4V24S0FD");
    expect(email.text).toContain("2 × LW Scientific BioVID 4K [BTE-LWS-CAM-0001] — $3,500.00");
    expect(email.text).toContain("Total paid: $3,931.31");
    expect(email.text).toContain("1 × Stage <clips> & holder — $25.00");
    expect(email.text).not.toMatch(/<(div|table|td|br|img)\b/);
  });

  it("explains freight instead of a shipping amount on a freight order", () => {
    const freight = renderBuyerEmail({ ...ORDER, hasFreight: true, shipping: 0 });
    expect(freight.html).toContain("Quoted and billed separately");
    expect(freight.html).toContain("Freight is quoted and billed separately after your order");
    expect(freight.text).toContain("Freight is quoted and billed separately after your order");
  });

  it("leaves the shipping block out when the order has no address", () => {
    expect(renderBuyerEmail({ ...ORDER, shippingAddress: null }).html).not.toContain("Shipping to");
  });

  it("greets without a name when the buyer gave none", () => {
    expect(renderBuyerEmail({ ...ORDER, customerName: null }).html).toContain("Thank you for your order");
  });
});

describe("renderSalesEmail", () => {
  const email = renderSalesEmail(ORDER, "New paid order");

  it("puts the headline, the reference and the total in the subject", () => {
    expect(email.subject).toBe("New paid order — #4V24S0FD ($3,931.31)");
  });

  it("gives the buyer's name, email and phone as links", () => {
    expect(email.html).toContain("Dr. Buyer");
    expect(email.html).toContain('href="mailto:buyer@lab.test"');
    expect(email.html).toContain('href="tel:+13105550100"');
  });

  it("keeps the full order id and the Stripe ids for looking the order up", () => {
    for (const id of ["cmxqlfp3p0000jq084v24s0fd", "cs_test_1", "cus_1"]) {
      expect(email.html).toContain(id);
      expect(email.text).toContain(id);
    }
  });

  it("tells sales to quote freight on a paid freight order", () => {
    const freight = renderSalesEmail({ ...ORDER, hasFreight: true }, "New paid order");
    expect(freight.html).toContain("get a freight quote");
    expect(freight.text).toContain("get a freight quote");
  });

  it("has no freight action on an order that is not paid yet", () => {
    const pending = renderSalesEmail({ ...ORDER, hasFreight: true, status: "pending" }, "Order awaiting bank payment");
    expect(pending.html).not.toContain("get a freight quote");
  });

  it("carries the logo too", () => {
    expect(email.html).toContain(`src="cid:${LOGO_CID}"`);
  });
});

describe("an order paid with two cards", () => {
  const SPLIT_ORDER: OrderRecord = {
    ...ORDER,
    payments: [
      { sessionId: "cs_a", paymentIntentId: "pi_a", amount: 274469, brand: "visa", last4: "4242" },
      { sessionId: "cs_b", paymentIntentId: "pi_b", amount: 118662, brand: "american_express", last4: "0005" },
    ],
  };

  it.each([
    ["the buyer's email", renderBuyerEmail(SPLIT_ORDER)],
    ["the sales email", renderSalesEmail(SPLIT_ORDER, "New paid order")],
  ])("lists each card and what it was charged in %s", (_name, email) => {
    for (const body of [email.text, email.html]) {
      expect(body).toContain("Paid in two payments");
      expect(body).toContain("Visa ending 4242 — $2,744.69");
      expect(body).toContain("American Express ending 0005 — $1,186.62");
    }
  });

  it("still shows the one order total", () => {
    expect(renderBuyerEmail(SPLIT_ORDER).html).toContain("$3,931.31");
  });

  it("says \"Card\" when Stripe gave no card details", () => {
    const email = renderBuyerEmail({
      ...SPLIT_ORDER,
      payments: [
        { sessionId: "cs_a", paymentIntentId: "pi_a", amount: 274469, brand: null, last4: null },
        { sessionId: "cs_b", paymentIntentId: "pi_b", amount: 118662, brand: "visa", last4: null },
      ],
    });
    expect(email.text).toContain("Card — $2,744.69");
    expect(email.text).toContain("Visa — $1,186.62");
  });

  it("names a payment made with Affirm as Affirm", () => {
    const email = renderBuyerEmail({
      ...SPLIT_ORDER,
      payments: [SPLIT_ORDER.payments[0], { sessionId: "cs_b", paymentIntentId: "pi_b", amount: 118662, brand: "affirm", last4: null }],
    });
    for (const body of [email.text, email.html]) {
      expect(body).toContain("Visa ending 4242 — $2,744.69");
      expect(body).toContain("Affirm — $1,186.62");
    }
  });

  it("gives the sales inbox both payment ids for refunds", () => {
    const email = renderSalesEmail(SPLIT_ORDER, "New paid order");
    for (const id of ["pi_a", "pi_b"]) {
      expect(email.text).toContain(id);
      expect(email.html).toContain(id);
    }
  });

  it.each([
    ["the buyer's email", renderBuyerEmail(ORDER)],
    ["the sales email", renderSalesEmail(ORDER, "New paid order")],
  ])("is not mentioned in %s for an order paid in one go", (_name, email) => {
    expect(email.text).not.toMatch(/two payments/i);
    expect(email.html).not.toMatch(/two payments/i);
  });
});
