import type { Paper } from '../src/types/research.ts';
import { isSafeHttpUrl } from '../src/utils/citations.ts';

function reconstructOpenAlexAbstract(
  invertedIndex: Record<string, number[]> | null | undefined
): string {
  if (!invertedIndex || typeof invertedIndex !== 'object') return '';
  const words: string[] = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      if (typeof pos === 'number' && pos >= 0 && pos < 1200) {
        words[pos] = word;
      }
    }
  }
  return words.filter(Boolean).join(' ').trim();
}

export async function searchOpenAlex(query: string, limit = 6): Promise<Paper[]> {
  const params = new URLSearchParams({
    search: query,
    'per-page': String(Math.min(Math.max(limit, 1), 10)),
    select:
      'id,doi,display_name,publication_year,cited_by_count,primary_location,authorships,abstract_inverted_index,concepts',
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);

  try {
    const res = await fetch(`https://api.openalex.org/works?${params.toString()}`, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'ResearchNexus/1.0 (Academic Discovery App)',
      },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
    const results = Array.isArray(data.results) ? data.results : [];

    const papers: Paper[] = [];
    for (const item of results) {
      const title = typeof item.display_name === 'string' ? item.display_name.trim() : '';
      if (!title) continue;

      const abstract = reconstructOpenAlexAbstract(
        item.abstract_inverted_index as Record<string, number[]> | undefined
      );
      if (!abstract) continue;

      const rawId = typeof item.id === 'string' ? item.id.split('/').pop() ?? '' : '';
      const id = rawId ? `openalex-${rawId.toLowerCase()}` : `openalex-${Date.now()}`;

      const authorships = Array.isArray(item.authorships) ? item.authorships : [];
      const authors = authorships
        .map((a) => {
          const authorObj = (a as { author?: { display_name?: string } }).author;
          return typeof authorObj?.display_name === 'string'
            ? authorObj.display_name.trim()
            : '';
        })
        .filter(Boolean)
        .slice(0, 8);

      const primaryLocation = item.primary_location as
        | { landing_page_url?: string; source?: { display_name?: string } }
        | undefined;
      const venue =
        typeof primaryLocation?.source?.display_name === 'string'
          ? primaryLocation.source.display_name
          : 'OpenAlex Indexed Journal';

      const doiRaw = typeof item.doi === 'string' ? item.doi : null;
      const doi = doiRaw ? doiRaw.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '') : null;

      const landingUrl = primaryLocation?.landing_page_url ?? (doi ? `https://doi.org/${doi}` : null);
      const url = isSafeHttpUrl(landingUrl) ? landingUrl : null;

      const concepts = Array.isArray(item.concepts) ? item.concepts : [];
      const conceptNames = concepts
        .map((c) => (typeof (c as { display_name?: string }).display_name === 'string' ? (c as { display_name: string }).display_name : ''))
        .filter(Boolean);

      papers.push({
        id,
        title,
        authors: authors.length > 0 ? authors : ['Academic Contributors'],
        year: typeof item.publication_year === 'number' ? item.publication_year : new Date().getFullYear(),
        venue,
        source: 'OpenAlex',
        doi,
        url,
        abstract,
        citationsCount: typeof item.cited_by_count === 'number' ? item.cited_by_count : 0,
        field: conceptNames[0] || 'Interdisciplinary Research',
        tags: conceptNames.slice(0, 3),
        summary: null,
        saved: false,
        collectionId: null,
        createdAt: new Date().toISOString(),
      });
    }

    return papers;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export async function searchArxiv(query: string, limit = 4): Promise<Paper[]> {
  const params = new URLSearchParams({
    search_query: `all:${query}`,
    start: '0',
    max_results: String(Math.min(Math.max(limit, 1), 8)),
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);

  try {
    const res = await fetch(`https://export.arxiv.org/api/query?${params.toString()}`, {
      signal: controller.signal,
      headers: {
        Accept: 'application/atom+xml',
        'User-Agent': 'ResearchNexus/1.0 (Academic Discovery App)',
      },
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const entryMatches = xml.match(/<entry>([\s\S]*?)<\/entry>/g) ?? [];

    const papers: Paper[] = [];
    for (const entry of entryMatches) {
      const idMatch = entry.match(/<id>([\s\S]*?)<\/id>/);
      const titleMatch = entry.match(/<title>([\s\S]*?)<\/title>/);
      const summaryMatch = entry.match(/<summary>([\s\S]*?)<\/summary>/);
      const publishedMatch = entry.match(/<published>([\s\S]*?)<\/published>/);
      const categoryMatch = entry.match(/<arxiv:primary_category[^>]*term="([^"]+)"/);

      const rawUrl = idMatch ? idMatch[1].trim() : '';
      const arxivId = rawUrl.split('/abs/')[1]?.replace(/v\d+$/, '') ?? '';
      const title = titleMatch ? decodeXmlEntities(titleMatch[1]) : '';
      const abstract = summaryMatch ? decodeXmlEntities(summaryMatch[1]) : '';

      if (!title || !abstract) continue;

      const authorMatches = [...entry.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>/g)];
      const authors = authorMatches
        .map((m) => decodeXmlEntities(m[1]))
        .filter(Boolean)
        .slice(0, 8);

      const year = publishedMatch
        ? Number.parseInt(publishedMatch[1].slice(0, 4), 10) || new Date().getFullYear()
        : new Date().getFullYear();

      const category = categoryMatch ? categoryMatch[1] : 'Preprint';
      const safeUrl = isSafeHttpUrl(rawUrl) ? rawUrl : null;

      papers.push({
        id: arxivId ? `arxiv-${arxivId.replace(/[^a-zA-Z0-9._-]/g, '')}` : `arxiv-${Date.now()}`,
        title,
        authors: authors.length > 0 ? authors : ['arXiv Authors'],
        year,
        venue: `arXiv (${category})`,
        source: 'arXiv',
        doi: arxivId ? `10.48550/arXiv.${arxivId}` : null,
        url: safeUrl,
        abstract,
        citationsCount: 0,
        field: category.startsWith('cs.')
          ? 'Artificial Intelligence'
          : category.startsWith('q-bio')
            ? 'Biomedical Science'
            : category.startsWith('quant-ph')
              ? 'Quantum Computing'
              : 'Interdisciplinary Research',
        tags: [category, 'Preprint'],
        summary: null,
        saved: false,
        collectionId: null,
        createdAt: new Date().toISOString(),
      });
    }

    return papers;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}
