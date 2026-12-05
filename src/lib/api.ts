import type {
  Collection,
  InTextCitationSuggestion,
  Paper,
  PaperSummary,
  QaMessage,
  ResearchNote,
  SynthesisResult,
  TopicMap,
} from '../types/research';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }
  return data;
}

export const researchApi = {
  getPapers: (params?: { saved?: boolean; field?: string; collectionId?: string }) => {
    const query = new URLSearchParams();
    if (params?.saved) query.set('saved', 'true');
    if (params?.field && params.field !== 'All') query.set('field', params.field);
    if (params?.collectionId) query.set('collectionId', params.collectionId);
    const qs = query.toString();
    return requestJson<{ papers: Paper[]; recentSearches: string[] }>(
      `/api/papers${qs ? `?${qs}` : ''}`
    );
  },

  searchPapers: (q: string, source: 'all' | 'local' | 'live' = 'all', field = 'All') => {
    const query = new URLSearchParams({ q, source, field });
    return requestJson<{
      papers: Paper[];
      query: string;
      sourcesQueried: string[];
      recentSearches: string[];
    }>(`/api/papers/search?${query.toString()}`);
  },

  addPaper: (payload: {
    id?: string;
    title: string;
    authors: string[] | string;
    year: number;
    venue: string;
    field: string;
    doi?: string | null;
    url?: string | null;
    abstract: string;
    tags?: string[] | string;
    source?: Paper['source'];
    citationsCount?: number;
    saved?: boolean;
    collectionId?: string | null;
  }) =>
    requestJson<{ paper: Paper }>('/api/papers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updatePaperLibrary: (id: string, saved: boolean, collectionId: string | null) =>
    requestJson<{ paper: Paper }>(`/api/papers/${encodeURIComponent(id)}/library`, {
      method: 'PATCH',
      body: JSON.stringify({ saved, collectionId }),
    }),

  deletePaper: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/papers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getCollections: () => requestJson<{ collections: Collection[] }>('/api/collections'),

  createCollection: (name: string, description: string) =>
    requestJson<{ collection: Collection }>('/api/collections', {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    }),

  deleteCollection: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/collections/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getNotes: (paperId?: string) => {
    const qs = paperId ? `?paperId=${encodeURIComponent(paperId)}` : '';
    return requestJson<{ notes: ResearchNote[] }>(`/api/notes${qs}`);
  },

  createNote: (paperId: string, content: string) =>
    requestJson<{ note: ResearchNote }>('/api/notes', {
      method: 'POST',
      body: JSON.stringify({ paperId, content }),
    }),

  deleteNote: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/notes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  summarizePaper: (payload: {
    paperId?: string;
    title?: string;
    authors?: string[];
    year?: number;
    venue?: string;
    text?: string;
    forceRefresh?: boolean;
  }) =>
    requestJson<{ summary: PaperSummary; cached: boolean }>('/api/ai/summarize', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  synthesizeLiterature: (query: string, papers: Paper[]) =>
    requestJson<{ synthesis: SynthesisResult }>('/api/ai/synthesize', {
      method: 'POST',
      body: JSON.stringify({ query, papers }),
    }),

  askPaper: (payload: {
    title: string;
    abstract: string;
    question: string;
    history: Array<Pick<QaMessage, 'role' | 'content'>>;
  }) =>
    requestJson<{ answer: string }>('/api/ai/ask-paper', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  exploreTopic: (topic: string) =>
    requestJson<{ topicMap: TopicMap }>('/api/ai/explore-topic', {
      method: 'POST',
      body: JSON.stringify({ topic }),
    }),

  draftInTextCitation: (paper: Paper, style: string, contextNote: string) =>
    requestJson<{ suggestion: InTextCitationSuggestion }>('/api/ai/citation-context', {
      method: 'POST',
      body: JSON.stringify({ paper, style, contextNote }),
    }),
};
