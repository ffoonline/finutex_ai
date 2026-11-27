import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { safeEqual, verifyMetaSignature, verifyTelegramSecret } from "../../src/lib/security/crypto";
import { hashPassword, verifyPassword } from "../../src/lib/auth/password";

test("meta signature verification", () => {
  const body = JSON.stringify({ object: "whatsapp_business_account", entry: [] });
  const sig = `sha256=${createHmac("sha256", "app-secret").update(body).digest("hex")}`;
  assert.equal(verifyMetaSignature(body, sig, "app-secret"), true);
  assert.equal(verifyMetaSignature(body + " ", sig, "app-secret"), false);
  assert.equal(verifyMetaSignature(body, sig, "other-secret"), false);
  assert.equal(verifyMetaSignature(body, null, "app-secret"), false);
  assert.equal(verifyMetaSignature(body, "sha1=abc", "app-secret"), false);
});

test("telegram secret token check", () => {
  assert.equal(verifyTelegramSecret("s3cret", "s3cret"), true);
  assert.equal(verifyTelegramSecret("s3creT", "s3cret"), false);
  assert.equal(verifyTelegramSecret(null, "s3cret"), false);
  assert.equal(verifyTelegramSecret("anything", ""), false);
});

test("safeEqual", () => {
  assert.equal(safeEqual("a", "a"), true);
  assert.equal(safeEqual("a", "ab"), false);
});

test("scrypt password hashing", async () => {
  const hash = await hashPassword("correct horse battery staple");
  assert.match(hash, /^scrypt\$/);
  assert.equal(await verifyPassword("correct horse battery staple", hash), true);
  assert.equal(await verifyPassword("wrong", hash), false);
  assert.equal(await verifyPassword("x", "garbage"), false);
});
