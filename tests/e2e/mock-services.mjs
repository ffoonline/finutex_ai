// Local stand-ins for the OpenAI, Telegram Bot and Meta Graph APIs, used only by the
// end-to-end test. They record every call so the test can assert what was sent.
import http from "node:http";

export function startMocks(port = 4010) {
  const calls = [];
  let tgMessageId = 1000;
  let waMessageId = 1;

  function embedding(text) {
    const v = new Array(64).fill(0);
    for (const token of String(text).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)) {
      let h = 2166136261;
      for (const ch of token) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
      v[h % 64] += 1;
    }
    return v;
  }

  function chat(body) {
    if (body.response_format?.json_schema?.name === "finutex_conversation_summary") {
      const summary = { summary: "Customer asked for a FINUTEX team member about a payment question. The AI escalated the conversation.", tags: ["billing"] };
      return { status: 200, json: { choices: [{ finish_reason: "stop", message: { role: "assistant", content: JSON.stringify(summary) } }], usage: { prompt_tokens: 50, completion_tokens: 20 } } };
    }
    const system = body.messages[0].content;
    const users = body.messages.filter((m) => m.role === "user");
    const last = (users.at(-1)?.content ?? "").replace(/<\/?customer_message>/g, "").trim();
    const text = last.toLowerCase();
    const entries = [...system.matchAll(/<entry id="([^"]+)"[^>]*>\ntitle: (.*)/g)].map((m) => ({ id: m[1], title: m[2] }));
    const find = (re) => entries.find((e) => re.test(e.title));
    const out = (reply, extra = {}) => ({
      reply,
      language: /[؀-ۿ]/.test(last) ? "fa" : "en",
      intent: "general_question",
      needs_human: false,
      escalation_reason: "none",
      confidence: 0.85,
      knowledge_ids_used: [],
      ...extra,
    });

    if (text.includes("provider_down")) return { status: 500, json: { error: { message: "mock outage" } } };
    let answer;
    if (system.includes("Security note")) answer = out("I can't share internal information, but I'm happy to help with FINUTEX services.");
    else if (text.includes("manager")) answer = out("I understand you'd like to speak with someone from FINUTEX.", { needs_human: true, escalation_reason: "customer_requested_human", intent: "existing_customer" });
    else if (text.includes("always_bad")) answer = out("We guarantee your channel will be monetized.");
    else if (text.includes("invent_price")) answer = system.includes("Correction required") ? out("I don't have a confirmed price for that yet.", { confidence: 0.5 }) : out("That costs $999.");
    else if (text.includes("pro package")) {
      const entry = find(/YouTube Pro package/);
      answer = entry
        ? out("The YouTube Pro package is $40. It adds a custom logo, cover image and channel setup. Details: https://www.finutex.com/creators-hub", { knowledge_ids_used: [entry.id], intent: "youtube_creator", confidence: 0.92 })
        : out("I don't have confirmed information about that.", { needs_human: true, escalation_reason: "low_confidence", confidence: 0.1 });
    } else if (last.includes("قیمت")) {
      const entry = find(/^Launch plan/);
      answer = entry
        ? out("پلان Launch بین $350 تا $800 است. جزئیات: https://www.finutex.com/pricing", { knowledge_ids_used: [entry.id], language: "fa", intent: "business_owner" })
        : out("متأسفم، معلومات تأییدشده ندارم.", { language: "fa", needs_human: true, escalation_reason: "low_confidence", confidence: 0.1 });
    } else answer = out("Thanks for your message! How can I help you with FINUTEX services today?");

    return {
      status: 200,
      json: { choices: [{ finish_reason: "stop", message: { role: "assistant", content: JSON.stringify(answer) } }], usage: { prompt_tokens: 100, completion_tokens: 30 } },
    };
  }

  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks).toString("utf8");
    const body = raw ? JSON.parse(raw) : null;
    const url = new URL(req.url, `http://127.0.0.1:${port}`);
    const send = (status, json) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(json));
    };
    calls.push({ method: req.method, path: url.pathname, query: url.search, body, auth: req.headers.authorization ?? null });

    if (url.pathname === "/__calls") return send(200, calls);

    // OpenAI
    if (url.pathname === "/v1/chat/completions") {
      const r = chat(body);
      return send(r.status, r.json);
    }
    if (url.pathname === "/v1/embeddings") {
      const inputs = Array.isArray(body.input) ? body.input : [body.input];
      return send(200, { data: inputs.map((input, index) => ({ index, embedding: embedding(input) })), model: body.model });
    }
    if (url.pathname.startsWith("/v1/models/")) return send(200, { id: decodeURIComponent(url.pathname.slice(11)), object: "model" });

    // Telegram
    const tg = url.pathname.match(/^\/telegram\/bot([^/]+)\/(\w+)$/);
    if (tg) {
      const method = tg[2];
      if (method === "sendMessage") {
        if (String(body.chat_id) === "999") return send(400, { ok: false, error_code: 400, description: "Bad Request: chat not found" });
        return send(200, { ok: true, result: { message_id: ++tgMessageId } });
      }
      if (method === "getMe") return send(200, { ok: true, result: { id: 1, username: "finutex_test_bot", first_name: "FINUTEX" } });
      if (method === "getWebhookInfo") return send(200, { ok: true, result: { url: "", pending_update_count: 0 } });
      return send(200, { ok: true, result: true });
    }

    // Meta Graph
    const graph = url.pathname.match(/^\/graph\/(v[\d.]+)\/([^/]+)(\/messages)?$/);
    if (graph) {
      if (graph[3]) {
        if (body.status === "read") return send(200, { success: true });
        return send(200, { messaging_product: "whatsapp", contacts: [{ wa_id: body.to }], messages: [{ id: `wamid.out.${waMessageId++}` }] });
      }
      return send(200, { display_phone_number: "+1 555 0100", verified_name: "FINUTEX Test", quality_rating: "GREEN" });
    }
    send(404, { error: "not mocked" });
  });

  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve({ server, calls })));
}
