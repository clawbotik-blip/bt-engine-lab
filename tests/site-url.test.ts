import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SITE_URL, requestSiteUrl, resolveSiteUrl } from "@/lib/site-url";

describe("resolveSiteUrl", () => {
  it("uses the configured address, without a trailing slash", () => {
    expect(resolveSiteUrl("https://shop.example.com/")).toBe("https://shop.example.com");
    expect(resolveSiteUrl("  http://localhost:3000  ")).toBe("http://localhost:3000");
  });

  it("falls back to the default when the setting is missing or blank", () => {
    // A blank line copied from .env.example arrives as an empty string, not undefined.
    for (const blank of [undefined, "", "   "]) expect(resolveSiteUrl(blank)).toBe(DEFAULT_SITE_URL);
  });

  it("falls back to the default when the setting is not a web address", () => {
    for (const bad of ["not a url", "shop.example.com", "ftp://shop.example.com"]) {
      expect(resolveSiteUrl(bad), bad).toBe(DEFAULT_SITE_URL);
    }
  });

  it("always returns something new URL() accepts", () => {
    for (const value of [undefined, "", "junk", "https://a.test"]) {
      expect(() => new URL(resolveSiteUrl(value))).not.toThrow();
    }
  });

  it("falls back to the live domain, not the retired one", () => {
    expect(DEFAULT_SITE_URL).toBe("https://www.btenginelab.com");
  });
});

describe("requestSiteUrl", () => {
  it("prefers the configured address, without a trailing slash", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://shop.test/");
    expect(requestSiteUrl(new Request("http://localhost:3000/checkout/split/continue"))).toBe("https://shop.test");
    vi.unstubAllEnvs();
  });

  it("falls back to where the request arrived when none is configured", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(requestSiteUrl(new Request("http://localhost:3000/checkout/split/continue?x=1"))).toBe("http://localhost:3000");
    vi.unstubAllEnvs();
  });
});
