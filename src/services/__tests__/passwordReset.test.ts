import { describe, expect, it } from "vitest";

import { requestPasswordReset, redeemPasswordReset, type ResetDependencies, type ResetRecord, type ResetResult, type ResetStore } from "../../../functions-lib/passwordReset";

class MemoryStore implements ResetStore {
  records = new Map<string, ResetRecord>();
  counts = new Map<string, number>();
  get(key: string) { return Promise.resolve(this.records.get(key) ?? null); }
  put(key: string, record: ResetRecord) { this.records.set(key, structuredClone(record)); return Promise.resolve(); }
  delete(key: string) { this.records.delete(key); return Promise.resolve(); }
  increment(key: string) { const value = (this.counts.get(key) ?? 0) + 1; this.counts.set(key, value); return Promise.resolve(value); }
  issue(key: string, record: ResetRecord, now: number) {
    const previous = this.records.get(key);
    if (previous && previous.resendAt > now) return Promise.resolve(false);
    this.records.set(key, structuredClone(record));
    return Promise.resolve(true);
  }
  claim(key: string, hash: string, now: number, maxAttempts: number): Promise<ResetResult> {
    const record = this.records.get(key);
    if (!record || record.used) return Promise.resolve("invalid");
    if (record.expiresAt <= now) { this.records.delete(key); return Promise.resolve("expired"); }
    if (record.attempts >= maxAttempts) return Promise.resolve("attempt-limit");
    if (record.hash !== hash) {
      record.attempts += 1;
      return Promise.resolve(record.attempts >= maxAttempts ? "attempt-limit" : "invalid");
    }
    record.used = true;
    record.hash = "";
    return Promise.resolve("accepted");
  }
}

function fixture() {
  let now = 1_000_000;
  let code = "";
  const store = new MemoryStore();
  const deps: ResetDependencies = {
    store,
    pepper: "test-only-secret-pepper",
    now: () => now,
    random: () => new Uint8Array([0, 0, 0, 42]),
    sendCode: (_to, sent) => { code = sent; return Promise.resolve(); },
    updatePassword: () => Promise.resolve(),
  };
  return { deps, store, code: () => code, advance: (ms: number) => { now += ms; } };
}

const account = { email: "admin@example.com", configuredEmail: "admin@example.com", ipKey: "test-ip" };

describe("password reset OTP", () => {
  it("stores only a peppered hash, accepts once, and rejects reuse", async () => {
    const f = fixture();
    await requestPasswordReset(f.deps, account);
    const record = f.store.records.get("admin-password-reset:admin@example.com");
    expect(record?.hash).not.toBe(f.code());
    expect(record?.hash).toMatch(/^[a-f0-9]{64}$/);
    expect(await redeemPasswordReset(f.deps, { ...account, code: f.code(), password: "newpass1" })).toBe("accepted");
    expect(await redeemPasswordReset(f.deps, { ...account, code: f.code(), password: "newpass1" })).toBe("invalid");
  });

  it("atomically claims a valid code so concurrent submissions cannot both succeed", async () => {
    const f = fixture();
    await requestPasswordReset(f.deps, account);
    const redeem = () => redeemPasswordReset(f.deps, { ...account, code: f.code(), password: "newpass1" });
    const results = await Promise.all([redeem(), redeem()]);
    expect(results.filter((result) => result === "accepted")).toHaveLength(1);
    expect(results.filter((result) => result === "invalid")).toHaveLength(1);
  });

  it("rejects expired codes", async () => {
    const f = fixture();
    await requestPasswordReset(f.deps, account);
    f.advance(10 * 60 * 1000);
    expect(await redeemPasswordReset(f.deps, { ...account, code: f.code(), password: "newpass1" })).toBe("expired");
  });

  it("limits incorrect attempts", async () => {
    const f = fixture();
    await requestPasswordReset(f.deps, account);
    for (let attempt = 0; attempt < 4; attempt += 1) {
      expect(await redeemPasswordReset(f.deps, { ...account, code: "000000", password: "newpass1" })).toBe("invalid");
    }
    expect(await redeemPasswordReset(f.deps, { ...account, code: "000000", password: "newpass1" })).toBe("attempt-limit");
    expect(await redeemPasswordReset(f.deps, { ...account, code: f.code(), password: "newpass1" })).toBe("attempt-limit");
  });

  it("enforces resend cooldown and request rate limits", async () => {
    const f = fixture();
    expect(await requestPasswordReset(f.deps, account)).toBe("accepted");
    expect(await requestPasswordReset(f.deps, account)).toBe("cooldown");
    f.advance(61_000);
    for (let i = 0; i < 3; i += 1) await requestPasswordReset(f.deps, account);
    expect(await requestPasswordReset(f.deps, account)).toBe("rate-limited");
  });

  it("does not email an arbitrary requested address", async () => {
    const f = fixture();
    let deliveredTo = "";
    f.deps.sendCode = (to) => { deliveredTo = to; return Promise.resolve(); };
    expect(await requestPasswordReset(f.deps, { ...account, email: "visitor@example.com" })).toBe("accepted");
    expect(deliveredTo).toBe("");
  });
});
