import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/quote/route";

const valid = {
  firstName: "Ada",
  lastName: "Byron",
  email: "ada@lab.test",
  organization: "Byron Lab",
  products: "CO2 incubator",
};

function post(body: unknown): Request {
  return new Request("https://shop.test/api/quote", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/quote", () => {
  const forward = vi.fn(async () => new Response("ok"));

  beforeEach(() => {
    forward.mockClear();
    vi.stubGlobal("fetch", forward);
    vi.stubEnv("QUOTE_WEBHOOK_URL", "https://hooks.test/quote");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  const forwarded = () => JSON.parse(String((forward.mock.calls[0] as unknown as [string, RequestInit])[1].body));

  it("forwards a financing request so the owner can see it was asked for", async () => {
    const res = await POST(post({ ...valid, financing: true }));
    expect(res.status).toBe(200);
    expect(forwarded()).toMatchObject({ ...valid, financing: true, financingRequested: "Yes" });
  });

  it("says no financing was requested when the box is left unticked", async () => {
    await POST(post(valid));
    expect(forwarded()).toMatchObject({ financing: false, financingRequested: "No" });
  });

  it("rejects a financing value that is not true or false", async () => {
    const res = await POST(post({ ...valid, financing: "yes please" }));
    expect(res.status).toBe(400);
    expect(forward).not.toHaveBeenCalled();
  });
});
