import test from 'node:test';
import assert from 'node:assert/strict';
import type { Paper } from '../types/research';
import {
  formatBibliography,
  formatCitation,
  formatShortAuthors,
  generateBibtexKey,
  isSafeHttpUrl,
  parseAuthorName,
} from './citations';

const SAMPLE_PAPER: Paper = {
  id: 'paper-rag-2020',
  title: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks',
  authors: ['Patrick Lewis', 'Ethan Perez', 'Aleksandra Piktus'],
  year: 2020,
  venue: 'Advances in Neural Information Processing Systems (NeurIPS)',
  source: 'Curated Corpus',
  doi: '10.48550/arXiv.2005.11401',
  url: 'https://arxiv.org/abs/2005.11401',
  abstract: 'We explore a general-purpose fine-tuning recipe for retrieval-augmented generation.',
  citationsCount: 9420,
  field: 'Artificial Intelligence',
  tags: ['RAG', 'NLP', 'Dense Retrieval'],
  summary: null,
  saved: true,
  collectionId: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

test('parseAuthorName handles standard and inverted names', () => {
  assert.deepEqual(parseAuthorName('Patrick Lewis'), {
    first: 'Patrick',
    last: 'Lewis',
    initials: 'P.',
  });
  assert.deepEqual(parseAuthorName('Vaswani, Ashish'), {
    first: 'Ashish',
    last: 'Vaswani',
    initials: 'A.',
  });
});

test('formatCitation produces accurate APA, MLA, IEEE, Chicago, and BibTeX strings', () => {
  const apa = formatCitation(SAMPLE_PAPER, 'apa');
  assert.match(apa, /^Lewis, P\., Perez, E\., & Piktus, A\. \(2020\)\./);
  assert.match(apa, /https:\/\/doi\.org\/10\.48550\/arXiv\.2005\.11401/);

  const mla = formatCitation(SAMPLE_PAPER, 'mla');
  assert.match(mla, /^Lewis, Patrick, et al\. "Retrieval-Augmented Generation/);

  const ieee = formatCitation(SAMPLE_PAPER, 'ieee', 3);
  assert.match(ieee, /^\[3\] P\. Lewis, E\. Perez, and A\. Piktus,/);

  const chicago = formatCitation(SAMPLE_PAPER, 'chicago');
  assert.match(chicago, /^Lewis, Patrick, Ethan Perez, and Aleksandra Piktus\. 2020\./);

  const bib = formatCitation(SAMPLE_PAPER, 'bibtex');
  assert.match(bib, /@article\{lewis2020retrieval,/);
  assert.match(bib, /author\s+= \{Patrick Lewis and Ethan Perez and Aleksandra Piktus\}/);
});

test('generateBibtexKey strips stop words and non-alphanumeric characters', () => {
  const key = generateBibtexKey({
    authors: ['Ashish Vaswani'],
    year: 2017,
    title: 'The Attention Is All You Need',
  });
  assert.equal(key, 'vaswani2017attention');
});

test('formatBibliography joins multiple entries cleanly', () => {
  const second: Paper = { ...SAMPLE_PAPER, id: 'p2', title: 'Attention Is All You Need', year: 2017 };
  const output = formatBibliography([SAMPLE_PAPER, second], 'ieee');
  assert.ok(output.includes('[1]'));
  assert.ok(output.includes('[2]'));
});

test('isSafeHttpUrl rejects javascript and data schemes', () => {
  assert.equal(isSafeHttpUrl('https://arxiv.org/abs/2005.11401'), true);
  assert.equal(isSafeHttpUrl('http://example.edu/paper.pdf'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeHttpUrl(''), false);
});

test('formatShortAuthors formats 1, 2, and 3+ authors concisely', () => {
  assert.equal(formatShortAuthors(['Ada Lovelace']), 'Ada Lovelace');
  assert.equal(formatShortAuthors(['Ada Lovelace', 'Alan Turing']), 'Ada Lovelace & Alan Turing');
  assert.equal(
    formatShortAuthors(['Ada Lovelace', 'Alan Turing', 'Grace Hopper']),
    'Ada Lovelace, Alan Turing et al.'
  );
});
