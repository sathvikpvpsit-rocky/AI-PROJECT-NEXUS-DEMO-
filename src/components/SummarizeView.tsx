import { useEffect, useState } from 'react';
import { ArrowRight, RefreshCw, Send, Sparkles } from 'lucide-react';
import type { Paper, PaperSummary, QaMessage } from '../types/research';
import { formatShortAuthors } from '../utils/citations';
import { researchApi } from '../lib/api';

interface SummarizeViewProps {
  papers: Paper[];
  initialPaperId: string | null;
  onPaperSummaryUpdated: (paperId: string, summary: PaperSummary) => void;
  onExploreTopic: (topic: string) => void;
}

export function SummarizeView({
  papers,
  initialPaperId,
  onPaperSummaryUpdated,
  onExploreTopic,
}: SummarizeViewProps) {
  const [mode, setMode] = useState<'library' | 'custom'>('library');
  const [selectedId, setSelectedId] = useState<string>(
    initialPaperId || papers[0]?.id || ''
  );
  const [paperFilter, setPaperFilter] = useState('');

  // Custom paste state
  const [customTitle, setCustomTitle] = useState('');
  const [customText, setCustomText] = useState('');
  const [customSummary, setCustomSummary] = useState<PaperSummary | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Generation state
  const [isGenerating, setIsGenerating] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Ask-This-Paper Q&A state
  const [qaMessages, setQaMessages] = useState<QaMessage[]>([]);
  const [qaInput, setQaInput] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [qaError, setQaError] = useState<string | null>(null);

  useEffect(() => {
    if (initialPaperId && papers.some((p) => p.id === initialPaperId)) {
      setSelectedId(initialPaperId);
      setMode('library');
    }
  }, [initialPaperId, papers]);

  useEffect(() => {
    setQaMessages([]);
    setQaError(null);
    setApiError(null);
  }, [selectedId, mode]);

  const selectedPaper = papers.find((p) => p.id === selectedId) ?? papers[0] ?? null;
  const activeSummary = mode === 'library' ? selectedPaper?.summary ?? null : customSummary;

  const filteredPapers = papers.filter((p) => {
    const q = paperFilter.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      p.authors.some((a) => a.toLowerCase().includes(q)) ||
      p.field.toLowerCase().includes(q)
    );
  });

  const handleGenerateSummary = async (forceRefresh = false) => {
    setValidationError(null);
    setApiError(null);

    if (mode === 'custom') {
      if (customText.trim().length < 40) {
        setValidationError('Paste at least 40 characters of an abstract or paper excerpt to summarize.');
        return;
      }
      setIsGenerating(true);
      try {
        const res = await researchApi.summarizePaper({
          title: customTitle.trim() || 'Custom Manuscript Excerpt',
          text: customText.trim(),
          forceRefresh: true,
        });
        setCustomSummary(res.summary);
      } catch (err) {
        setApiError(err instanceof Error ? err.message : 'Failed to summarize text.');
      } finally {
        setIsGenerating(false);
      }
      return;
    }

    if (!selectedPaper) return;
    setIsGenerating(true);
    try {
      const res = await researchApi.summarizePaper({
        paperId: selectedPaper.id,
        title: selectedPaper.title,
        authors: selectedPaper.authors,
        year: selectedPaper.year,
        venue: selectedPaper.venue,
        text: selectedPaper.abstract,
        forceRefresh,
      });
      onPaperSummaryUpdated(selectedPaper.id, res.summary);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Failed to generate paper summary.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAskQuestion = async (questionOverride?: string) => {
    const question = (questionOverride ?? qaInput).trim();
    if (!question) return;

    const title = mode === 'library' ? selectedPaper?.title ?? '' : customTitle || 'Custom Manuscript';
    const abstract = mode === 'library' ? selectedPaper?.abstract ?? '' : customText.trim();
    if (!abstract) {
      setQaError('Provide paper text before asking questions.');
      return;
    }

    setQaError(null);
    const userMsg: QaMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: question,
    };
    const nextHistory = [...qaMessages, userMsg];
    setQaMessages(nextHistory);
    setQaInput('');
    setIsAsking(true);

    try {
      const res = await researchApi.askPaper({
        title,
        abstract,
        question,
        history: qaMessages.map((m) => ({ role: m.role, content: m.content })),
      });
      setQaMessages([
        ...nextHistory,
        { id: `a-${Date.now()}`, role: 'assistant', content: res.answer },
      ]);
    } catch (err) {
      setQaError(err instanceof Error ? err.message : 'Unable to answer question right now.');
    } finally {
      setIsAsking(false);
    }
  };

  return (
    <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E5E2DA]">
        <div>
          <h1 className="font-editorial text-3xl font-medium tracking-tight text-[#18181B]">
            Paper Summarization Studio
          </h1>
          <p className="mt-1.5 text-sm text-[#57534E] max-w-2xl">
            Extract structured research questions, methodologies, empirical findings, and limitations from indexed papers or pasted manuscripts.
          </p>
        </div>

        <div
          role="group"
          aria-label="Summarizer input source"
          className="flex items-center gap-1 p-1 bg-[#F1EFE9] rounded-lg w-fit shrink-0"
        >
          <button
            type="button"
            onClick={() => setMode('library')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'library'
                ? 'bg-white text-[#18181B] shadow-xs'
                : 'text-[#57534E] hover:text-[#18181B]'
            }`}
          >
            Indexed Papers
          </button>
          <button
            type="button"
            onClick={() => setMode('custom')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'custom'
                ? 'bg-white text-[#18181B] shadow-xs'
                : 'text-[#57534E] hover:text-[#18181B]'
            }`}
          >
            Paste Manuscript
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Paper Picker or Custom Text Form */}
        <div className="lg:col-span-4 space-y-4">
          {mode === 'library' ? (
            <div className="bg-white border border-[#E5E2DA] rounded-lg overflow-hidden">
              <div className="p-4 border-b border-[#EFECE4]">
                <label htmlFor="summarize-paper-filter" className="sr-only">
                  Filter papers to summarize
                </label>
                <input
                  id="summarize-paper-filter"
                  type="text"
                  value={paperFilter}
                  onChange={(e) => setPaperFilter(e.target.value)}
                  placeholder="Filter papers by title or author..."
                  className="w-full h-9 px-3 bg-[#FAF9F6] border border-[#D6D3CB] rounded-md text-xs text-[#18181B] placeholder:text-[#78716C] focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
              <div className="max-h-[540px] overflow-y-auto divide-y divide-[#EFECE4]">
                {filteredPapers.map((paper) => {
                  const active = selectedPaper?.id === paper.id;
                  return (
                    <button
                      key={paper.id}
                      type="button"
                      onClick={() => setSelectedId(paper.id)}
                      className={`w-full text-left p-4 transition-colors ${
                        active ? 'bg-[#F8FAFC]' : 'hover:bg-[#FCFBF9]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-[#78716C]">
                        <span className="font-mono tabular-nums">{paper.year}</span>
                        <span>{paper.summary ? 'Summary ready' : 'Not summarized'}</span>
                      </div>
                      <p
                        className={`mt-1 text-sm font-medium leading-snug ${
                          active ? 'text-[#1D4ED8]' : 'text-[#18181B]'
                        }`}
                      >
                        {paper.title}
                      </p>
                      <p className="mt-1 text-xs text-[#57534E] truncate">
                        {formatShortAuthors(paper.authors)} · {paper.venue}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[#E5E2DA] rounded-lg p-5 space-y-4">
              <div>
                <label
                  htmlFor="custom-paper-title"
                  className="block text-xs font-medium text-[#18181B] mb-1.5"
                >
                  Manuscript Title (Optional)
                </label>
                <input
                  id="custom-paper-title"
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="e.g., Scaling Laws for Neural Language Models"
                  className="w-full h-10 px-3 bg-[#FAF9F6] border border-[#D6D3CB] rounded-md text-sm text-[#18181B] focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div>
                <label
                  htmlFor="custom-paper-text"
                  className="block text-xs font-medium text-[#18181B] mb-1.5"
                >
                  Abstract or Paper Section
                </label>
                <textarea
                  id="custom-paper-text"
                  rows={11}
                  value={customText}
                  onChange={(e) => {
                    setCustomText(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  placeholder="Paste an academic abstract, methodology section, or full excerpt..."
                  className="w-full p-3 bg-[#FAF9F6] border border-[#D6D3CB] rounded-md text-sm text-[#18181B] leading-relaxed focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              {validationError && (
                <p role="alert" className="text-xs text-[#DC2626]">
                  {validationError}
                </p>
              )}

              <button
                type="button"
                disabled={isGenerating}
                onClick={() => handleGenerateSummary(true)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md transition-colors"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>{isGenerating ? 'Analyzing Manuscript...' : 'Generate Structured Summary'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Structured Summary Report & Ask-This-Paper Q&A */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-[#E5E2DA] rounded-lg p-6 sm:p-8">
            {mode === 'library' && selectedPaper ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#EFECE4]">
                  <div>
                    <div className="text-xs text-[#57534E]">
                      {selectedPaper.field} · {selectedPaper.venue} ·{' '}
                      <span className="font-mono tabular-nums">{selectedPaper.year}</span>
                    </div>
                    <h2 className="mt-1.5 font-editorial text-2xl font-medium text-[#18181B] leading-snug">
                      {selectedPaper.title}
                    </h2>
                    <p className="mt-1.5 text-xs text-[#57534E]">
                      {selectedPaper.authors.join(', ')}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => handleGenerateSummary(Boolean(activeSummary))}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    {activeSummary ? (
                      <>
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>{isGenerating ? 'Refreshing...' : 'Regenerate Summary'}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isGenerating ? 'Summarizing...' : 'Generate Summary'}</span>
                      </>
                    )}
                  </button>
                </div>
              </>
            ) : mode === 'custom' ? (
              <div className="pb-4 border-b border-[#EFECE4]">
                <h2 className="font-editorial text-2xl font-medium text-[#18181B]">
                  {customTitle.trim() || 'Custom Manuscript Analysis'}
                </h2>
              </div>
            ) : null}

            {apiError && (
              <div
                role="alert"
                className="mt-5 p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-md text-sm text-[#991B1B]"
              >
                {apiError}
              </div>
            )}

            {isGenerating ? (
              <div className="mt-6 space-y-5 animate-pulse">
                <div className="h-4 bg-[#EFECE4] rounded w-1/3" />
                <div className="h-16 bg-[#FAF9F6] rounded w-full" />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="h-24 bg-[#FAF9F6] rounded" />
                  <div className="h-24 bg-[#FAF9F6] rounded" />
                </div>
              </div>
            ) : activeSummary ? (
              <div className="mt-6 space-y-7 max-w-prose">
                <div>
                  <h3 className="text-xs font-semibold text-[#78716C] tracking-wide mb-2">
                    01. Executive Synthesis
                  </h3>
                  <p className="text-[15px] text-[#18181B] leading-relaxed">
                    {activeSummary.executiveSynthesis}
                  </p>
                </div>

                <div className="pt-5 border-t border-[#EFECE4] grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-xs font-semibold text-[#78716C] tracking-wide mb-2">
                      02. Research Question
                    </h3>
                    <p className="text-sm text-[#27272A] leading-relaxed">
                      {activeSummary.researchQuestion}
                    </p>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-[#78716C] tracking-wide mb-2">
                      03. Methodology
                    </h3>
                    <p className="text-sm text-[#27272A] leading-relaxed">
                      {activeSummary.methodology}
                    </p>
                  </div>
                </div>

                <div className="pt-5 border-t border-[#EFECE4]">
                  <h3 className="text-xs font-semibold text-[#78716C] tracking-wide mb-3">
                    04. Key Empirical Findings
                  </h3>
                  <ul className="space-y-2.5 text-sm text-[#27272A] leading-relaxed">
                    {activeSummary.keyFindings.map((finding, idx) => (
                      <li key={idx} className="flex gap-3">
                        <span className="font-mono text-xs text-[#1D4ED8] tabular-nums pt-0.5">
                          0{idx + 1}
                        </span>
                        <span>{finding}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-5 border-t border-[#EFECE4]">
                  <h3 className="text-xs font-semibold text-[#78716C] tracking-wide mb-3">
                    05. Limitations & Boundaries
                  </h3>
                  <ul className="space-y-2 text-sm text-[#44403C] leading-relaxed">
                    {activeSummary.limitations.map((lim, idx) => (
                      <li key={idx} className="flex gap-3">
                        <span className="text-[#92400E]" aria-hidden="true">
                          —
                        </span>
                        <span>{lim}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {activeSummary.followUpQuestions.length > 0 && (
                  <div className="pt-5 border-t border-[#EFECE4]">
                    <h3 className="text-xs font-semibold text-[#78716C] tracking-wide mb-3">
                      06. Suggested Follow-Up Inquiries
                    </h3>
                    <div className="space-y-2">
                      {activeSummary.followUpQuestions.map((q, idx) => (
                        <div
                          key={idx}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2 border-b border-[#F5F3EE] last:border-b-0"
                        >
                          <span className="text-sm text-[#27272A]">{q}</span>
                          <div className="flex items-center gap-3 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleAskQuestion(q)}
                              className="text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
                            >
                              Ask Paper
                            </button>
                            <button
                              type="button"
                              onClick={() => onExploreTopic(q.slice(0, 80))}
                              className="inline-flex items-center gap-1 text-xs text-[#57534E] hover:text-[#18181B] whitespace-nowrap"
                            >
                              <span>Map Topic</span>
                              <ArrowRight className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-6 py-8">
                <p className="text-sm text-[#3F3F46] leading-relaxed max-w-prose">
                  {mode === 'library' && selectedPaper
                    ? selectedPaper.abstract
                    : 'Paste an abstract or paper excerpt on the left and click Generate Structured Summary to produce a scholarly breakdown.'}
                </p>
                {mode === 'library' && selectedPaper && (
                  <p className="mt-4 text-xs text-[#78716C]">
                    Click <strong className="text-[#18181B]">Generate Summary</strong> above to extract the research question, methodology, key findings, and limitations using generative AI.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Grounded Q&A Panel */}
          <div className="bg-white border border-[#E5E2DA] rounded-lg p-6">
            <h3 className="font-editorial text-lg font-medium text-[#18181B]">
              Ask This Paper
            </h3>
            <p className="mt-1 text-xs text-[#57534E]">
              Interrogate methods, assumptions, or definitions strictly grounded in the paper text.
            </p>

            {qaMessages.length > 0 && (
              <div className="mt-4 space-y-4 max-h-72 overflow-y-auto pr-1">
                {qaMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-3.5 rounded-md text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#FAF9F6] text-[#18181B] font-medium'
                        : 'bg-white border border-[#EFECE4] text-[#27272A]'
                    }`}
                  >
                    <div className="text-[11px] text-[#78716C] mb-1">
                      {msg.role === 'user' ? 'Researcher' : 'Research Nexus'}
                    </div>
                    {msg.content}
                  </div>
                ))}
              </div>
            )}

            {qaError && (
              <p role="alert" className="mt-3 text-xs text-[#DC2626]">
                {qaError}
              </p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAskQuestion();
              }}
              className="mt-4 flex gap-2"
            >
              <label htmlFor="ask-paper-input" className="sr-only">
                Ask a question about this paper
              </label>
              <input
                id="ask-paper-input"
                type="text"
                value={qaInput}
                onChange={(e) => setQaInput(e.target.value)}
                placeholder="e.g., What baseline models did the authors outperform?"
                className="flex-1 h-10 px-3 bg-[#FAF9F6] border border-[#D6D3CB] rounded-md text-sm text-[#18181B] placeholder:text-[#78716C] focus:outline-none focus:border-[#1D4ED8]"
              />
              <button
                type="submit"
                disabled={isAsking || !qaInput.trim()}
                className="inline-flex items-center gap-1.5 px-4 h-10 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isAsking ? 'Answering...' : 'Ask'}</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
