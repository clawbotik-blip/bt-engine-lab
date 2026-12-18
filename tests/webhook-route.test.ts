import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  stripe: null as null | { webhooks: { constructEvent: ReturnType<typeof vi.fn> } },
  db: null as null | object,
  handle: vi.fn(),
  handleSplit: vi.fn(),
}));

vi.mock("@/lib/server/stripe", () => ({ getStripe: () => mocks.stripe }));
vi.mock("@/lib/server/db", () => ({ getDb: () => mocks.db }));
vi.mock("@/lib/server/email", () => ({ getMailer: () => ({}) }));
vi.mock("@/lib/server/orders", () => ({
  handleStripeEvent: mocks.handle,
  prismaOrderStore: () => ({}),
}));

vi.mock("@/lib/server/split-flow", () => ({ handleSplitEvent: mocks.handleSplit }));
vi.mock("@/lib/server/split-store", () => ({ prismaSplitStore: () => ({}) }));

import { POST } from "@/app/api/webhooks/stripe/route";

function post(body = '{"id":"evt_1"}', signature: string | null = "t=1,v1=abc"): Request {
  const headers = new Headers();
  if (signature) headers.set("stripe-signature", signature);
  return new Request("http://localhost:3001/api/webhooks/stripe", { method: "POST", headers, body });
}

describe("POST /api/webhooks/stripe", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_test");
    mocks.stripe = { webhooks: { constructEvent: vi.fn().mockReturnValue({ id: "evt_1", type: "checkout.session.completed" }) } };
    mocks.db = {};
    mocks.handle.mockReset().mockResolvedValue({ handled: true });
    mocks.handleSplit.mockReset().mockResolvedValue({ handled: true });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("verifies the raw body against the signature and handles the event", async () => {
    const response = await POST(post('{"id":"evt_1"}'));
    expect(response.status).toBe(200);
    expect(mocks.stripe!.webhooks.constructEvent).toHaveBeenCalledWith('{"id":"evt_1"}', "t=1,v1=abc", "whsec_test");
    expect(mocks.handle).toHaveBeenCalledTimes(1);
  });

  it("rejects a request with a bad signature", async () => {
    mocks.stripe!.webhooks.constructEvent.mockImplementation(() => {
      throw new Error("No signatures found matching the expected signature");
    });
    const response = await POST(post());
    expect(response.status).toBe(400);
    expect(mocks.handle).not.toHaveBeenCalled();
  });

  it("rejects a request with no signature header", async () => {
    const response = await POST(post("{}", null));
    expect(response.status).toBe(400);
    expect(mocks.handle).not.toHaveBeenCalled();
  });

  it.each([
    ["Stripe is not configured", () => (mocks.stripe = null)],
    ["the webhook secret is not set", () => vi.stubEnv("STRIPE_WEBHOOK_SECRET", "")],
    ["the database is not configured", () => (mocks.db = null)],
  ])("answers 503 so Stripe retries when %s", async (_name, arrange) => {
    arrange();
    const response = await POST(post());
    expect(response.status).toBe(503);
    expect(mocks.handle).not.toHaveBeenCalled();
  });

  it("answers 500 so Stripe retries when handling fails", async () => {
    mocks.handle.mockRejectedValue(new Error("database unavailable"));
    const response = await POST(post());
    expect(response.status).toBe(500);
  });

  it.each(["checkout.session.completed", "checkout.session.expired"])(
    "hands a %s event for a split order to the split handler only",
    async (type) => {
      const event = { id: "evt_s", type, data: { object: { id: "cs_1", metadata: { split: "split_1", part: "2" } } } };
      mocks.stripe!.webhooks.constructEvent.mockReturnValue(event);
      vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://shop.test");
      const response = await POST(post());
      expect(response.status).toBe(200);
      expect(mocks.handleSplit).toHaveBeenCalledTimes(1);
      expect(mocks.handleSplit.mock.calls[0][0]).toBe(event);
      expect(mocks.handleSplit.mock.calls[0][1]).toMatchObject({ siteUrl: "https://shop.test" });
      expect(mocks.handle).not.toHaveBeenCalled();
    },
  );

  it("keeps ordinary orders with the order handler", async () => {
    mocks.stripe!.webhooks.constructEvent.mockReturnValue({
      id: "evt_o",
      type: "checkout.session.completed",
      data: { object: { id: "cs_1", metadata: { cart: "A:1" } } },
    });
    await POST(post());
    expect(mocks.handle).toHaveBeenCalledTimes(1);
    expect(mocks.handleSplit).not.toHaveBeenCalled();
  });

  it("answers 500 so Stripe retries when a split cannot be finished", async () => {
    mocks.stripe!.webhooks.constructEvent.mockReturnValue({
      id: "evt_s",
      type: "checkout.session.completed",
      data: { object: { id: "cs_1", metadata: { split: "split_1", part: "2" } } },
    });
    mocks.handleSplit.mockRejectedValue(new Error("capture failed"));
    const response = await POST(post());
    expect(response.status).toBe(500);
  });
});
