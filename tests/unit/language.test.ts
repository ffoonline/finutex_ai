import { test } from "node:test";
import assert from "node:assert/strict";
import { detectLanguage, localized, SYSTEM_TEXT } from "../../src/lib/ai/language";

test("detects English", () => {
  assert.equal(detectLanguage("Hello, how much does a website cost?").code, "en");
});

test("detects Dari", () => {
  assert.equal(detectLanguage("سلام، قیمت ساخت ویبسایت چند است؟").code, "fa");
  assert.equal(detectLanguage("من میخواهم کانال یوتیوب خود را مونیتایز کنم").code, "fa");
});

test("detects Pashto", () => {
  assert.equal(detectLanguage("زه غواړم خپل یوټیوب چینل مونیټایز کړم").code, "ps");
  assert.equal(detectLanguage("ستاسو دفتر چېرته دی؟").code, "ps");
});

test("detects romanised Dari", () => {
  assert.equal(detectLanguage("salam chetor hasti, qimat website chand ast?").code, "fa");
});

test("emoji-only is 'other'", () => {
  assert.equal(detectLanguage("👍🙏").code, "other");
});

test("system text is localised with English fallback", () => {
  assert.equal(localized(SYSTEM_TEXT.noInfo, "ps"), SYSTEM_TEXT.noInfo.ps);
  assert.equal(localized(SYSTEM_TEXT.noInfo, "fa"), SYSTEM_TEXT.noInfo.fa);
  assert.equal(localized(SYSTEM_TEXT.noInfo, "other"), SYSTEM_TEXT.noInfo.en);
});
