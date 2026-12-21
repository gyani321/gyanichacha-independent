import { it, expect } from "vitest";
import { approved, languages } from "../../src/config/indexing";
import { readEnvelope, safeOrigin, FixedWindowRateLimiter } from "../../src/server/backend-guard";
const req = (body: string, headers: Record<string, string> = {}) =>
  new Request("https://example.test/", {
    method: "POST",
    body,
    headers: { "content-type": "application/json", ...headers },
  });
it("requires explicit production indexing and localized canonical paths", () => {
  const gate = {
    NEXT_PUBLIC_APP_ENV: "production",
    GYANICHACHA_PUBLIC_INDEXING: "approved",
    NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "false",
  };
  expect(approved(gate)).toBe(true);
  expect(approved({ ...gate, NEXT_PUBLIC_APP_ENV: "staging" })).toBe(false);
  expect(approved({})).toBe(false);
  expect(languages("/privacy").hi).toMatch(/hi\/privacy$/);
});
it("bounds unknown-length UTF-8 envelopes and refuses malformed requests", async () => {
  await expect(
    readEnvelope(req(JSON.stringify({ data: { text: "अ".repeat(340000) } }))),
  ).rejects.toThrow("size");
  await expect(readEnvelope(req('{"data":{},"auth":{}}'))).rejects.toThrow("shape");
  await expect(readEnvelope(req("{}", { "content-type": "text/plain" }))).rejects.toThrow("media");
  expect(await readEnvelope(req('{"data":{"text":"हिंदी"}}'))).toEqual({ text: "हिंदी" });
});
it("rejects cross-site and malformed origins", () => {
  for (const origin of ["null", "https://other.test", "https://example.test.evil"])
    expect(safeOrigin(req("{}", { origin }))).toBe(false);
  expect(safeOrigin(req("{}", { origin: "https://example.test" }))).toBe(true);
  expect(safeOrigin(req("{}", { "sec-fetch-site": "cross-site" }))).toBe(false);
});
it("caps distinct keys and expires the whole window", () => {
  let now = 1;
  const limiter = new FixedWindowRateLimiter(2, () => now);
  for (let i = 0; i < 4096; i++) expect(limiter.check(String(i))).toBe(true);
  expect(limiter.check("extra")).toBe(false);
  now += 60000;
  expect(limiter.check("extra")).toBe(true);
});
