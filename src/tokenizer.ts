/**
 * Token counting module.
 *
 * Uses a fast word-based approximation by default (words * 1.3).
 * Exact counts don't matter — relative sizes and percentages do.
 * A fast approximate tokenizer is fine for this use case.
 */

/**
 * Approximate token count using word-based heuristic.
 * Splits on whitespace and punctuation boundaries, then applies a 1.3x multiplier
 * to account for subword tokenization (BPE splits common words into 1-2 tokens,
 * but uncommon/technical words into 2-4 tokens; 1.3 is a good middle ground).
 */
export function countTokens(text: string): number {
  if (!text) return 0;

  // Split on whitespace to get word-like chunks
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return 0;

  // Count additional tokens from punctuation and special characters
  // JSON schemas have lots of braces, colons, quotes that each become tokens
  let extraTokens = 0;
  for (const word of words) {
    // Count punctuation clusters that become separate tokens
    const punctuation = word.match(/[{}[\]:,"]/g);
    if (punctuation) {
      extraTokens += punctuation.length * 0.5;
    }
  }

  return Math.ceil(words.length * 1.3 + extraTokens);
}

/**
 * Count tokens in a JSON object by serializing it first.
 */
export function countTokensInJSON(obj: unknown): number {
  const text = JSON.stringify(obj, null, 2);
  return countTokens(text);
}
