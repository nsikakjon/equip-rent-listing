import { describe, expect, it } from "vitest";
import { profileFromIdToken } from "./google";
import { decodeSession, encodeSession, safeNext } from "./session";

const SECRET = "test-secret-test-secret";

describe("login cookie", () => {
  it("round-trips and rejects tampering or expiry", () => {
    const now = Date.UTC(2026, 11, 20);
    const token = encodeSession({ email: "ade@example.com" }, now, SECRET);
    expect(decodeSession(token, now, SECRET)?.email).toBe("ade@example.com");
    expect(decodeSession(token, now, "another-secret-entirely")).toBeNull();
    const [body, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ email: "eve@example.com", exp: 9e9 })).toString("base64url");
    expect(decodeSession(`${forged}.${sig}`, now, SECRET)).toBeNull();
    expect(decodeSession(`${body}.${sig}`, now + 31 * 86400_000, SECRET)).toBeNull();
  });

  it("only allows same-site next paths", () => {
    expect(safeNext("/owner#photos")).toBe("/owner#photos");
    expect(safeNext("//evil.com")).toBe("/account");
    expect(safeNext("/\\evil.com")).toBe("/account");
    expect(safeNext("https://evil.com")).toBe("/account");
  });
});

describe("Google ID token", () => {
  const token = (claims: Record<string, unknown>) => `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.y`;
  const good = { aud: "cid", iss: "https://accounts.google.com", exp: 9e9, email: "Ade@Example.com", email_verified: true, name: "Ade" };

  it("reads a verified email for our client", () => {
    expect(profileFromIdToken(token(good), "cid")).toEqual({ email: "ade@example.com", name: "Ade" });
  });
  it("rejects other audiences and unverified emails", () => {
    expect(profileFromIdToken(token({ ...good, aud: "other" }), "cid")).toBeNull();
    expect(profileFromIdToken(token({ ...good, email_verified: false }), "cid")).toBeNull();
    expect(profileFromIdToken(token({ ...good, exp: 1 }), "cid")).toBeNull();
  });
});
