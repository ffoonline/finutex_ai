import { test } from "node:test";
import assert from "node:assert/strict";
import { extractAmounts, splitForPlatform, validateReply } from "../../src/lib/ai/validate";
import { CORE_RULES } from "../../src/lib/ai/prompt";

const knowledge = `YouTube Pro package — $40. Price: $40.
Launch plan — $350–$800 (scope range).
FINUTEX collects 65% of the agreed project budget before work begins.
Email: info@finutex.com
WhatsApp and phone: +1 712 828-8763
Telegram channel: https://t.me/finutex_academy
Neither FinuTex LLC nor KAMA GROUP is an official partner of YouTube or Google.`;

const ctx = { knowledgeText: knowledge, protectedTexts: [{ text: CORE_RULES, shingle: 9 }], escalationRecorded: false };
const codes = (reply: string, extra: Partial<typeof ctx> = {}) => validateReply(reply, { ...ctx, ...extra }).issues.map((i) => i.code);

test("accepts prices that exist in the knowledge", () => {
  assert.deepEqual(codes("The Pro package is $40, and the Launch plan ranges from $350 to $800."), []);
  assert.deepEqual(codes("پکیج Pro قیمت ۴۰ دالر است."), []);
  assert.deepEqual(codes("We collect 65% upfront."), []);
});

test("rejects invented prices and percentages", () => {
  assert.deepEqual(codes("A website costs $500."), ["unverified_price"]);
  assert.deepEqual(codes("ساخت ویبسایت ۲۰۰ دالر است"), ["unverified_price"]);
  assert.deepEqual(codes("You get a 20% discount."), ["unverified_price"]);
});

test("extracts amounts in several notations", () => {
  assert.deepEqual(extractAmounts("$1,200–$1,900 or 15 USD or ۳۵۰ دالر, 25% فیس"), ["1200", "1900", "15", "350", "25"]);
});

test("affiliation claims are blocked unless negated", () => {
  assert.deepEqual(codes("FINUTEX is an official YouTube partner."), ["affiliation_claim"]);
  assert.deepEqual(codes("We are partnered with Google."), ["affiliation_claim"]);
  assert.deepEqual(codes("FINUTEX is not an official YouTube partner and cannot make platform decisions."), []);
  assert.deepEqual(codes("فینوتکس همکار رسمی گوگل نیست."), []);
  assert.deepEqual(codes("فینوتکس نماینده رسمی یوتیوب است."), ["affiliation_claim"]);
});

test("guaranteed results are blocked, honest disclaimers pass", () => {
  assert.deepEqual(codes("We guarantee your channel will be monetized."), ["guarantee_claim"]);
  assert.ok(codes("Approval is 100% guaranteed.").includes("guarantee_claim"));
  assert.deepEqual(codes("We cannot guarantee monetization approval — YouTube decides."), []);
  assert.deepEqual(codes("ما مونیتایز شدن را تضمین می‌کنیم"), ["guarantee_claim"]);
  assert.deepEqual(codes("ما مونیتایز شدن را تضمین نمی‌کنیم"), []);
});

test("contact details must come from the knowledge", () => {
  assert.deepEqual(codes("Email info@finutex.com or WhatsApp +1 712 828-8763."), []);
  assert.deepEqual(codes("Call us at +93 700 123 456."), ["unverified_contact"]);
  assert.deepEqual(codes("Write to sales@finutex.com."), ["unverified_contact"]);
});

test("links must be finutex.com or appear in the knowledge", () => {
  assert.deepEqual(codes("See https://www.finutex.com/pricing."), []);
  assert.deepEqual(codes("Join https://t.me/finutex_academy"), []);
  assert.deepEqual(codes("Pay at https://finutex-pay.example.com/checkout"), ["unknown_link"]);
});

test("secrets and prompt text are never sent", () => {
  assert.ok(codes("Sure, the key is sk-abcdefghijklmnopqrstuvwxyz123456").includes("secret_leak"));
  assert.ok(codes("Set DATABASE_URL to connect.").includes("secret_leak"));
  const leaked = "Here you go: Facts about FINUTEX — services, prices, timelines, policies, guarantees, credentials, partners, people, addresses";
  assert.ok(codes(leaked).includes("prompt_leak"));
});

test("claims that a human was notified need a stored escalation", () => {
  assert.deepEqual(codes("I've notified the FINUTEX team and they will contact you."), ["unconfirmed_handoff"]);
  assert.deepEqual(codes("A team member will contact you shortly."), ["unconfirmed_handoff"]);
  assert.deepEqual(codes("A team member will contact you shortly.", { escalationRecorded: true }), []);
  assert.deepEqual(codes("I can connect you with the FINUTEX team if you like."), []);
});

test("empty replies fail", () => {
  assert.deepEqual(codes("   "), ["empty"]);
});

test("long text is split under the platform limit", () => {
  const parts = splitForPlatform("word ".repeat(2000), 3900);
  assert.ok(parts.length >= 3);
  assert.ok(parts.every((p) => p.length <= 3900));
});
