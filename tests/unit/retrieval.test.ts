import { test } from "node:test";
import assert from "node:assert/strict";
import { cosine, queryTerms, rankCandidates, toTsQuery } from "../../src/lib/ai/retrieval-score";
import { parseModelReply } from "../../src/lib/ai/prompt";

test("query terms drop stopwords and punctuation, keep Dari/Pashto words", () => {
  assert.deepEqual(queryTerms("What is the price of the YouTube Pro package?"), ["price", "youtube", "pro", "package"]);
  assert.deepEqual(queryTerms("قیمت پکیج یوتیوب چند است؟"), ["قیمت", "پکیج", "یوتیوب", "چند"]);
});

test("tsquery is a safe OR query", () => {
  assert.equal(toTsQuery(["price", "ai"]), "price:* | ai");
  assert.equal(toTsQuery([]), null);
  // Terms are letters/digits only, so tsquery operators cannot be injected.
  assert.deepEqual(queryTerms("a & b | !c :* 'x'"), []);
});

test("cosine similarity", () => {
  assert.equal(cosine([1, 0], [1, 0]), 1);
  assert.equal(cosine([1, 0], [0, 1]), 0);
  assert.equal(cosine([], []), 0);
});

test("ranking prefers semantic + lexical matches and drops noise", () => {
  const ranked = rankCandidates([
    { id: "pro", lexical: 0.4, trigram: 0.3, semantic: 0.62, pinned: false, priority: 0 },
    { id: "max", lexical: 0.2, trigram: 0.2, semantic: 0.5, pinned: false, priority: 0 },
    { id: "llc", lexical: 0, trigram: 0.05, semantic: 0.12, pinned: false, priority: 0 },
  ]);
  assert.deepEqual(ranked.map((r) => r.id), ["pro", "max"]);
});

test("ranking works without embeddings", () => {
  const ranked = rankCandidates([
    { id: "a", lexical: 0.1, trigram: 0.1, semantic: null, pinned: false, priority: 0 },
    { id: "b", lexical: 0.5, trigram: 0.2, semantic: null, pinned: false, priority: 0 },
    { id: "c", lexical: 0, trigram: 0.02, semantic: null, pinned: false, priority: 5 },
  ]);
  assert.deepEqual(ranked.map((r) => r.id), ["b", "a"]);
});

test("model reply parsing is defensive", () => {
  const r = parseModelReply(JSON.stringify({ reply: " Hi ", language: "xx", intent: 5, needs_human: "yes", escalation_reason: "none", confidence: 7, knowledge_ids_used: ["a", 1] }));
  assert.equal(r.reply, "Hi");
  assert.equal(r.language, "other");
  assert.equal(r.intent, "other");
  assert.equal(r.needs_human, true);
  assert.equal(r.confidence, 1);
  assert.deepEqual(r.knowledge_ids_used, ["a"]);
  assert.throws(() => parseModelReply("{}"));
});
