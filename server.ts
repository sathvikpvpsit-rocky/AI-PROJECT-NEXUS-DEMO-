import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { createServer as createViteServer } from 'vite';
import { researchDb } from './server/db.ts';
import { searchArxiv, searchOpenAlex } from './server/academicSources.ts';
import {
  askPaperQuestionWithGemini,
  embedText,
  exploreTopicWithGemini,
  generateInTextCitationWithGemini,
  summarizePaperWithGemini,
  synthesizeLiteratureWithGemini,
} from './server/gemini.ts';
import { rankByHybridSimilarity } from './src/utils/vectorSearch.ts';
import { isSafeHttpUrl } from './src/utils/citations.ts';
import type { Paper } from './src/types/research.ts';

function formatApiError(err: unknown): { status: number; message: string } {
  const message = err instanceof Error ? err.message : 'Unexpected server error';
  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'Please check your Gemini API key in Settings > Secrets.',
    };
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return {
      status: 429,
      message: 'Rate limit reached for the AI model. Please retry shortly.',
    };
  }
  return { status: 500, message };
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Get all papers in local SQLite knowledge base + recent searches
  app.get('/api/papers', (req, res) => {
    try {
      const savedOnly = req.query.saved === 'true';
      const field = typeof req.query.field === 'string' ? req.query.field.trim() : '';
      const collectionId =
        typeof req.query.collectionId === 'string' ? req.query.collectionId.trim() : '';

      const all = researchDb.getAllPapersWithEmbeddings().map((item) => item.paper);
      const filtered = all.filter((paper) => {
        if (savedOnly && !paper.saved) return false;
        if (field && field !== 'All' && paper.field.toLowerCase() !== field.toLowerCase()) {
          return false;
        }
        if (collectionId && paper.collectionId !== collectionId) return false;
        return true;
      });

      res.json({
        papers: filtered,
        recentSearches: researchDb.getRecentSearches(),
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Multi-source + Semantic Vector Literature Search
  app.get('/api/papers/search', async (req, res) => {
    try {
      const query = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 300) : '';
      const source = typeof req.query.source === 'string' ? req.query.source.trim() : 'all';
      const field = typeof req.query.field === 'string' ? req.query.field.trim() : 'All';

      if (query) {
        researchDb.recordSearch(query, source);
      }

      const localEntries = researchDb.getAllPapersWithEmbeddings();
      const localMap = new Map<string, Paper>(
        localEntries.map((entry) => [entry.paper.id, entry.paper])
      );

      let externalPapers: Paper[] = [];
      if (query && (source === 'all' || source === 'live')) {
        const [openAlexResults, arxivResults] = await Promise.all([
          searchOpenAlex(query, 6),
          searchArxiv(query, 4),
        ]);
        externalPapers = [...openAlexResults, ...arxivResults].map((ext) => {
          const existing = localMap.get(ext.id);
          return existing ? { ...ext, saved: existing.saved, collectionId: existing.collectionId, summary: existing.summary } : ext;
        });
      }

      // Compute dense embedding for semantic ranking when query is provided and local embeddings exist
      const hasAnyLocalEmbedding = localEntries.some((entry) => entry.embedding !== null);
      const queryEmbedding = query && hasAnyLocalEmbedding ? await embedText(query) : null;

      const combinedDocs = new Map<
        string,
        Paper & { embedding?: number[] | null }
      >();

      if (source !== 'live') {
        for (const entry of localEntries) {
          combinedDocs.set(entry.paper.id, {
            ...entry.paper,
            embedding: entry.embedding,
          });
        }
      }
      for (const ext of externalPapers) {
        if (!combinedDocs.has(ext.id)) {
          combinedDocs.set(ext.id, { ...ext, embedding: null });
        }
      }

      const docsArray = Array.from(combinedDocs.values()).filter((p) => {
        if (field && field !== 'All') {
          return p.field.toLowerCase() === field.toLowerCase();
        }
        return true;
      });

      const ranked = query
        ? rankByHybridSimilarity(query, docsArray, queryEmbedding).filter(
            (r) => r.score > 0.04 || r.item.source === 'OpenAlex' || r.item.source === 'arXiv'
          )
        : docsArray.map((item) => ({ item, score: 1 }));

      const papers: Paper[] = ranked.map(({ item, score }) => {
        const { embedding: _unused, ...paper } = item;
        return {
          ...paper,
          similarityScore: query ? score : undefined,
        };
      });

      res.json({
        papers,
        query,
        sourcesQueried:
          query && (source === 'all' || source === 'live')
            ? ['SQLite Vector Index', 'OpenAlex', 'arXiv']
            : ['SQLite Vector Index'],
        recentSearches: researchDb.getRecentSearches(),
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Add a custom paper or save an external paper into SQLite + compute vector embedding
  app.post('/api/papers', async (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 500) : '';
      const abstract =
        typeof body.abstract === 'string' ? body.abstract.trim().slice(0, 20000) : '';

      if (!title || title.length < 3) {
        res.status(400).json({ error: 'Paper title is required (at least 3 characters).' });
        return;
      }
      if (!abstract || abstract.length < 15) {
        res.status(400).json({ error: 'Abstract or manuscript excerpt is required (at least 15 characters).' });
        return;
      }

      const rawAuthors = Array.isArray(body.authors)
        ? body.authors.map((a) => String(a).trim()).filter(Boolean)
        : typeof body.authors === 'string'
          ? body.authors
              .split(',')
              .map((a) => a.trim())
              .filter(Boolean)
          : [];

      const yearNum =
        typeof body.year === 'number'
          ? body.year
          : Number.parseInt(String(body.year ?? ''), 10);
      const year =
        Number.isFinite(yearNum) && yearNum >= 1800 && yearNum <= 2100
          ? yearNum
          : new Date().getFullYear();

      const venue =
        typeof body.venue === 'string' && body.venue.trim()
          ? body.venue.trim().slice(0, 200)
          : 'Independent Manuscript';

      const field =
        typeof body.field === 'string' && body.field.trim()
          ? body.field.trim().slice(0, 100)
          : 'Interdisciplinary Research';

      const doi =
        typeof body.doi === 'string' && body.doi.trim()
          ? body.doi.trim().slice(0, 150)
          : null;

      const rawUrl = typeof body.url === 'string' ? body.url.trim() : null;
      if (rawUrl && !isSafeHttpUrl(rawUrl)) {
        res.status(400).json({ error: 'Paper URL must begin with http:// or https://.' });
        return;
      }

      const tags = Array.isArray(body.tags)
        ? body.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 6)
        : typeof body.tags === 'string'
          ? body.tags
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean)
              .slice(0, 6)
          : [field];

      const id =
        typeof body.id === 'string' && body.id.trim()
          ? body.id.trim().slice(0, 120)
          : `user-${crypto.randomBytes(5).toString('hex')}`;

      const source =
        body.source === 'OpenAlex' ||
        body.source === 'arXiv' ||
        body.source === 'Curated Corpus'
          ? body.source
          : 'User Added';

      const citationsCount =
        typeof body.citationsCount === 'number' && body.citationsCount >= 0
          ? Math.floor(body.citationsCount)
          : 0;

      const saved = body.saved !== false;
      const collectionId =
        typeof body.collectionId === 'string' && body.collectionId.trim()
          ? body.collectionId.trim()
          : null;

      const embedding = await embedText(`${title}\n${tags.join(', ')}\n${abstract}`);

      const savedPaper = researchDb.upsertPaper(
        {
          id,
          title,
          authors: rawAuthors.length > 0 ? rawAuthors : ['Unknown Author'],
          year,
          venue,
          source,
          doi,
          url: rawUrl,
          abstract,
          citationsCount,
          field,
          tags,
          summary: null,
          saved,
          collectionId,
        },
        embedding
      );

      res.status(201).json({ paper: savedPaper });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Update library saved state or collection assignment
  app.patch('/api/papers/:id/library', (req, res) => {
    try {
      const id = req.params.id;
      const body = req.body as { saved?: boolean; collectionId?: string | null };
      const saved = Boolean(body.saved);
      const collectionId =
        typeof body.collectionId === 'string' && body.collectionId.trim()
          ? body.collectionId.trim()
          : null;

      const updated = researchDb.updatePaperLibraryState(id, saved, collectionId);
      if (!updated) {
        res.status(404).json({ error: 'Paper not found in knowledge base.' });
        return;
      }
      res.json({ paper: updated });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Delete a user-added paper
  app.delete('/api/papers/:id', (req, res) => {
    try {
      const deleted = researchDb.deletePaper(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'Paper not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Collections CRUD
  app.get('/api/collections', (_req, res) => {
    try {
      res.json({ collections: researchDb.listCollections() });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/collections', (req, res) => {
    try {
      const body = req.body as { name?: string; description?: string };
      const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
      const description =
        typeof body.description === 'string' ? body.description.trim().slice(0, 240) : '';

      if (!name || name.length < 2) {
        res.status(400).json({ error: 'Collection name must be at least 2 characters.' });
        return;
      }

      const collection = researchDb.createCollection(name, description);
      res.status(201).json({ collection });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('UNIQUE')) {
        res.status(409).json({ error: 'A collection with this name already exists.' });
        return;
      }
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.delete('/api/collections/:id', (req, res) => {
    try {
      const deleted = researchDb.deleteCollection(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'Collection not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Research Notes CRUD
  app.get('/api/notes', (req, res) => {
    try {
      const paperId =
        typeof req.query.paperId === 'string' ? req.query.paperId.trim() : undefined;
      res.json({ notes: researchDb.listNotes(paperId) });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/notes', (req, res) => {
    try {
      const body = req.body as { paperId?: string; content?: string };
      const paperId = typeof body.paperId === 'string' ? body.paperId.trim() : '';
      const content =
        typeof body.content === 'string' ? body.content.trim().slice(0, 10000) : '';

      if (!paperId) {
        res.status(400).json({ error: 'Paper ID is required.' });
        return;
      }
      if (!content || content.length < 2) {
        res.status(400).json({ error: 'Note content cannot be empty.' });
        return;
      }

      const paper = researchDb.getPaperById(paperId);
      if (!paper) {
        res.status(404).json({ error: 'Save the paper to your library before adding notes.' });
        return;
      }

      const note = researchDb.createNote(paperId, content);
      res.status(201).json({ note });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.delete('/api/notes/:id', (req, res) => {
    try {
      const deleted = researchDb.deleteNote(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'Note not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // AI Route 1: Structured Paper Summarization
  app.post('/api/ai/summarize', async (req, res) => {
    try {
      const body = req.body as {
        paperId?: string;
        title?: string;
        authors?: string[];
        year?: number;
        venue?: string;
        text?: string;
        forceRefresh?: boolean;
      };

      if (body.paperId) {
        const stored = researchDb.getPaperById(body.paperId);
        if (stored && stored.summary && !body.forceRefresh) {
          res.json({ summary: stored.summary, cached: true });
          return;
        }
        if (stored) {
          const summary = await summarizePaperWithGemini({
            title: stored.title,
            authors: stored.authors,
            year: stored.year,
            venue: stored.venue,
            text: body.text?.trim() || stored.abstract,
          });
          researchDb.savePaperSummary(stored.id, summary);
          res.json({ summary, cached: false });
          return;
        }
      }

      const title = typeof body.title === 'string' ? body.title.trim() : 'Untitled Manuscript';
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (text.length < 40) {
        res.status(400).json({
          error: 'Please provide at least 40 characters of abstract or paper text to summarize.',
        });
        return;
      }

      const summary = await summarizePaperWithGemini({
        title,
        authors: Array.isArray(body.authors) ? body.authors : [],
        year: body.year,
        venue: body.venue,
        text,
      });

      res.json({ summary, cached: false });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // AI Route 2: Multi-Paper Literature Synthesis
  app.post('/api/ai/synthesize', async (req, res) => {
    try {
      const body = req.body as { query?: string; papers?: Paper[] };
      const query = typeof body.query === 'string' ? body.query.trim() : '';
      const papers = Array.isArray(body.papers) ? body.papers.slice(0, 6) : [];

      if (!query) {
        res.status(400).json({ error: 'A research question or query is required for synthesis.' });
        return;
      }
      if (papers.length === 0) {
        res.status(400).json({ error: 'At least one paper is required to synthesize.' });
        return;
      }

      const synthesis = await synthesizeLiteratureWithGemini(query, papers);
      res.json({ synthesis });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // AI Route 3: Interactive Q&A Grounded in Paper Text
  app.post('/api/ai/ask-paper', async (req, res) => {
    try {
      const body = req.body as {
        title?: string;
        abstract?: string;
        question?: string;
        history?: Array<{ role: 'user' | 'assistant'; content: string }>;
      };

      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const abstract = typeof body.abstract === 'string' ? body.abstract.trim() : '';
      const question = typeof body.question === 'string' ? body.question.trim() : '';

      if (!question || question.length < 3) {
        res.status(400).json({ error: 'Please enter a specific question about this paper.' });
        return;
      }
      if (!abstract) {
        res.status(400).json({ error: 'Paper abstract or manuscript text is required.' });
        return;
      }

      const answer = await askPaperQuestionWithGemini({
        title: title || 'Selected Research Paper',
        abstract,
        question,
        history: Array.isArray(body.history) ? body.history : [],
      });

      res.json({ answer });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // AI Route 4: Interactive Topic Exploration & Concept Map
  app.post('/api/ai/explore-topic', async (req, res) => {
    try {
      const body = req.body as { topic?: string };
      const topic = typeof body.topic === 'string' ? body.topic.trim().slice(0, 200) : '';

      if (!topic || topic.length < 2) {
        res.status(400).json({ error: 'Enter a research topic to explore.' });
        return;
      }

      const localEntries = researchDb.getAllPapersWithEmbeddings();
      const queryEmbedding = localEntries.some((e) => e.embedding !== null)
        ? await embedText(topic)
        : null;

      const ranked = rankByHybridSimilarity(
        topic,
        localEntries.map((e) => ({ ...e.paper, embedding: e.embedding })),
        queryEmbedding
      )
        .filter((r) => r.score > 0.05)
        .slice(0, 4)
        .map(({ item, score }) => {
          const { embedding: _unused, ...paper } = item;
          return { ...paper, similarityScore: score };
        });

      const topicMap = await exploreTopicWithGemini(topic, ranked);
      res.json({ topicMap });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // AI Route 5: In-Text Citation Drafting Assistant
  app.post('/api/ai/citation-context', async (req, res) => {
    try {
      const body = req.body as { paper?: Paper; style?: string; contextNote?: string };
      if (!body.paper || !body.paper.title) {
        res.status(400).json({ error: 'Please select a paper first.' });
        return;
      }

      const suggestion = await generateInTextCitationWithGemini(
        body.paper,
        typeof body.style === 'string' ? body.style : 'apa',
        typeof body.contextNote === 'string' ? body.contextNote.slice(0, 400) : ''
      );

      res.json({ suggestion });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Mount Vite middleware in dev or serve built assets in production
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Research Nexus server listening on http://localhost:${port}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start Research Nexus server:', err);
  process.exit(1);
});
