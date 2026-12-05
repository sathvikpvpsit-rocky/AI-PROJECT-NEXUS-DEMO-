import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cosineSimilarity,
  lexicalCosineScore,
  rankByHybridSimilarity,
  tokenizeAcademicText,
} from './vectorSearch';

test('cosineSimilarity computes exact geometric similarity', () => {
  assert.equal(cosineSimilarity([1, 0, 0], [1, 0, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.equal(Math.round(cosineSimilarity([1, 1], [1, 0]) * 1000) / 1000, 0.707);
  assert.equal(cosineSimilarity([], [1, 2]), 0);
});

test('tokenizeAcademicText filters stop words and normalizes case', () => {
  const tokens = tokenizeAcademicText('The Retrieval-Augmented Generation for NLP!');
  assert.deepEqual(tokens, ['retrieval', 'augmented', 'generation', 'nlp']);
});

test('rankByHybridSimilarity ranks relevant academic papers first', () => {
  const docs = [
    {
      id: 'climate',
      title: 'Ocean Thermal Stratification in Climate Models',
      abstract: 'Long-term warming intensifies upper ocean stratification across basins.',
      tags: ['Climate', 'Oceanography'],
      field: 'Climate Science',
      embedding: [0.05, 0.98, 0.1],
    },
    {
      id: 'rag',
      title: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP',
      abstract: 'Dense vector indexing improves factual grounding in language models.',
      tags: ['RAG', 'Vector Search'],
      field: 'Artificial Intelligence',
      embedding: [0.96, 0.08, 0.25],
    },
  ];

  const lexicalRanked = rankByHybridSimilarity('vector retrieval language models', docs);
  assert.equal(lexicalRanked[0].item.id, 'rag');
  assert.ok(lexicalRanked[0].score > lexicalRanked[1].score);

  const denseRanked = rankByHybridSimilarity('factual grounding', docs, [0.95, 0.1, 0.2]);
  assert.equal(denseRanked[0].item.id, 'rag');
  assert.ok(denseRanked[0].score > 0.5);
});

test('lexicalCosineScore handles stem prefix matching', () => {
  const score = lexicalCosineScore('retrieving citations', 'Retrieval of academic citation graphs');
  assert.ok(score > 0);
});
