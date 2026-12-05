import type { CitationStyle, Paper } from '../types/research.ts';

export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

interface ParsedAuthor {
  first: string;
  last: string;
  initials: string;
}

export function parseAuthorName(fullName: string): ParsedAuthor {
  const cleaned = fullName.trim().replace(/\s+/g, ' ');
  if (!cleaned) {
    return { first: '', last: 'Unknown', initials: '' };
  }

  if (cleaned.includes(',')) {
    const [lastPart, firstPart = ''] = cleaned.split(',').map((p) => p.trim());
    const initials = firstPart
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => `${part[0].toUpperCase()}.`)
      .join(' ');
    return { first: firstPart, last: lastPart || 'Unknown', initials };
  }

  const parts = cleaned.split(' ');
  if (parts.length === 1) {
    return { first: '', last: parts[0], initials: '' };
  }

  const last = parts[parts.length - 1];
  const firstParts = parts.slice(0, -1);
  const first = firstParts.join(' ');
  const initials = firstParts
    .filter(Boolean)
    .map((part) => `${part[0].toUpperCase()}.`)
    .join(' ');

  return { first, last, initials };
}

function formatAuthorsAPA(authors: string[]): string {
  const list = authors.length > 0 ? authors : ['Unknown Author'];
  const formatted = list.map((name) => {
    const p = parseAuthorName(name);
    return p.initials ? `${p.last}, ${p.initials}` : p.last;
  });

  if (formatted.length === 1) return formatted[0];
  if (formatted.length === 2) return `${formatted[0]}, & ${formatted[1]}`;
  if (formatted.length <= 20) {
    return `${formatted.slice(0, -1).join(', ')}, & ${formatted[formatted.length - 1]}`;
  }
  return `${formatted.slice(0, 19).join(', ')}, ... ${formatted[formatted.length - 1]}`;
}

function formatAuthorsMLA(authors: string[]): string {
  const list = authors.length > 0 ? authors : ['Unknown Author'];
  const first = parseAuthorName(list[0]);
  const firstStr = first.first ? `${first.last}, ${first.first}` : first.last;

  if (list.length === 1) return firstStr;
  if (list.length === 2) return `${firstStr}, and ${list[1].trim()}`;
  return `${firstStr}, et al.`;
}

function formatAuthorsIEEE(authors: string[]): string {
  const list = authors.length > 0 ? authors : ['Unknown Author'];
  const formatted = list.map((name) => {
    const p = parseAuthorName(name);
    return p.initials ? `${p.initials} ${p.last}` : p.last;
  });

  if (formatted.length === 1) return formatted[0];
  if (formatted.length === 2) return `${formatted[0]} and ${formatted[1]}`;
  if (formatted.length <= 6) {
    return `${formatted.slice(0, -1).join(', ')}, and ${formatted[formatted.length - 1]}`;
  }
  return `${formatted[0]} et al.`;
}

function formatAuthorsChicago(authors: string[]): string {
  const list = authors.length > 0 ? authors : ['Unknown Author'];
  const first = parseAuthorName(list[0]);
  const firstStr = first.first ? `${first.last}, ${first.first}` : first.last;

  if (list.length === 1) return firstStr;
  if (list.length === 2) return `${firstStr}, and ${list[1].trim()}`;
  if (list.length === 3) {
    return `${firstStr}, ${list[1].trim()}, and ${list[2].trim()}`;
  }
  return `${firstStr}, et al.`;
}

export function generateBibtexKey(paper: Pick<Paper, 'authors' | 'year' | 'title'>): string {
  const firstAuthor = paper.authors[0] ? parseAuthorName(paper.authors[0]).last : 'anonymous';
  const cleanLast = firstAuthor.toLowerCase().replace(/[^a-z0-9]/g, '') || 'ref';
  const stopWords = new Set(['a', 'an', 'the', 'of', 'for', 'in', 'on', 'to', 'with', 'via', 'and']);
  const firstSignificantWord =
    paper.title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .find((word) => word.length > 2 && !stopWords.has(word)) || 'paper';

  return `${cleanLast}${paper.year || 'nd'}${firstSignificantWord}`;
}

function formatDoiUrl(doi: string | null): string {
  if (!doi) return '';
  const clean = doi.trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, '');
  return clean ? `https://doi.org/${clean}` : '';
}

export function formatCitation(paper: Paper, style: CitationStyle, index = 1): string {
  const title = paper.title.trim().replace(/\.$/, '');
  const venue = paper.venue.trim() || 'Preprint';
  const year = paper.year || new Date().getFullYear();
  const doiLink = formatDoiUrl(paper.doi);
  const safeLink = doiLink || (isSafeHttpUrl(paper.url) ? paper.url! : '');

  switch (style) {
    case 'apa': {
      const authors = formatAuthorsAPA(paper.authors);
      const suffix = safeLink ? ` ${safeLink}` : '';
      return `${authors} (${year}). ${title}. ${venue}.${suffix}`;
    }
    case 'mla': {
      const authors = formatAuthorsMLA(paper.authors);
      const authorEnd = authors.endsWith('.') ? '' : '.';
      const suffix = safeLink ? `, ${safeLink}` : '';
      return `${authors}${authorEnd} "${title}." ${venue}, ${year}${suffix}.`;
    }
    case 'ieee': {
      const authors = formatAuthorsIEEE(paper.authors);
      const doiPart = paper.doi
        ? `, doi: ${paper.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')}`
        : '';
      return `[${index}] ${authors}, "${title}," ${venue}, ${year}${doiPart}.`;
    }
    case 'chicago': {
      const authors = formatAuthorsChicago(paper.authors);
      const authorEnd = authors.endsWith('.') ? '' : '.';
      const suffix = safeLink ? ` ${safeLink}.` : '';
      return `${authors}${authorEnd} ${year}. "${title}." ${venue}.${suffix}`;
    }
    case 'bibtex': {
      const key = generateBibtexKey(paper);
      const bibAuthors =
        paper.authors.length > 0 ? paper.authors.join(' and ') : 'Unknown Author';
      const lines = [
        `@article{${key},`,
        `  title     = {${title}},`,
        `  author    = {${bibAuthors}},`,
        `  journal   = {${venue}},`,
        `  year      = {${year}},`,
      ];
      if (paper.doi) {
        lines.push(`  doi       = {${paper.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')}},`);
      }
      if (isSafeHttpUrl(paper.url)) {
        lines.push(`  url       = {${paper.url}},`);
      }
      lines.push('}');
      return lines.join('\n');
    }
  }
}

export function formatBibliography(papers: Paper[], style: CitationStyle): string {
  if (papers.length === 0) return '';
  const separator = style === 'bibtex' ? '\n\n' : '\n\n';
  return papers
    .map((paper, idx) => formatCitation(paper, style, idx + 1))
    .join(separator);
}

export function formatShortAuthors(authors: string[]): string {
  if (authors.length === 0) return 'Unknown Author';
  if (authors.length === 1) return authors[0];
  if (authors.length === 2) return `${authors[0]} & ${authors[1]}`;
  return `${authors[0]}, ${authors[1]} et al.`;
}
