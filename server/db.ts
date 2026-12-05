import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  Collection,
  Paper,
  PaperSource,
  PaperSummary,
  ResearchNote,
} from '../src/types/research.ts';
import { isSafeHttpUrl } from '../src/utils/citations.ts';
import { SEED_COLLECTIONS, SEED_NOTES, SEED_PAPERS } from './seedCorpus.ts';

const DB_PATH = path.resolve(process.cwd(), 'research_nexus.db');

export interface PaperRow {
  id: string;
  title: string;
  authors_json: string;
  year: number;
  venue: string;
  source: string;
  doi: string | null;
  url: string | null;
  abstract: string;
  citations_count: number;
  field: string;
  tags_json: string;
  summary_json: string | null;
  embedding_json: string | null;
  saved: number;
  collection_id: string | null;
  created_at: string;
}

class ResearchDatabase {
  private db: DatabaseSync;

  constructor() {
    this.db = new DatabaseSync(DB_PATH);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.initSchema();
    this.seedIfEmpty();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS collections (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        description TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS papers (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        authors_json TEXT NOT NULL,
        year INTEGER NOT NULL,
        venue TEXT NOT NULL,
        source TEXT NOT NULL,
        doi TEXT,
        url TEXT,
        abstract TEXT NOT NULL,
        citations_count INTEGER NOT NULL DEFAULT 0,
        field TEXT NOT NULL,
        tags_json TEXT NOT NULL,
        summary_json TEXT,
        embedding_json TEXT,
        saved INTEGER NOT NULL DEFAULT 0,
        collection_id TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (collection_id) REFERENCES collections(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS notes (
        id TEXT PRIMARY KEY,
        paper_id TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (paper_id) REFERENCES papers(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS search_history (
        id TEXT PRIMARY KEY,
        query TEXT NOT NULL,
        source_filter TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
  }

  private seedIfEmpty(): void {
    const countRow = this.db
      .prepare('SELECT COUNT(*) as count FROM papers')
      .get() as { count: number };

    if (countRow.count > 0) {
      return;
    }

    const now = new Date().toISOString();

    const insertCollection = this.db.prepare(
      'INSERT OR IGNORE INTO collections (id, name, description, created_at) VALUES (?, ?, ?, ?)'
    );
    for (const col of SEED_COLLECTIONS) {
      insertCollection.run(col.id, col.name, col.description, now);
    }

    const insertPaper = this.db.prepare(`
      INSERT OR IGNORE INTO papers (
        id, title, authors_json, year, venue, source, doi, url, abstract,
        citations_count, field, tags_json, summary_json, embedding_json,
        saved, collection_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const paper of SEED_PAPERS) {
      insertPaper.run(
        paper.id,
        paper.title,
        JSON.stringify(paper.authors),
        paper.year,
        paper.venue,
        paper.source,
        paper.doi,
        paper.url,
        paper.abstract,
        paper.citationsCount,
        paper.field,
        JSON.stringify(paper.tags),
        paper.summary ? JSON.stringify(paper.summary) : null,
        null,
        paper.saved ? 1 : 0,
        paper.collectionId,
        now
      );
    }

    const insertNote = this.db.prepare(
      'INSERT OR IGNORE INTO notes (id, paper_id, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
    );
    for (const note of SEED_NOTES) {
      insertNote.run(note.id, note.paperId, note.content, now, now);
    }
  }

  private mapRowToPaper(row: PaperRow): Paper {
    let authors: string[] = [];
    let tags: string[] = [];
    let summary: PaperSummary | null = null;
    try {
      authors = JSON.parse(row.authors_json);
    } catch {
      authors = [];
    }
    try {
      tags = JSON.parse(row.tags_json);
    } catch {
      tags = [];
    }
    if (row.summary_json) {
      try {
        summary = JSON.parse(row.summary_json);
      } catch {
        summary = null;
      }
    }
    return {
      id: row.id,
      title: row.title,
      authors,
      year: row.year,
      venue: row.venue,
      source: row.source as PaperSource,
      doi: row.doi,
      url: isSafeHttpUrl(row.url) ? row.url : null,
      abstract: row.abstract,
      citationsCount: row.citations_count,
      field: row.field,
      tags,
      summary,
      saved: Boolean(row.saved),
      collectionId: row.collection_id,
      createdAt: row.created_at,
    };
  }

  getAllPapersWithEmbeddings(): Array<{ paper: Paper; embedding: number[] | null }> {
    const rows = this.db
      .prepare('SELECT * FROM papers ORDER BY citations_count DESC, year DESC')
      .all() as unknown as PaperRow[];

    return rows.map((row) => {
      let embedding: number[] | null = null;
      if (row.embedding_json) {
        try {
          embedding = JSON.parse(row.embedding_json);
        } catch {
          embedding = null;
        }
      }
      return { paper: this.mapRowToPaper(row), embedding };
    });
  }

  getPaperById(id: string): Paper | null {
    const row = this.db
      .prepare('SELECT * FROM papers WHERE id = ?')
      .get(id) as unknown as PaperRow | undefined;
    return row ? this.mapRowToPaper(row) : null;
  }

  upsertPaper(
    paper: Omit<Paper, 'createdAt'> & { createdAt?: string },
    embedding?: number[] | null
  ): Paper {
    const existing = this.getPaperById(paper.id);
    const createdAt = existing?.createdAt ?? paper.createdAt ?? new Date().toISOString();
    const safeUrl = isSafeHttpUrl(paper.url) ? paper.url : null;

    if (existing) {
      this.db
        .prepare(`
          UPDATE papers
          SET title = ?, authors_json = ?, year = ?, venue = ?, source = ?, doi = ?,
              url = ?, abstract = ?, citations_count = ?, field = ?, tags_json = ?,
              saved = ?, collection_id = ?,
              summary_json = COALESCE(?, summary_json),
              embedding_json = COALESCE(?, embedding_json)
          WHERE id = ?
        `)
        .run(
          paper.title,
          JSON.stringify(paper.authors),
          paper.year,
          paper.venue,
          paper.source,
          paper.doi,
          safeUrl,
          paper.abstract,
          paper.citationsCount,
          paper.field,
          JSON.stringify(paper.tags),
          paper.saved ? 1 : 0,
          paper.collectionId,
          paper.summary ? JSON.stringify(paper.summary) : null,
          embedding ? JSON.stringify(embedding) : null,
          paper.id
        );
    } else {
      this.db
        .prepare(`
          INSERT INTO papers (
            id, title, authors_json, year, venue, source, doi, url, abstract,
            citations_count, field, tags_json, summary_json, embedding_json,
            saved, collection_id, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          paper.id,
          paper.title,
          JSON.stringify(paper.authors),
          paper.year,
          paper.venue,
          paper.source,
          paper.doi,
          safeUrl,
          paper.abstract,
          paper.citationsCount,
          paper.field,
          JSON.stringify(paper.tags),
          paper.summary ? JSON.stringify(paper.summary) : null,
          embedding ? JSON.stringify(embedding) : null,
          paper.saved ? 1 : 0,
          paper.collectionId,
          createdAt
        );
    }

    return this.getPaperById(paper.id)!;
  }

  updatePaperLibraryState(
    id: string,
    saved: boolean,
    collectionId: string | null
  ): Paper | null {
    const existing = this.getPaperById(id);
    if (!existing) return null;

    this.db
      .prepare('UPDATE papers SET saved = ?, collection_id = ? WHERE id = ?')
      .run(saved ? 1 : 0, saved ? collectionId : null, id);

    return this.getPaperById(id);
  }

  savePaperSummary(id: string, summary: PaperSummary): Paper | null {
    const existing = this.getPaperById(id);
    if (!existing) return null;

    this.db
      .prepare('UPDATE papers SET summary_json = ? WHERE id = ?')
      .run(JSON.stringify(summary), id);

    return this.getPaperById(id);
  }

  savePaperEmbedding(id: string, embedding: number[]): void {
    this.db
      .prepare('UPDATE papers SET embedding_json = ? WHERE id = ?')
      .run(JSON.stringify(embedding), id);
  }

  deletePaper(id: string): boolean {
    const result = this.db.prepare('DELETE FROM papers WHERE id = ?').run(id);
    return Number(result.changes) > 0;
  }

  listCollections(): Collection[] {
    const rows = this.db
      .prepare(`
        SELECT c.id, c.name, c.description, c.created_at,
               COUNT(CASE WHEN p.saved = 1 THEN 1 END) AS paper_count
        FROM collections c
        LEFT JOIN papers p ON p.collection_id = c.id
        GROUP BY c.id
        ORDER BY c.created_at ASC
      `)
      .all() as unknown as Array<{
      id: string;
      name: string;
      description: string;
      created_at: string;
      paper_count: number;
    }>;

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      paperCount: Number(row.paper_count),
      createdAt: row.created_at,
    }));
  }

  createCollection(name: string, description: string): Collection {
    const id = `col-${crypto.randomBytes(4).toString('hex')}`;
    const now = new Date().toISOString();
    this.db
      .prepare(
        'INSERT INTO collections (id, name, description, created_at) VALUES (?, ?, ?, ?)'
      )
      .run(id, name, description, now);

    return {
      id,
      name,
      description,
      paperCount: 0,
      createdAt: now,
    };
  }

  deleteCollection(id: string): boolean {
    const result = this.db
      .prepare('DELETE FROM collections WHERE id = ?')
      .run(id);
    return Number(result.changes) > 0;
  }

  listNotes(paperId?: string): ResearchNote[] {
    const rows = (
      paperId
        ? this.db
            .prepare(
              'SELECT * FROM notes WHERE paper_id = ? ORDER BY updated_at DESC'
            )
            .all(paperId)
        : this.db
            .prepare('SELECT * FROM notes ORDER BY updated_at DESC')
            .all()
    ) as unknown as Array<{
      id: string;
      paper_id: string;
      content: string;
      created_at: string;
      updated_at: string;
    }>;

    return rows.map((row) => ({
      id: row.id,
      paperId: row.paper_id,
      content: row.content,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  createNote(paperId: string, content: string): ResearchNote {
    const id = `note-${crypto.randomBytes(4).toString('hex')}`;
    const now = new Date().toISOString();
    this.db
      .prepare(
        'INSERT INTO notes (id, paper_id, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(id, paperId, content, now, now);

    return {
      id,
      paperId,
      content,
      createdAt: now,
      updatedAt: now,
    };
  }

  deleteNote(id: string): boolean {
    const result = this.db.prepare('DELETE FROM notes WHERE id = ?').run(id);
    return Number(result.changes) > 0;
  }

  recordSearch(query: string, sourceFilter: string): void {
    const trimmed = query.trim();
    if (!trimmed) return;
    const id = `q-${crypto.randomBytes(4).toString('hex')}`;
    this.db
      .prepare(
        'INSERT INTO search_history (id, query, source_filter, created_at) VALUES (?, ?, ?, ?)'
      )
      .run(id, trimmed, sourceFilter, new Date().toISOString());
  }

  getRecentSearches(limit = 6): string[] {
    const rows = this.db
      .prepare(`
        SELECT query, MAX(created_at) as latest
        FROM search_history
        GROUP BY LOWER(query)
        ORDER BY latest DESC
        LIMIT ?
      `)
      .all(limit) as unknown as Array<{ query: string }>;
    return rows.map((r) => r.query);
  }
}

export const researchDb = new ResearchDatabase();
