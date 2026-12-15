import { describe, expect, it } from "vitest";
import { checkBasicAuth } from "@/lib/server/admin-auth";

const basic = (user: string, password: string) => `Basic ${Buffer.from(`${user}:${password}`).toString("base64")}`;

describe("checkBasicAuth", () => {
  it("is disabled when the admin user or password is not configured", () => {
    expect(checkBasicAuth(basic("admin", "pw"), undefined, undefined)).toBe("disabled");
    expect(checkBasicAuth(basic("admin", "pw"), "admin", undefined)).toBe("disabled");
    expect(checkBasicAuth(basic("admin", "pw"), undefined, "pw")).toBe("disabled");
    expect(checkBasicAuth(basic("", ""), "", "")).toBe("disabled");
    expect(checkBasicAuth(basic("admin", " "), "admin", " ")).toBe("disabled");
  });

  it("accepts the configured user and password", () => {
    expect(checkBasicAuth(basic("admin", "correct horse"), "admin", "correct horse")).toBe("ok");
  });

  it("accepts a password that contains a colon", () => {
    expect(checkBasicAuth(basic("admin", "a:b:c"), "admin", "a:b:c")).toBe("ok");
  });

  it("accepts the scheme in any letter case", () => {
    const header = basic("admin", "pw").replace("Basic", "basic");
    expect(checkBasicAuth(header, "admin", "pw")).toBe("ok");
  });

  it("rejects a missing or malformed header", () => {
    expect(checkBasicAuth(null, "admin", "pw")).toBe("unauthorized");
    expect(checkBasicAuth("", "admin", "pw")).toBe("unauthorized");
    expect(checkBasicAuth("Bearer abc", "admin", "pw")).toBe("unauthorized");
    expect(checkBasicAuth("Basic", "admin", "pw")).toBe("unauthorized");
    expect(checkBasicAuth("Basic !!!not-base64!!!", "admin", "pw")).toBe("unauthorized");
    expect(checkBasicAuth(`Basic ${Buffer.from("no-colon").toString("base64")}`, "admin", "pw")).toBe("unauthorized");
  });

  it("rejects a wrong user or password", () => {
    expect(checkBasicAuth(basic("admin", "wrong"), "admin", "pw")).toBe("unauthorized");
    expect(checkBasicAuth(basic("root", "pw"), "admin", "pw")).toBe("unauthorized");
  });

  it("rejects a prefix or extension of the password", () => {
    expect(checkBasicAuth(basic("admin", "p"), "admin", "pw")).toBe("unauthorized");
    expect(checkBasicAuth(basic("admin", "pwx"), "admin", "pw")).toBe("unauthorized");
    expect(checkBasicAuth(basic("admin", ""), "admin", "pw")).toBe("unauthorized");
  });
});
