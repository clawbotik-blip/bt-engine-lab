import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  stripe: null as null | object,
  db: null as null | object,
  cancel: vi.fn(),
}));

vi.mock("@/lib/server/stripe", () => ({ getStripe: () => mocks.stripe }));
vi.mock("@/lib/server/db", () => ({ getDb: () => mocks.db }));
vi.mock("@/lib/server/split-store", () => ({ prismaSplitStore: () => ({}) }));
vi.mock("@/lib/server/split-flow", () => ({ cancelSplit: mocks.cancel }));

import { POST } from "@/app/api/checkout/split/cancel/route";

function post(body: unknown): Request {
  return new Request("https://shop.test/api/checkout/split/cancel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/checkout/split/cancel", () => {
  beforeEach(() => {
    mocks.stripe = {};
    mocks.db = {};
    mocks.cancel.mockReset().mockResolvedValue(true);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("cancels the split and says so", async () => {
    const response = await POST(post({ id: "cmxqlfp3p0000jq084v24s0fd" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ cancelled: true });
    expect(mocks.cancel.mock.calls[0][0]).toBe("cmxqlfp3p0000jq084v24s0fd");
  });

  it("says when it is too late to cancel because the order went through", async () => {
    mocks.cancel.mockResolvedValue(false);
    const response = await POST(post({ id: "cmxqlfp3p0000jq084v24s0fd" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ cancelled: false });
  });

  it.each([
    ["no id", {}],
    ["an id that is not text", { id: 5 }],
    ["an empty id", { id: "" }],
    ["an id with characters no split id has", { id: "../../etc" }],
    ["an extra field", { id: "cmxqlfp3p0000jq084v24s0fd", status: "paid" }],
    ["a body that is not JSON", "nope"],
  ])("rejects %s", async (_name, body) => {
    const response = await POST(post(body));
    expect(response.status).toBe(400);
    expect(mocks.cancel).not.toHaveBeenCalled();
  });

  it.each([
    ["Stripe", () => (mocks.stripe = null)],
    ["the database", () => (mocks.db = null)],
  ])("answers 503 when %s is not configured", async (_name, unset) => {
    unset();
    const response = await POST(post({ id: "cmxqlfp3p0000jq084v24s0fd" }));
    expect(response.status).toBe(503);
  });

  it("answers 502 without details when Stripe fails, so the buyer can try again", async () => {
    mocks.cancel.mockRejectedValue(new Error("secret detail"));
    const response = await POST(post({ id: "cmxqlfp3p0000jq084v24s0fd" }));
    expect(response.status).toBe(502);
    expect(JSON.stringify(await response.json())).not.toContain("secret detail");
  });
});
