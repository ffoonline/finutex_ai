import { test } from "node:test";
import assert from "node:assert/strict";
import { createVisitorSession, verifyVisitorToken } from "../../src/lib/chat/session";
import { corsHeaders, isAllowedOrigin } from "../../src/lib/chat/cors";

const SECRET = "unit-test-secret-0123456789abcdefghijklmnop";

test("visitor tokens round-trip and bind to one session", () => {
  const { sessionId, token } = createVisitorSession(SECRET);
  assert.match(sessionId, /^web_[a-f0-9]{32}$/);
  assert.deepEqual(verifyVisitorToken(token, SECRET), { sessionId });
});

test("tampered, foreign or malformed tokens are rejected", () => {
  const { token } = createVisitorSession(SECRET);
  const other = createVisitorSession(SECRET);
  const [, issued, sig] = token.split(".");
  assert.equal(verifyVisitorToken(`${other.sessionId}.${issued}.${sig}`, SECRET), null, "signature moved to another session");
  assert.equal(verifyVisitorToken(token, `${SECRET}x`), null, "different secret");
  assert.equal(verifyVisitorToken(token.slice(0, -2) + "AA", SECRET), null, "altered signature");
  assert.equal(verifyVisitorToken("web_123.abc.def", SECRET), null);
  assert.equal(verifyVisitorToken("", SECRET), null);
  assert.equal(verifyVisitorToken(token, "short"), null, "weak secret refused");
});

test("tokens expire after 30 days", () => {
  const now = Date.UTC(2026, 10, 1);
  const { token } = createVisitorSession(SECRET, now);
  assert.ok(verifyVisitorToken(token, SECRET, now + 29 * 86_400_000));
  assert.equal(verifyVisitorToken(token, SECRET, now + 31 * 86_400_000), null);
});

test("CORS allow-list", () => {
  const allowed = ["https://www.finutex.com", "https://finutex.com"];
  const self = ["https://agent.finutex.com"];
  assert.equal(isAllowedOrigin("https://www.finutex.com", allowed, self), true);
  assert.equal(isAllowedOrigin("https://agent.finutex.com", allowed, self), true);
  assert.equal(isAllowedOrigin(null, allowed, self), true, "non-browser / same-origin GET");
  assert.equal(isAllowedOrigin("https://evil.example", allowed, self), false);
  assert.equal(isAllowedOrigin("https://www.finutex.com.evil.example", allowed, self), false);
  assert.equal(isAllowedOrigin("null", allowed, self), false);
  assert.equal(isAllowedOrigin("http://www.finutex.com", allowed, self), false, "scheme must match");
});

test("CORS headers echo only the given origin and never allow credentials", () => {
  const h = corsHeaders("https://www.finutex.com");
  assert.equal(h["Access-Control-Allow-Origin"], "https://www.finutex.com");
  assert.equal(h["Access-Control-Allow-Credentials"], undefined);
  assert.equal(corsHeaders(null)["Access-Control-Allow-Origin"], undefined);
});
