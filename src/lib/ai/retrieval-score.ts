/** Pure ranking helpers for knowledge retrieval (unit-tested). */

const STOPWORDS = new Set([
  // English
  "a", "an", "the", "is", "are", "was", "were", "be", "to", "of", "and", "or", "in", "on", "for", "with", "at", "by", "it", "this",
  "that", "i", "you", "we", "me", "my", "your", "our", "do", "does", "did", "can", "could", "would", "should", "will", "how", "what",
  "when", "where", "which", "who", "why", "please", "hi", "hello", "thanks", "thank", "about", "there", "have", "has", "get", "want",
  // Dari
  "و", "در", "به", "از", "که", "را", "با", "این", "آن", "است", "من", "شما", "ما", "هم", "یا", "برای", "چی", "چه", "می", "را", "هست",
  "سلام", "لطفا", "لطفاً", "تشکر", "یک", "کنید", "دارید", "میخواهم", "خواهم",
  // Pashto
  "د", "په", "او", "چې", "ته", "دا", "هغه", "زه", "تاسو", "موږ", "یو", "ده", "دی", "دي", "کې", "سره", "له", "څه", "مننه", "مهرباني",
]);

export function queryTerms(text: string, max = 12): string[] {
  const tokens = text
    .normalize("NFC")
    .replace(/‌/g, " ")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((token) => token.length >= 2 && !STOPWORDS.has(token));
  return [...new Set(tokens)].slice(0, max);
}

/** Builds a safe OR-query for to_tsquery('simple', …). Tokens contain only letters/digits. */
export function toTsQuery(terms: string[]): string | null {
  if (!terms.length) return null;
  return terms.map((term) => (term.length >= 3 ? `${term}:*` : term)).join(" | ");
}

export function cosine(a: number[], b: number[]): number {
  if (!a.length || a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}

export type Candidate = {
  id: string;
  lexical: number;
  trigram: number;
  semantic: number | null;
  pinned: boolean;
  priority: number;
};

export type Ranked = Candidate & { score: number };

/**
 * Hybrid score: semantic similarity (multilingual embeddings) + full-text rank + trigram
 * similarity, with small boosts for priority. Returns the best `limit` relevant entries.
 */
export function rankCandidates(candidates: Candidate[], limit = 6): Ranked[] {
  const maxLexical = Math.max(0, ...candidates.map((c) => c.lexical));
  const hasSemantic = candidates.some((c) => c.semantic !== null);
  const ranked = candidates.map((c) => {
    const lexical = maxLexical > 0 ? c.lexical / maxLexical : 0;
    const semantic = c.semantic === null ? 0 : Math.max(0, Math.min(1, (c.semantic - 0.15) / 0.45));
    const base = hasSemantic ? 0.6 * semantic + 0.28 * lexical + 0.12 * c.trigram : 0.75 * lexical + 0.25 * c.trigram;
    return { ...c, score: base + Math.min(10, Math.max(0, c.priority)) * 0.005 };
  });
  return ranked
    .filter((c) => c.score >= 0.12 && (c.lexical > 0 || (c.semantic ?? 0) >= 0.25 || c.trigram >= 0.2))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
