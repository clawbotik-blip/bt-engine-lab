import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  stripe: null as null | { checkout: { sessions: { retrieve: ReturnType<typeof vi.fn> } } },
  db: null as null | object,
  ensure: vi.fn(),
  get: vi.fn(),
}));

vi.mock("@/lib/server/stripe", () => ({ getStripe: () => mocks.stripe }));
vi.mock("@/lib/server/db", () => ({ getDb: () => mocks.db }));
vi.mock("@/lib/server/split-store", () => ({ prismaSplitStore: () => ({ get: mocks.get }) }));
vi.mock("@/lib/server/split-flow", () => ({ ensureSecondSession: mocks.ensure }));

import { GET } from "@/app/checkout/split/continue/route";

const SESSION_ID = "cs_test_a1B2c3D4e5F6";

function get(sessionId?: string): Request {
  const query = sessionId === undefined ? "" : `?session_id=${encodeURIComponent(sessionId)}`;
  return new Request(`https://shop.test/checkout/split/continue${query}`);
}

function location(response: Response): string {
  return response.headers.get("location") ?? "";
}

describe("GET /checkout/split/continue", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://shop.test");
    mocks.stripe = {
      checkout: {
        sessions: { retrieve: vi.fn().mockResolvedValue({ id: SESSION_ID, metadata: { split: "split_1", part: "1" } }) },
      },
    };
    mocks.db = {};
    mocks.ensure.mockReset().mockResolvedValue({ url: "https://checkout.stripe.test/c/part2" });
    mocks.get.mockReset().mockResolvedValue({ id: "split_1", status: "first_held", part2SessionId: null });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("sends the buyer on to payment 2 of 2", async () => {
    const response = await GET(get(SESSION_ID));
    expect(response.status).toBe(303);
    expect(location(response)).toBe("https://checkout.stripe.test/c/part2");
    expect(mocks.stripe!.checkout.sessions.retrieve).toHaveBeenCalledWith(SESSION_ID);
  });

  it.each([undefined, "", "not-a-session", "cs_x", "cs_test_../../etc"])(
    "sends a visitor with the session id %j back to the cancelled page without asking Stripe",
    async (id) => {
      const response = await GET(get(id));
      expect(response.status).toBe(303);
      expect(location(response)).toBe("https://shop.test/checkout/cancel");
      expect(mocks.stripe!.checkout.sessions.retrieve).not.toHaveBeenCalled();
    },
  );

  it("sends a session that is not a held first payment to the cancelled page", async () => {
    mocks.ensure.mockResolvedValue(null);
    mocks.get.mockResolvedValue({ id: "split_1", status: "cancelled", part2SessionId: null });
    const response = await GET(get(SESSION_ID));
    expect(location(response)).toBe("https://shop.test/checkout/cancel");
  });

  it("sends an ordinary order's session to the cancelled page", async () => {
    mocks.stripe!.checkout.sessions.retrieve.mockResolvedValue({ id: SESSION_ID, metadata: { cart: "A:1" } });
    mocks.ensure.mockResolvedValue(null);
    const response = await GET(get(SESSION_ID));
    expect(location(response)).toBe("https://shop.test/checkout/cancel");
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it("shows the confirmation when the order is already paid", async () => {
    mocks.ensure.mockResolvedValue(null);
    mocks.get.mockResolvedValue({ id: "split_1", status: "paid", part2SessionId: "cs_test_part2abcdef" });
    const response = await GET(get(SESSION_ID));
    expect(location(response)).toBe("https://shop.test/checkout/success?session_id=cs_test_part2abcdef");
  });

  it("sends the buyer to the split's own page, not an error, when Stripe fails while opening payment 2", async () => {
    mocks.ensure.mockRejectedValue(new Error("stripe down"));
    const response = await GET(get(SESSION_ID));
    expect(response.status).toBe(303);
    expect(location(response)).toBe("https://shop.test/checkout/split/split_1");
  });

  it("sends the buyer to the cancelled page when the session cannot be read at all", async () => {
    mocks.stripe!.checkout.sessions.retrieve.mockRejectedValue(new Error("No such session"));
    const response = await GET(get(SESSION_ID));
    expect(location(response)).toBe("https://shop.test/checkout/cancel");
  });

  it.each([
    ["Stripe", () => (mocks.stripe = null)],
    ["the database", () => (mocks.db = null)],
  ])("sends the buyer to the cancelled page when %s is not configured", async (_name, unset) => {
    unset();
    const response = await GET(get(SESSION_ID));
    expect(location(response)).toBe("https://shop.test/checkout/cancel");
  });
});
