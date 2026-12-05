export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from',
  'has', 'have', 'in', 'is', 'it', 'its', 'of', 'on', 'or', 'that',
  'the', 'this', 'to', 'was', 'we', 'were', 'with', 'using', 'via',
  'can', 'our', 'their', 'these', 'those', 'into', 'over', 'between',
]);

export function tokenizeAcademicText(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

export function buildTermFrequencyMap(tokens: string[]): Map<string, number> {
  const tf = new Map<string, number>();
  for (const token of tokens) {
    tf.set(token, (tf.get(token) ?? 0) + 1);
  }
  return tf;
}

export function lexicalCosineScore(query: string, documentText: string): number {
  const queryTokens = tokenizeAcademicText(query);
  const docTokens = tokenizeAcademicText(documentText);
  if (queryTokens.length === 0 || docTokens.length === 0) return 0;

  const qMap = buildTermFrequencyMap(queryTokens);
  const dMap = buildTermFrequencyMap(docTokens);

  let dot = 0;
  let normQ = 0;
  let normD = 0;

  for (const [term, qWeight] of qMap.entries()) {
    normQ += qWeight * qWeight;
    const dWeight = dMap.get(term) ?? 0;
    if (dWeight > 0) {
      dot += qWeight * dWeight;
    } else {
      // Partial prefix match bonus for scholarly stem variants (e.g., "retrieve" / "retrieval")
      for (const [docTerm, docCount] of dMap.entries()) {
        if (
          term.length >= 4 &&
          docTerm.length >= 4 &&
          (docTerm.startsWith(term.slice(0, 5)) || term.startsWith(docTerm.slice(0, 5)))
        ) {
          dot += qWeight * Math.min(docCount, 1) * 0.45;
          break;
        }
      }
    }
  }

  for (const dWeight of dMap.values()) {
    normD += dWeight * dWeight;
  }

  if (normQ === 0 || normD === 0) return 0;
  return Math.min(1, dot / (Math.sqrt(normQ) * Math.sqrt(normD)));
}

export interface RankableDocument {
  id: string;
  title: string;
  abstract: string;
  tags: string[];
  field: string;
  embedding?: number[] | null;
}

export function rankByHybridSimilarity<T extends RankableDocument>(
  query: string,
  documents: T[],
  queryEmbedding?: number[] | null
): Array<{ item: T; score: number }> {
  const trimmed = query.trim();
  if (!trimmed) {
    return documents.map((item) => ({ item, score: 1 }));
  }

  const normalizedQuery = trimmed.toLowerCase();

  return documents
    .map((item) => {
      const combinedText = `${item.title} ${item.title} ${item.tags.join(' ')} ${item.field} ${item.abstract}`;
      const lexical = lexicalCosineScore(trimmed, combinedText);
      const exactTitleBonus = item.title.toLowerCase().includes(normalizedQuery) ? 0.35 : 0;

      let dense = 0;
      if (queryEmbedding && item.embedding && item.embedding.length === queryEmbedding.length) {
        dense = Math.max(0, cosineSimilarity(queryEmbedding, item.embedding));
      }

      const score =
        dense > 0
          ? Math.min(1, dense * 0.65 + lexical * 0.35 + exactTitleBonus)
          : Math.min(1, lexical + exactTitleBonus);

      return { item, score: Number(score.toFixed(4)) };
    })
    .sort((a, b) => b.score - a.score);
}
