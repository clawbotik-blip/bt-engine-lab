import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OrderRecord } from "@/lib/server/orders";
import type { SplitRecord } from "@/lib/server/split-store";

const send = vi.hoisted(() => vi.fn());
vi.mock("resend", () => ({
  Resend: class {
    emails = { send };
  },
}));

import { getMailer } from "@/lib/server/email";

const ORDER: OrderRecord = {
  id: "order_1",
  createdAt: new Date(0),
  notifiedStatus: null,
  stripeSessionId: "cs_test_1",
  stripeCustomerId: "cus_1",
  email: "buyer@lab.test",
  customerName: "Dr. Buyer",
  phone: null,
  items: [{ sku: "BTE-CLT-INC-0002", name: "Incubator", quantity: 1, unitAmount: 418800 }],
  subtotal: 418800,
  tax: 0,
  shipping: 0,
  total: 418800,
  currency: "usd",
  shippingAddress: null,
  hasFreight: true,
  status: "paid",
  payments: [],
};

describe("getMailer", () => {
  beforeEach(() => {
    send.mockReset().mockResolvedValue({ data: { id: "email_1" }, error: null });
    vi.stubEnv("RESEND_API_KEY", "test-key");
    vi.stubEnv("ORDER_FROM_EMAIL", "orders@store.test");
    vi.stubEnv("SALES_EMAIL", "sales@store.test");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => vi.unstubAllEnvs());

  it("sends a paid order to the buyer and to sales, with the freight notice for the buyer", async () => {
    await getMailer().orderPaid(ORDER);
    const recipients = send.mock.calls.map(([message]) => message.to);
    expect(recipients).toEqual(["buyer@lab.test", "sales@store.test"]);
    expect(send.mock.calls[0][0].text).toContain("Freight is quoted and billed separately");
  });

  it("sends the branded HTML with the logo attached inline", async () => {
    await getMailer().orderPaid(ORDER);
    for (const [message] of send.mock.calls) {
      expect(message.html).toContain("cid:bt-engine-lab-logo");
      expect(message.attachments).toEqual([
        expect.objectContaining({ contentId: "bt-engine-lab-logo", contentType: "image/png" }),
      ]);
      expect(message.attachments[0].content.length).toBeGreaterThan(1000);
    }
  });

  it("uses a stable idempotency key per order, status and recipient so a retry cannot send twice", async () => {
    await getMailer().orderPaid(ORDER);
    await getMailer().orderPaid(ORDER);
    const keys = send.mock.calls.map(([, options]) => options?.idempotencyKey);
    expect(keys[0]).toBe(keys[2]);
    expect(keys[1]).toBe(keys[3]);
    expect(keys[0]).not.toBe(keys[1]);
  });

  it("skips quietly when email is not configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    await expect(getMailer().orderPaid(ORDER)).resolves.toBeUndefined();
    expect(send).not.toHaveBeenCalled();
  });

  it("reports a failed send so the caller can retry, and still tries the other recipient", async () => {
    send.mockResolvedValueOnce({ data: null, error: { message: "invalid recipient" } });
    await expect(getMailer().orderPaid(ORDER)).rejects.toThrow(/order email/i);
    expect(send).toHaveBeenCalledTimes(2);
  });
});

describe("getMailer().splitNeedsAttention", () => {
  const SPLIT: SplitRecord = {
    id: "split_abc",
    items: [{ sku: "BTE-CLT-INC-0002", name: "Incubator <SCO2W>", quantity: 1, unitAmount: 418800 }],
    subtotal: 418800,
    firstCardCents: 250000,
    hasFreight: false,
    status: "first_held",
    stripeCustomerId: "cus_1",
    part1SessionId: "cs_1",
    part1PaymentId: "pi_first",
    part2SessionId: "cs_2",
    part2PaymentId: "pi_second",
    part2Url: null,
    heldAt: new Date(0),
    alertedAt: null,
    payments: [],
    createdAt: new Date(0),
    updatedAt: new Date(0),
  };

  beforeEach(() => {
    send.mockReset().mockResolvedValue({ data: { id: "email_1" }, error: null });
    vi.stubEnv("RESEND_API_KEY", "test-key");
    vi.stubEnv("ORDER_FROM_EMAIL", "orders@store.test");
    vi.stubEnv("SALES_EMAIL", "sales@store.test");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => vi.unstubAllEnvs());

  it("tells the sales inbox, and nobody else, which payments to look at and why", async () => {
    await getMailer().splitNeedsAttention(SPLIT, "One card has been charged and the other has not: card <declined>");
    expect(send).toHaveBeenCalledTimes(1);
    const [message, options] = send.mock.calls[0];
    expect(message.to).toBe("sales@store.test");
    expect(message.subject).toMatch(/^Action needed: split payment/);
    for (const part of ["pi_first", "pi_second", "cus_1", "One card has been charged and the other has not", "$4,188.00"]) {
      expect(message.text).toContain(part);
      expect(message.html).toContain(part);
    }
    expect(message.html).toContain("card &lt;declined&gt;");
    expect(message.html).not.toContain("<declined>");
    expect(options).toEqual({ idempotencyKey: "split-split_abc-attention" });
  });

  it("skips quietly when email is not configured", async () => {
    vi.stubEnv("SALES_EMAIL", "");
    await expect(getMailer().splitNeedsAttention(SPLIT, "detail")).resolves.toBeUndefined();
    expect(send).not.toHaveBeenCalled();
  });

  it("reports a failed send so the alert is tried again", async () => {
    send.mockResolvedValueOnce({ data: null, error: { message: "nope" } });
    await expect(getMailer().splitNeedsAttention(SPLIT, "detail")).rejects.toThrow();
  });
});
