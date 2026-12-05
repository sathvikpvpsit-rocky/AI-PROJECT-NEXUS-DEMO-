import { useEffect, useState } from 'react';
import { Check, Copy, Download, Sparkles } from 'lucide-react';
import type { CitationStyle, InTextCitationSuggestion, Paper } from '../types/research';
import { formatBibliography, formatShortAuthors } from '../utils/citations';
import { researchApi } from '../lib/api';

interface CitationsViewProps {
  papers: Paper[];
  initialPaperId: string | null;
}

const STYLES: Array<{ id: CitationStyle; label: string }> = [
  { id: 'apa', label: 'APA 7th' },
  { id: 'mla', label: 'MLA 9th' },
  { id: 'ieee', label: 'IEEE' },
  { id: 'chicago', label: 'Chicago 17th' },
  { id: 'bibtex', label: 'BibTeX' },
];

export function CitationsView({ papers, initialPaperId }: CitationsViewProps) {
  const [style, setStyle] = useState<CitationStyle>('apa');
  const [savedOnly, setSavedOnly] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    if (initialPaperId) return [initialPaperId];
    return papers.filter((p) => p.saved).slice(0, 3).map((p) => p.id);
  });
  const [copiedBib, setCopiedBib] = useState(false);

  // In-Text Citation Drafting Assistant state
  const [focusPaperId, setFocusPaperId] = useState<string>(
    initialPaperId || papers[0]?.id || ''
  );
  const [contextNote, setContextNote] = useState('');
  const [suggestion, setSuggestion] = useState<InTextCitationSuggestion | null>(null);
  const [isDrafting, setIsDrafting] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);

  useEffect(() => {
    if (initialPaperId) {
      setSelectedIds((prev) =>
        prev.includes(initialPaperId) ? prev : [initialPaperId, ...prev]
      );
      setFocusPaperId(initialPaperId);
    }
  }, [initialPaperId]);

  const visiblePapers = savedOnly ? papers.filter((p) => p.saved) : papers;
  const selectedPapers = papers.filter((p) => selectedIds.includes(p.id));
  const formattedOutput = formatBibliography(selectedPapers, style);
  const focusPaper = papers.find((p) => p.id === focusPaperId) ?? selectedPapers[0] ?? papers[0] ?? null;

  const togglePaper = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopyAll = async () => {
    if (!formattedOutput) return;
    try {
      await navigator.clipboard.writeText(formattedOutput);
      setCopiedBib(true);
      setTimeout(() => setCopiedBib(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownload = (ext: 'bib' | 'txt') => {
    const content =
      ext === 'bib'
        ? formatBibliography(selectedPapers, 'bibtex')
        : formatBibliography(selectedPapers, style);
    if (!content) return;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `research-nexus-references.${ext}`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDraftInText = async () => {
    if (!focusPaper) return;
    setIsDrafting(true);
    setDraftError(null);
    try {
      const res = await researchApi.draftInTextCitation(focusPaper, style, contextNote);
      setSuggestion(res.suggestion);
    } catch (err) {
      setDraftError(
        err instanceof Error ? err.message : 'Unable to draft in-text citation.'
      );
    } finally {
      setIsDrafting(false);
    }
  };

  const copySnippet = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSnippet(key);
      setTimeout(() => setCopiedSnippet(null), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E5E2DA]">
        <div>
          <h1 className="font-editorial text-3xl font-medium tracking-tight text-[#18181B]">
            Citation & Bibliography Studio
          </h1>
          <p className="mt-1.5 text-sm text-[#57534E] max-w-2xl">
            Format verified references in APA, MLA, IEEE, Chicago, or BibTeX, export clean bibliographies, and draft scholarly in-text citations.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Citation format style"
          className="flex flex-wrap items-center gap-1 p-1 bg-[#F1EFE9] rounded-lg w-fit"
        >
          {STYLES.map((item) => {
            const active = style === item.id;
            return (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setStyle(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#18181B] shadow-xs'
                    : 'text-[#57534E] hover:text-[#18181B]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Paper Multi-Select */}
        <div className="lg:col-span-5 bg-white border border-[#E5E2DA] rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-[#EFECE4] flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#18181B] font-mono tabular-nums">
              {selectedPapers.length} selected
            </span>
            <div className="flex items-center gap-3 text-xs">
              <label className="inline-flex items-center gap-1.5 text-[#57534E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={savedOnly}
                  onChange={(e) => setSavedOnly(e.target.checked)}
                  className="rounded border-[#D6D3CB] text-[#1D4ED8] focus:ring-[#1D4ED8]"
                />
                <span>Saved only</span>
              </label>
              <button
                type="button"
                onClick={() => setSelectedIds(visiblePapers.map((p) => p.id))}
                className="text-[#1D4ED8] hover:underline"
              >
                Select all
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-[#57534E] hover:text-[#18181B]"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="max-h-[560px] overflow-y-auto divide-y divide-[#EFECE4]">
            {visiblePapers.map((paper) => {
              const checked = selectedIds.includes(paper.id);
              return (
                <label
                  key={paper.id}
                  className={`flex items-start gap-3 p-4 cursor-pointer transition-colors ${
                    checked ? 'bg-[#F8FAFC]' : 'hover:bg-[#FCFBF9]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => togglePaper(paper.id)}
                    className="mt-1 rounded border-[#D6D3CB] text-[#1D4ED8] focus:ring-[#1D4ED8]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-[#18181B] leading-snug">
                      {paper.title}
                    </div>
                    <div className="mt-1 text-xs text-[#57534E]">
                      {formatShortAuthors(paper.authors)} ·{' '}
                      <span className="font-mono tabular-nums">{paper.year}</span> · {paper.venue}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        {/* Right Column: Live Formatted Bibliography + In-Text Assistant */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-[#E5E2DA] rounded-lg p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EFECE4]">
              <div>
                <h2 className="font-editorial text-xl font-medium text-[#18181B]">
                  Formatted Bibliography ({STYLES.find((s) => s.id === style)?.label})
                </h2>
                <p className="text-xs text-[#57534E] mt-0.5">
                  Updates deterministically as you select papers or change citation style
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!formattedOutput}
                  onClick={handleCopyAll}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
                >
                  {copiedBib ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy All</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={selectedPapers.length === 0}
                  onClick={() => handleDownload('bib')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#18181B] bg-[#FAF9F6] border border-[#D6D3CB] hover:border-[#1D4ED8] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Export .bib</span>
                </button>

                <button
                  type="button"
                  disabled={selectedPapers.length === 0}
                  onClick={() => handleDownload('txt')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#18181B] bg-[#FAF9F6] border border-[#D6D3CB] hover:border-[#1D4ED8] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Export .txt</span>
                </button>
              </div>
            </div>

            {selectedPapers.length === 0 ? (
              <p className="mt-6 text-sm text-[#57534E]">
                Select one or more papers on the left to generate formatted references.
              </p>
            ) : (
              <pre
                data-testid="bibliography-output"
                className={`mt-5 p-4 bg-[#FAF9F6] border border-[#EFECE4] rounded-md whitespace-pre-wrap break-words leading-relaxed max-h-[340px] overflow-y-auto ${
                  style === 'bibtex'
                    ? 'font-mono text-xs text-[#18181B]'
                    : 'font-sans text-sm text-[#27272A]'
                }`}
              >
                {formattedOutput}
              </pre>
            )}
          </div>

          {/* AI In-Text Citation Drafting Assistant */}
          <div className="bg-white border border-[#E5E2DA] rounded-lg p-6">
            <h3 className="font-editorial text-lg font-medium text-[#18181B]">
              In-Text Citation Assistant
            </h3>
            <p className="mt-1 text-xs text-[#57534E]">
              Draft publication-ready narrative citations, parenthetical citations, and literature review sentences for a specific paper.
            </p>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="intext-paper-select"
                  className="block text-xs font-medium text-[#18181B] mb-1"
                >
                  Target Paper
                </label>
                <select
                  id="intext-paper-select"
                  value={focusPaper?.id ?? ''}
                  onChange={(e) => setFocusPaperId(e.target.value)}
                  className="w-full h-10 px-3 bg-[#FAF9F6] border border-[#D6D3CB] rounded-md text-xs text-[#18181B] focus:outline-none focus:border-[#1D4ED8]"
                >
                  {papers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.year})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="intext-context-input"
                  className="block text-xs font-medium text-[#18181B] mb-1"
                >
                  Manuscript Context (Optional)
                </label>
                <input
                  id="intext-context-input"
                  type="text"
                  value={contextNote}
                  onChange={(e) => setContextNote(e.target.value)}
                  placeholder="e.g., Comparing factual grounding methods"
                  className="w-full h-10 px-3 bg-[#FAF9F6] border border-[#D6D3CB] rounded-md text-xs text-[#18181B] placeholder:text-[#78716C] focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={!focusPaper || isDrafting}
              onClick={handleDraftInText}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-md transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isDrafting ? 'Drafting Examples...' : 'Draft In-Text Citations'}</span>
            </button>

            {draftError && (
              <p role="alert" className="mt-3 text-xs text-[#DC2626]">
                {draftError}
              </p>
            )}

            {suggestion && (
              <div className="mt-5 pt-4 border-t border-[#EFECE4] space-y-4">
                {[
                  { key: 'narrative', label: 'Narrative Citation', text: suggestion.narrative },
                  {
                    key: 'parenthetical',
                    label: 'Parenthetical Citation',
                    text: suggestion.parenthetical,
                  },
                  {
                    key: 'lit',
                    label: 'Literature Review Excerpt',
                    text: suggestion.literatureReviewSentence,
                  },
                ].map((item) => (
                  <div key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#57534E]">{item.label}</span>
                      <button
                        type="button"
                        onClick={() => copySnippet(item.key, item.text)}
                        className="text-xs text-[#1D4ED8] hover:underline"
                      >
                        {copiedSnippet === item.key ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <p className="text-sm text-[#27272A] leading-relaxed">{item.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
