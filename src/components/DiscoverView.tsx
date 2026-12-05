import { useEffect, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Quote,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { Collection, Paper, SynthesisResult } from '../types/research';
import { formatCitation, formatShortAuthors, isSafeHttpUrl } from '../utils/citations';
import { researchApi } from '../lib/api';

interface DiscoverViewProps {
  papers: Paper[];
  collections: Collection[];
  recentSearches: string[];
  isSearching: boolean;
  searchQuery: string;
  sourceMode: 'all' | 'local' | 'live';
  activeField: string;
  sourcesQueried: string[];
  searchError: string | null;
  onSearch: (query: string, source: 'all' | 'local' | 'live', field: string) => void;
  onToggleSavePaper: (paper: Paper, collectionId?: string | null) => Promise<void>;
  onOpenSummarizer: (paper: Paper) => void;
  onOpenCitations: (paper: Paper) => void;
  onExploreTopic: (topic: string) => void;
}

const FIELDS = [
  'All',
  'Artificial Intelligence',
  'Biomedical Science',
  'Climate Science',
  'Quantum Computing',
  'Neuroscience',
];

const SAMPLE_QUERIES = [
  'retrieval augmented generation',
  'protein structure prediction',
  'quantum error correction',
  'climate tipping points',
];

export function DiscoverView({
  papers,
  collections,
  recentSearches,
  isSearching,
  searchQuery,
  sourceMode,
  activeField,
  sourcesQueried,
  searchError,
  onSearch,
  onToggleSavePaper,
  onOpenSummarizer,
  onOpenCitations,
  onExploreTopic,
}: DiscoverViewProps) {
  const [inputQuery, setInputQuery] = useState(searchQuery);
  const [selectedPaperId, setSelectedPaperId] = useState<string | null>(
    papers[0]?.id ?? null
  );
  const [savingPaperId, setSavingPaperId] = useState<string | null>(null);
  const [targetCollectionId, setTargetCollectionId] = useState<string>(
    collections[0]?.id ?? ''
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [synthesis, setSynthesis] = useState<SynthesisResult | null>(null);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [synthesisError, setSynthesisError] = useState<string | null>(null);

  useEffect(() => {
    setInputQuery(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    if (papers.length > 0 && !papers.some((p) => p.id === selectedPaperId)) {
      setSelectedPaperId(papers[0].id);
    } else if (papers.length === 0) {
      setSelectedPaperId(null);
    }
  }, [papers, selectedPaperId]);

  useEffect(() => {
    if (!targetCollectionId && collections.length > 0) {
      setTargetCollectionId(collections[0].id);
    }
  }, [collections, targetCollectionId]);

  const selectedPaper = papers.find((p) => p.id === selectedPaperId) ?? papers[0] ?? null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSynthesis(null);
    setSynthesisError(null);
    onSearch(inputQuery.trim(), sourceMode, activeField);
  };

  const handleQuickQuery = (q: string) => {
    setInputQuery(q);
    setSynthesis(null);
    setSynthesisError(null);
    onSearch(q, sourceMode, 'All');
  };

  const handleFieldChange = (field: string) => {
    onSearch(inputQuery.trim(), sourceMode, field);
  };

  const handleSourceChange = (source: 'all' | 'local' | 'live') => {
    onSearch(inputQuery.trim(), source, activeField);
  };

  const handleSaveClick = async (paper: Paper, collectionId?: string | null) => {
    setSavingPaperId(paper.id);
    try {
      await onToggleSavePaper(paper, collectionId);
    } finally {
      setSavingPaperId(null);
    }
  };

  const handleCopyQuickCitation = async (paper: Paper) => {
    const text = formatCitation(paper, 'apa');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(paper.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  const handleSynthesize = async () => {
    if (papers.length === 0) return;
    setIsSynthesizing(true);
    setSynthesisError(null);
    try {
      const effectiveQuery =
        searchQuery.trim() ||
        (activeField !== 'All' ? `Recent developments in ${activeField}` : 'Key themes across the displayed academic literature');
      const res = await researchApi.synthesizeLiterature(effectiveQuery, papers.slice(0, 6));
      setSynthesis(res.synthesis);
    } catch (err) {
      setSynthesisError(
        err instanceof Error ? err.message : 'Unable to generate literature synthesis.'
      );
    } finally {
      setIsSynthesizing(false);
    }
  };

  return (
    <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Editorial Search Workbench */}
      <div className="max-w-4xl">
        <h1 className="font-editorial text-3xl sm:text-4xl font-medium tracking-tight text-[#18181B] text-balance">
          Explore academic literature across disciplines
        </h1>
        <p className="mt-2.5 text-base text-[#57534E] max-w-2xl leading-relaxed">
          Search peer-reviewed indices and your semantic knowledge base, synthesize consensus across papers, and organize references for your manuscript.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <label htmlFor="discover-search-input" className="sr-only">
              Search academic papers, authors, or research questions
            </label>
            <Search
              className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="discover-search-input"
              type="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              placeholder="Search papers, methods, authors, or research questions..."
              className="w-full h-11 pl-10 pr-9 bg-white border border-[#D6D3CB] rounded-md text-sm text-[#18181B] placeholder:text-[#78716C] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 transition-colors"
            />
            {inputQuery && (
              <button
                type="button"
                aria-label="Clear search query"
                onClick={() => {
                  setInputQuery('');
                  setSynthesis(null);
                  onSearch('', sourceMode, activeField);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#78716C] hover:text-[#18181B] rounded"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="source-mode-select" className="sr-only">
              Search source scope
            </label>
            <select
              id="source-mode-select"
              value={sourceMode}
              onChange={(e) => handleSourceChange(e.target.value as 'all' | 'local' | 'live')}
              className="h-11 px-3 bg-white border border-[#D6D3CB] rounded-md text-sm text-[#18181B] focus:outline-none focus:border-[#1D4ED8]"
            >
              <option value="all">All Sources</option>
              <option value="local">Local Knowledge Base</option>
              <option value="live">OpenAlex & arXiv</option>
            </select>

            <button
              type="submit"
              disabled={isSearching}
              className="h-11 px-5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              {isSearching ? 'Searching...' : 'Search'}
            </button>
          </div>
        </form>

        {/* Suggested & Recent Queries as quiet inline links */}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#57534E]">
          <span>Try:</span>
          {Array.from(new Set([...recentSearches, ...SAMPLE_QUERIES]))
            .slice(0, 4)
            .map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleQuickQuery(q)}
                className="text-[#1D4ED8] hover:underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-[#1D4ED8] rounded-sm"
              >
                {q}
              </button>
            ))}
        </div>
      </div>

      {/* Discipline Filter Controls & Cross-Paper Synthesis Trigger */}
      <div className="mt-8 pt-5 border-t border-[#E5E2DA] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div
          role="group"
          aria-label="Filter by academic discipline"
          className="flex items-center gap-1 p-1 bg-[#F1EFE9] rounded-lg max-w-full overflow-x-auto"
        >
          {FIELDS.map((field) => {
            const active = activeField === field;
            return (
              <button
                key={field}
                type="button"
                onClick={() => handleFieldChange(field)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-[#18181B] shadow-xs'
                    : 'text-[#57534E] hover:text-[#18181B]'
                }`}
              >
                {field}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-4 text-xs text-[#57534E]">
          <span className="font-mono tabular-nums">
            {papers.length} {papers.length === 1 ? 'paper' : 'papers'}
            {sourcesQueried.length > 0 ? ` · ${sourcesQueried.join(' + ')}` : ''}
          </span>
          <button
            type="button"
            disabled={papers.length === 0 || isSynthesizing}
            onClick={handleSynthesize}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#18181B] bg-white border border-[#D6D3CB] hover:border-[#1D4ED8] hover:text-[#1D4ED8] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isSynthesizing ? 'Synthesizing...' : 'Synthesize Results'}</span>
          </button>
        </div>
      </div>

      {/* Search Error Alert */}
      {searchError && (
        <div
          role="alert"
          className="mt-5 p-4 bg-white border border-[#DC2626]/30 rounded-lg text-sm text-[#991B1B]"
        >
          {searchError}
        </div>
      )}

      {/* Cross-Paper AI Literature Synthesis Panel */}
      {(synthesis || synthesisError) && (
        <div className="mt-6 p-6 bg-white border border-[#E5E2DA] rounded-lg">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#EFECE4]">
            <div>
              <h2 className="font-editorial text-lg font-medium text-[#18181B]">
                Literature Synthesis Brief
              </h2>
              <p className="text-xs text-[#57534E] mt-0.5">
                Grounded in the top {Math.min(papers.length, 6)} displayed papers
              </p>
            </div>
            <button
              type="button"
              aria-label="Dismiss literature synthesis"
              onClick={() => {
                setSynthesis(null);
                setSynthesisError(null);
              }}
              className="p-1.5 text-[#78716C] hover:text-[#18181B] rounded-md"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {synthesisError ? (
            <p className="mt-4 text-sm text-[#991B1B]">{synthesisError}</p>
          ) : (
            synthesis && (
              <div className="mt-4 space-y-5">
                <p className="text-sm text-[#27272A] leading-relaxed max-w-4xl">
                  {synthesis.overview}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
                  <div>
                    <h3 className="text-xs font-semibold text-[#18181B] tracking-wide mb-2">
                      Consensus Themes
                    </h3>
                    <ul className="space-y-2 text-xs text-[#44403C] leading-relaxed">
                      {synthesis.consensusPoints.map((pt, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="font-mono text-[#78716C] tabular-nums">{i + 1}.</span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-[#18181B] tracking-wide mb-2">
                      Methodological Approaches
                    </h3>
                    <ul className="space-y-2 text-xs text-[#44403C] leading-relaxed">
                      {synthesis.methodologicalApproaches.map((pt, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="font-mono text-[#78716C] tabular-nums">{i + 1}.</span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-[#18181B] tracking-wide mb-2">
                      Open Research Gaps
                    </h3>
                    <ul className="space-y-2 text-xs text-[#44403C] leading-relaxed">
                      {synthesis.researchGaps.map((pt, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="font-mono text-[#78716C] tabular-nums">{i + 1}.</span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )
          )}
        </div>
      )}

      {/* Main Two-Column Asymmetric Scholarly Workspace (65% Results / 35% Reading Inspector) */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Paper Results List */}
        <div className="lg:col-span-7 xl:col-span-8">
          {isSearching ? (
            <div className="bg-white border border-[#E5E2DA] rounded-lg divide-y divide-[#EFECE4]">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="p-6 animate-pulse space-y-3">
                  <div className="h-5 bg-[#EFECE4] rounded w-3/4" />
                  <div className="h-3.5 bg-[#F5F3EE] rounded w-1/2" />
                  <div className="h-12 bg-[#FAF9F6] rounded w-full" />
                </div>
              ))}
            </div>
          ) : papers.length === 0 ? (
            <div className="bg-white border border-[#E5E2DA] rounded-lg p-12 text-center">
              <h2 className="font-editorial text-xl font-medium text-[#18181B]">
                No matching papers found
              </h2>
              <p className="mt-2 text-sm text-[#57534E] max-w-md mx-auto">
                Try broadening your research query, switching source scope to All Sources, or resetting the discipline filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setInputQuery('');
                  onSearch('', 'all', 'All');
                }}
                className="mt-5 px-4 py-2 text-sm font-medium text-[#1D4ED8] bg-[#FAF9F6] border border-[#D6D3CB] hover:border-[#1D4ED8] rounded-md transition-colors"
              >
                Reset Search Filters
              </button>
            </div>
          ) : (
            <div
              data-testid="paper-results-list"
              className="bg-white border border-[#E5E2DA] rounded-lg divide-y divide-[#EFECE4]"
            >
              {papers.map((paper, index) => {
                const isSelected = selectedPaper?.id === paper.id;
                return (
                  <article
                    key={paper.id}
                    className={`p-5 sm:p-6 transition-colors ${
                      isSelected ? 'bg-[#F8FAFC]' : 'hover:bg-[#FCFBF9]'
                    }`}
                  >
                    {/* Quiet 1-line text kicker with middot separators (Zero-Pill Discipline) */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#57534E]">
                      <span className="font-mono tabular-nums text-[#78716C]">
                        [{index + 1}]
                      </span>
                      <span>{paper.field}</span>
                      <span aria-hidden="true">·</span>
                      <span>{paper.venue}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{paper.year}</span>
                      {paper.citationsCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {paper.citationsCount.toLocaleString()} citations
                          </span>
                        </>
                      )}
                      {typeof paper.similarityScore === 'number' && searchQuery && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-[#1D4ED8]">
                            {Math.round(paper.similarityScore * 100)}% relevance
                          </span>
                        </>
                      )}
                    </div>

                    {/* Title Button */}
                    <h2 className="mt-1.5 font-editorial text-lg sm:text-[1.18rem] font-medium leading-snug text-[#18181B]">
                      <button
                        type="button"
                        onClick={() => setSelectedPaperId(paper.id)}
                        className="text-left hover:text-[#1D4ED8] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] rounded-sm"
                      >
                        {paper.title}
                      </button>
                    </h2>

                    {/* Authors */}
                    <p className="mt-1 text-xs text-[#57534E]">
                      {formatShortAuthors(paper.authors)}
                      <span className="mx-2 text-[#D6D3CB]" aria-hidden="true">
                        /
                      </span>
                      <span className="text-[#78716C]">{paper.source}</span>
                    </p>

                    {/* Abstract Excerpt */}
                    <p className="mt-3 text-sm text-[#3F3F46] leading-relaxed line-clamp-3">
                      {paper.abstract}
                    </p>

                    {/* Action Row */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
                        <button
                          type="button"
                          onClick={() => onOpenSummarizer(paper)}
                          className="inline-flex items-center gap-1.5 text-[#1D4ED8] hover:text-[#1E40AF] transition-colors whitespace-nowrap"
                        >
                          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{paper.summary ? 'View Summary' : 'Summarize'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenCitations(paper)}
                          className="inline-flex items-center gap-1.5 text-[#57534E] hover:text-[#18181B] transition-colors whitespace-nowrap"
                        >
                          <Quote className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Cite</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onExploreTopic(paper.tags[0] || paper.field)}
                          className="text-[#57534E] hover:text-[#18181B] transition-colors whitespace-nowrap"
                        >
                          Explore Topic
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={savingPaperId === paper.id}
                        aria-label={
                          paper.saved
                            ? `Remove "${paper.title}" from library`
                            : `Save "${paper.title}" to library`
                        }
                        onClick={() =>
                          handleSaveClick(paper, paper.saved ? null : targetCollectionId || null)
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                          paper.saved
                            ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
                            : 'bg-white border-[#D6D3CB] text-[#18181B] hover:border-[#1D4ED8] hover:text-[#1D4ED8]'
                        }`}
                      >
                        {paper.saved ? (
                          <>
                            <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Saved</span>
                          </>
                        ) : (
                          <>
                            <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Save to Library</span>
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Sticky Archival Paper Inspector */}
        <aside className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24">
          {selectedPaper ? (
            <div className="bg-white border border-[#E5E2DA] rounded-lg p-6 lg:max-h-[calc(100vh-7.5rem)] lg:overflow-y-auto">
              <div className="text-xs text-[#57534E]">
                Selected Paper · <span className="font-mono tabular-nums">{selectedPaper.year}</span>
              </div>

              <h3 className="mt-2 font-editorial text-xl font-medium text-[#18181B] leading-snug">
                {selectedPaper.title}
              </h3>

              <p className="mt-2 text-xs text-[#57534E] leading-relaxed">
                {selectedPaper.authors.join(', ')}
              </p>

              {/* Primary Actions immediately reachable above the fold */}
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onOpenSummarizer(selectedPaper)}
                  className="flex-1 px-3.5 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap"
                >
                  Open in Summarizer
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyQuickCitation(selectedPaper)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#18181B] bg-[#FAF9F6] border border-[#D6D3CB] hover:border-[#1D4ED8] rounded-md transition-colors whitespace-nowrap"
                >
                  {copiedId === selectedPaper.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
                      <span>Copied APA</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy APA</span>
                    </>
                  )}
                </button>
              </div>

              {/* Accession Metadata Definition List */}
              <dl className="mt-5 pt-4 border-t border-[#EFECE4] grid grid-cols-2 gap-y-3 gap-x-4 text-xs">
                <div>
                  <dt className="text-[#78716C]">Publication Venue</dt>
                  <dd className="mt-0.5 text-[#18181B] font-medium">{selectedPaper.venue}</dd>
                </div>
                <div>
                  <dt className="text-[#78716C]">Discipline</dt>
                  <dd className="mt-0.5 text-[#18181B] font-medium">{selectedPaper.field}</dd>
                </div>
                <div>
                  <dt className="text-[#78716C]">Citations</dt>
                  <dd className="mt-0.5 text-[#18181B] font-mono tabular-nums">
                    {selectedPaper.citationsCount.toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#78716C]">DOI / Identifier</dt>
                  <dd className="mt-0.5 text-[#18181B] font-mono truncate" title={selectedPaper.doi ?? 'Not assigned'}>
                    {selectedPaper.doi ?? 'Not assigned'}
                  </dd>
                </div>
              </dl>

              {/* Full Abstract */}
              <div className="mt-5 pt-4 border-t border-[#EFECE4]">
                <h4 className="text-xs font-semibold text-[#18181B]">Abstract</h4>
                <p className="mt-2 text-sm text-[#3F3F46] leading-relaxed">
                  {selectedPaper.abstract}
                </p>
              </div>

              {/* Keywords as clean unboxed typographic list */}
              {selectedPaper.tags.length > 0 && (
                <div className="mt-4 text-xs text-[#57534E]">
                  <span className="text-[#78716C]">Keywords: </span>
                  {selectedPaper.tags.join(' · ')}
                </div>
              )}

              {/* Collection Assignment & External Link */}
              <div className="mt-5 pt-4 border-t border-[#EFECE4] space-y-3">
                <div className="flex items-center gap-2">
                  <label htmlFor="inspector-collection-select" className="text-xs text-[#57534E] shrink-0">
                    Collection:
                  </label>
                  <select
                    id="inspector-collection-select"
                    value={selectedPaper.collectionId ?? targetCollectionId}
                    onChange={(e) => {
                      const nextCol = e.target.value || null;
                      setTargetCollectionId(e.target.value);
                      if (selectedPaper.saved) {
                        void handleSaveClick(selectedPaper, nextCol);
                      }
                    }}
                    className="flex-1 h-9 px-2.5 text-xs bg-[#FAF9F6] border border-[#D6D3CB] rounded-md text-[#18181B] focus:outline-none focus:border-[#1D4ED8]"
                  >
                    <option value="">Unsorted Library</option>
                    {collections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {isSafeHttpUrl(selectedPaper.url) && (
                  <a
                    href={selectedPaper.url!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-[#1D4ED8] hover:underline underline-offset-2 pt-1"
                  >
                    <span>Open original source</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[#E5E2DA] rounded-lg p-6 text-sm text-[#57534E]">
              Select a paper from the list to inspect its full abstract, bibliographic metadata, and quick actions.
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
