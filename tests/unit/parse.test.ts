import { test } from "node:test";
import assert from "node:assert/strict";
import { parseTelegramUpdate, parseWhatsAppPayload } from "../../src/lib/channels/parse";

const tgBase = { update_id: 1001, message: { message_id: 7, date: 1700000000, chat: { id: 555, type: "private" }, from: { id: 555, first_name: "Ahmad", username: "ahmad_k", language_code: "fa" } } };

test("telegram text message", () => {
  const event = parseTelegramUpdate({ ...tgBase, message: { ...tgBase.message, text: "  Salam  " } });
  assert.ok(!("ignore" in event));
  if ("ignore" in event) return;
  assert.equal(event.eventKey, "update:1001");
  assert.equal(event.chatId, "555");
  assert.equal(event.messageId, "7");
  assert.equal(event.kind, "text");
  assert.equal(event.text, "Salam");
  assert.equal(event.customerHandle, "@ahmad_k");
  assert.equal(event.languageCode, "fa");
});

test("telegram /start is a command", () => {
  const event = parseTelegramUpdate({ ...tgBase, message: { ...tgBase.message, text: "/start" } });
  assert.ok(!("ignore" in event) && event.kind === "command");
});

test("telegram photo is unsupported but kept", () => {
  const event = parseTelegramUpdate({ ...tgBase, message: { ...tgBase.message, photo: [{}], caption: "my channel" } });
  assert.ok(!("ignore" in event) && event.kind === "unsupported" && event.text === "[photo] my channel");
});

test("telegram groups, bots and edits are ignored", () => {
  assert.deepEqual(parseTelegramUpdate({ ...tgBase, message: { ...tgBase.message, chat: { id: -1, type: "group" }, text: "hi" } }), { ignore: "non_private_chat" });
  assert.deepEqual(parseTelegramUpdate({ ...tgBase, message: { ...tgBase.message, from: { id: 1, is_bot: true }, text: "hi" } }), { ignore: "from_bot" });
  assert.deepEqual(parseTelegramUpdate({ update_id: 5, edited_message: {} }), { ignore: "not_a_new_message" });
});

const wa = (value: Record<string, unknown>, object = "whatsapp_business_account") => ({
  object,
  entry: [{ id: "WABA", changes: [{ field: "messages", value: { messaging_product: "whatsapp", metadata: { phone_number_id: "PNID" }, ...value } }] }],
});

test("whatsapp text, interactive and media messages", () => {
  const { messages } = parseWhatsAppPayload(
    wa({
      contacts: [{ wa_id: "93700000000", profile: { name: "Sara" } }],
      messages: [
        { from: "93700000000", id: "wamid.A", timestamp: "1700000000", type: "text", text: { body: "قیمت؟" } },
        { from: "93700000000", id: "wamid.B", timestamp: "1700000001", type: "interactive", interactive: { type: "button_reply", button_reply: { title: "Pricing" } } },
        { from: "93700000000", id: "wamid.C", timestamp: "1700000002", type: "audio" },
        { from: "93700000000", id: "wamid.D", timestamp: "1700000003", type: "reaction" },
      ],
    }),
    "PNID",
  );
  assert.equal(messages.length, 3);
  assert.equal(messages[0].text, "قیمت؟");
  assert.equal(messages[0].customerName, "Sara");
  assert.equal(messages[0].customerHandle, "+93700000000");
  assert.equal(messages[0].eventKey, "msg:wamid.A");
  assert.equal(messages[1].text, "Pricing");
  assert.equal(messages[2].kind, "unsupported");
});

test("whatsapp statuses", () => {
  const { statuses } = parseWhatsAppPayload(
    wa({ statuses: [{ id: "wamid.X", status: "delivered", recipient_id: "937" }, { id: "wamid.Y", status: "failed", errors: [{ code: 131047, title: "Re-engagement message" }] }] }),
    "PNID",
  );
  assert.deepEqual(statuses.map((s) => s.status), ["delivered", "failed"]);
  assert.equal(statuses[1].error, "131047 Re-engagement message");
});

test("whatsapp ignores other objects and other phone numbers", () => {
  assert.equal(parseWhatsAppPayload(wa({ messages: [{ from: "1", id: "x", timestamp: "1", type: "text", text: { body: "hi" } }] }, "page")).messages.length, 0);
  assert.equal(parseWhatsAppPayload(wa({ messages: [{ from: "1", id: "x", timestamp: "1", type: "text", text: { body: "hi" } }] }), "OTHER").messages.length, 0);
});
