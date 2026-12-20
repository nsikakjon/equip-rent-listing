import { describe, expect, it } from "vitest";
import { createMemoryStore } from "../store/memory";
import { handleMessage } from "../whatsapp/bot";
import { profileFromIdToken } from "./google";
import { issueCode, MAX_ATTEMPTS, MAX_CODES_PER_WINDOW, verifyCode } from "./otp";
import { decodeSession, encodeSession, safeNext } from "./session";

const SECRET = "test-secret-test-secret";

describe("login cookie", () => {
  it("round-trips and rejects tampering or expiry", () => {
    const now = Date.UTC(2026, 11, 20);
    const token = encodeSession({ phone: "2348031234567" }, now, SECRET);
    expect(decodeSession(token, now, SECRET)?.phone).toBe("2348031234567");
    expect(decodeSession(token, now, "another-secret-entirely")).toBeNull();
    const [body, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ phone: "2348000000000", exp: 9e9 })).toString("base64url");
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

describe("WhatsApp login codes", () => {
  const phone = "2348031234567";

  it("accepts the right code once", async () => {
    const store = createMemoryStore();
    const issued = await issueCode(store, phone);
    if (!issued.ok) throw new Error(issued.error);
    expect(issued.code).toMatch(/^\d{6}$/);
    expect(await verifyCode(store, phone, issued.code)).toEqual({ ok: true });
    expect((await verifyCode(store, phone, issued.code)).ok).toBe(false);
  });

  it("locks a code after too many wrong tries", async () => {
    const store = createMemoryStore();
    const issued = await issueCode(store, phone);
    if (!issued.ok) throw new Error(issued.error);
    const wrong = issued.code === "000000" ? "111111" : "000000";
    expect(await verifyCode(store, phone, wrong)).toEqual({ ok: false, error: `That code isn't right. ${MAX_ATTEMPTS - 1} tries left.` });
    for (let i = 1; i < MAX_ATTEMPTS; i++) expect((await verifyCode(store, phone, wrong)).ok).toBe(false);
    expect((await verifyCode(store, phone, issued.code)).ok).toBe(false);
  });

  it("expires codes and limits how many are sent", async () => {
    const store = createMemoryStore();
    const t = Date.now();
    const first = await issueCode(store, phone, t);
    if (!first.ok) throw new Error(first.error);
    expect((await verifyCode(store, phone, first.code, t + 11 * 60_000)).ok).toBe(false);
    for (let i = 1; i < MAX_CODES_PER_WINDOW; i++) expect((await issueCode(store, phone, t)).ok).toBe(true);
    expect((await issueCode(store, phone, t)).ok).toBe(false);
  });

  it("replies with a code when someone sends 'login' to the bot", async () => {
    const store = createMemoryStore();
    const [reply] = await handleMessage({ from: phone, name: "Ade", text: "Login" }, { store, siteUrl: "https://app.primemach.ng" });
    const code = reply.match(/\*(\d{6})\*/)?.[1];
    expect(code).toBeTruthy();
    expect(await verifyCode(store, phone, code as string)).toEqual({ ok: true });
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
