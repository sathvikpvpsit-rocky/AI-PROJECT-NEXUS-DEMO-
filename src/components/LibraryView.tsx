import { useMemo, useState } from 'react';
import {
  BookOpen,
  FileText,
  FolderPlus,
  Quote,
  Search,
  StickyNote,
  Trash2,
} from 'lucide-react';
import type { Collection, Paper, ResearchNote } from '../types/research';
import { formatShortAuthors } from '../utils/citations';

interface LibraryViewProps {
  papers: Paper[];
  collections: Collection[];
  notes: ResearchNote[];
  onCreateCollection: (name: string, description: string) => Promise<void>;
  onDeleteCollection: (id: string) => Promise<void>;
  onUpdatePaperLibrary: (
    paper: Paper,
    saved: boolean,
    collectionId: string | null
  ) => Promise<void>;
  onCreateNote: (paperId: string, content: string) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
  onOpenSummarizer: (paper: Paper) => void;
  onOpenCitations: (paper: Paper) => void;
  onOpenAddPaper: () => void;
}

export function LibraryView({
  papers,
  collections,
  notes,
  onCreateCollection,
  onDeleteCollection,
  onUpdatePaperLibrary,
  onCreateNote,
  onDeleteNote,
  onOpenSummarizer,
  onOpenCitations,
  onOpenAddPaper,
}: LibraryViewProps) {
  const [activeCollectionId, setActiveCollectionId] = useState<string>('saved');
  const [filterText, setFilterText] = useState('');
  const [selectedPaperId, setSelectedPaperId] = useState<string | null>(
    papers.find((p) => p.saved)?.id ?? null
  );

  // New collection form state
  const [showNewCollectionForm, setShowNewCollectionForm] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColDesc, setNewColDesc] = useState('');
  const [colError, setColError] = useState<string | null>(null);
  const [isCreatingCol, setIsCreatingCol] = useState(false);

  // New note form state
  const [noteInput, setNoteInput] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [isSavingNote, setIsSavingNote] = useState(false);

  const savedPapers = useMemo(() => papers.filter((p) => p.saved), [papers]);

  const visiblePapers = useMemo(() => {
    const base =
      activeCollectionId === 'saved'
        ? savedPapers
        : activeCollectionId === 'all'
          ? papers
          : savedPapers.filter((p) => p.collectionId === activeCollectionId);

    const q = filterText.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.authors.some((a) => a.toLowerCase().includes(q)) ||
        p.venue.toLowerCase().includes(q) ||
        p.field.toLowerCase().includes(q)
    );
  }, [activeCollectionId, filterText, papers, savedPapers]);

  const selectedPaper =
    visiblePapers.find((p) => p.id === selectedPaperId) ?? visiblePapers[0] ?? null;

  const selectedPaperNotes = useMemo(
    () => (selectedPaper ? notes.filter((n) => n.paperId === selectedPaper.id) : []),
    [notes, selectedPaper]
  );

  const handleCreateCollectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newColName.trim();
    if (trimmed.length < 2) {
      setColError('Collection name must be at least 2 characters.');
      return;
    }
    setColError(null);
    setIsCreatingCol(true);
    try {
      await onCreateCollection(trimmed, newColDesc.trim());
      setNewColName('');
      setNewColDesc('');
      setShowNewCollectionForm(false);
    } catch (err) {
      setColError(err instanceof Error ? err.message : 'Unable to create collection.');
    } finally {
      setIsCreatingCol(false);
    }
  };

  const handleAddNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPaper) return;
    const trimmed = noteInput.trim();
    if (trimmed.length < 2) {
      setNoteError('Enter a research note before saving.');
      return;
    }
    setNoteError(null);
    setIsSavingNote(true);
    try {
      await onCreateNote(selectedPaper.id, trimmed);
      setNoteInput('');
    } catch (err) {
      setNoteError(err instanceof Error ? err.message : 'Unable to save note.');
    } finally {
      setIsSavingNote(false);
    }
  };

  const activeCollectionTitle =
    activeCollectionId === 'saved'
      ? 'All Saved Papers'
      : activeCollectionId === 'all'
        ? 'Complete Indexed Corpus'
        : collections.find((c) => c.id === activeCollectionId)?.name ?? 'Collection';

  return (
    <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E5E2DA]">
        <div>
          <h1 className="font-editorial text-3xl font-medium tracking-tight text-[#18181B]">
            Knowledge Library & Collections
          </h1>
          <p className="mt-1.5 text-sm text-[#57534E]">
            Organize saved literature into thematic collections and capture persistent research notes stored in SQLite.
          </p>
        </div>

        <div className="flex items-center gap-6 text-xs text-[#57534E] font-mono tabular-nums">
          <span>{savedPapers.length} saved</span>
          <span>{collections.length} collections</span>
          <span>{notes.length} notes</span>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Sidebar: Collections */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="bg-white border border-[#E5E2DA] rounded-lg p-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFECE4]">
              <h2 className="text-xs font-semibold text-[#18181B] tracking-wide">
                Collections
              </h2>
              <button
                type="button"
                aria-label="Create new collection"
                onClick={() => {
                  setShowNewCollectionForm((prev) => !prev);
                  setColError(null);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline"
              >
                <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>New</span>
              </button>
            </div>

            {showNewCollectionForm && (
              <form
                onSubmit={handleCreateCollectionSubmit}
                className="mt-3 pb-3 border-b border-[#EFECE4] space-y-2.5"
              >
                <div>
                  <label htmlFor="new-collection-name" className="sr-only">
                    Collection name
                  </label>
                  <input
                    id="new-collection-name"
                    type="text"
                    value={newColName}
                    onChange={(e) => setNewColName(e.target.value)}
                    placeholder="Collection name"
                    className="w-full h-9 px-2.5 bg-[#FAF9F6] border border-[#D6D3CB] rounded-md text-xs text-[#18181B] focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <div>
                  <label htmlFor="new-collection-desc" className="sr-only">
                    Short description
                  </label>
                  <input
                    id="new-collection-desc"
                    type="text"
                    value={newColDesc}
                    onChange={(e) => setNewColDesc(e.target.value)}
                    placeholder="Short description (optional)"
                    className="w-full h-9 px-2.5 bg-[#FAF9F6] border border-[#D6D3CB] rounded-md text-xs text-[#18181B] focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                {colError && (
                  <p role="alert" className="text-[11px] text-[#DC2626]">
                    {colError}
                  </p>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={isCreatingCol}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md"
                  >
                    {isCreatingCol ? 'Creating...' : 'Create'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowNewCollectionForm(false)}
                    className="px-2.5 py-1.5 text-xs text-[#57534E] hover:text-[#18181B]"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <nav aria-label="Library collections" className="mt-2 space-y-1">
              <button
                type="button"
                onClick={() => setActiveCollectionId('saved')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium transition-colors ${
                  activeCollectionId === 'saved'
                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'text-[#3F3F46] hover:bg-[#FAF9F6]'
                }`}
              >
                <span className="truncate">All Saved Papers</span>
                <span className="font-mono tabular-nums">{savedPapers.length}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveCollectionId('all')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium transition-colors ${
                  activeCollectionId === 'all'
                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'text-[#3F3F46] hover:bg-[#FAF9F6]'
                }`}
              >
                <span className="truncate">Complete Corpus</span>
                <span className="font-mono tabular-nums">{papers.length}</span>
              </button>

              <div className="my-2 border-t border-[#EFECE4]" />

              {collections.map((col) => {
                const active = activeCollectionId === col.id;
                const liveCount = savedPapers.filter((p) => p.collectionId === col.id).length;
                return (
                  <div
                    key={col.id}
                    className={`group flex items-center justify-between rounded-md transition-colors ${
                      active ? 'bg-[#EFF6FF]' : 'hover:bg-[#FAF9F6]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveCollectionId(col.id)}
                      className={`flex-1 flex items-center justify-between px-3 py-2 text-xs font-medium text-left min-w-0 ${
                        active ? 'text-[#1D4ED8]' : 'text-[#3F3F46]'
                      }`}
                    >
                      <span className="truncate pr-2">{col.name}</span>
                      <span className="font-mono tabular-nums shrink-0">{liveCount}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete collection ${col.name}`}
                      onClick={() => {
                        if (activeCollectionId === col.id) setActiveCollectionId('saved');
                        void onDeleteCollection(col.id);
                      }}
                      className="p-1.5 mr-1 text-[#78716C] hover:text-[#DC2626] opacity-70 hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Center Column: Filtered Saved Papers List */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-[#E5E2DA] rounded-lg overflow-hidden">
            <div className="p-4 border-b border-[#EFECE4] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-editorial text-lg font-medium text-[#18181B]">
                  {activeCollectionTitle}
                </h2>
                <span className="text-xs font-mono tabular-nums text-[#78716C]">
                  {visiblePapers.length}
                </span>
              </div>

              <div className="relative">
                <label htmlFor="library-filter-input" className="sr-only">
                  Filter library papers
                </label>
                <Search
                  className="w-3.5 h-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="library-filter-input"
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Filter by title, author, venue, or field..."
                  className="w-full h-9 pl-8 pr-3 bg-[#FAF9F6] border border-[#D6D3CB] rounded-md text-xs text-[#18181B] placeholder:text-[#78716C] focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
            </div>

            {visiblePapers.length === 0 ? (
              <div className="p-10 text-center">
                <BookOpen className="w-7 h-7 text-[#A8A29E] mx-auto" aria-hidden="true" />
                <h3 className="mt-3 font-editorial text-base font-medium text-[#18181B]">
                  No papers in this view yet
                </h3>
                <p className="mt-1 text-xs text-[#57534E]">
                  Save papers from Discover or add a custom manuscript directly to your library.
                </p>
                <button
                  type="button"
                  onClick={onOpenAddPaper}
                  className="mt-4 px-3.5 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md"
                >
                  Add Paper
                </button>
              </div>
            ) : (
              <div
                data-testid="library-papers-list"
                className="divide-y divide-[#EFECE4] max-h-[600px] overflow-y-auto"
              >
                {visiblePapers.map((paper) => {
                  const isSelected = selectedPaper?.id === paper.id;
                  const noteCount = notes.filter((n) => n.paperId === paper.id).length;
                  return (
                    <div
                      key={paper.id}
                      className={`p-4 transition-colors ${
                        isSelected ? 'bg-[#F8FAFC]' : 'hover:bg-[#FCFBF9]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-[#57534E]">
                        <span className="truncate">
                          {paper.venue} ·{' '}
                          <span className="font-mono tabular-nums">{paper.year}</span>
                        </span>
                        {noteCount > 0 && (
                          <span className="font-mono tabular-nums text-[#1D4ED8] shrink-0">
                            {noteCount} {noteCount === 1 ? 'note' : 'notes'}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-1 font-editorial text-base font-medium text-[#18181B] leading-snug">
                        <button
                          type="button"
                          onClick={() => setSelectedPaperId(paper.id)}
                          className="text-left hover:text-[#1D4ED8] transition-colors"
                        >
                          {paper.title}
                        </button>
                      </h3>

                      <p className="mt-1 text-xs text-[#57534E]">
                        {formatShortAuthors(paper.authors)}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-3 text-xs font-medium">
                          <button
                            type="button"
                            onClick={() => onOpenSummarizer(paper)}
                            className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline"
                          >
                            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Summarize</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenCitations(paper)}
                            className="inline-flex items-center gap-1 text-[#57534E] hover:text-[#18181B]"
                          >
                            <Quote className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Cite</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <label htmlFor={`col-assign-${paper.id}`} className="sr-only">
                            Assign collection for {paper.title}
                          </label>
                          <select
                            id={`col-assign-${paper.id}`}
                            value={paper.collectionId ?? ''}
                            onChange={(e) =>
                              void onUpdatePaperLibrary(
                                paper,
                                true,
                                e.target.value || null
                              )
                            }
                            className="h-7 px-2 text-[11px] bg-[#FAF9F6] border border-[#D6D3CB] rounded text-[#18181B]"
                          >
                            <option value="">Unsorted</option>
                            {collections.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>

                          {paper.saved && (
                            <button
                              type="button"
                              aria-label={`Remove "${paper.title}" from saved library`}
                              onClick={() => void onUpdatePaperLibrary(paper, false, null)}
                              className="p-1 text-[#78716C] hover:text-[#DC2626]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Research Notes & Reading Annotations */}
        <div className="lg:col-span-4">
          <div className="bg-white border border-[#E5E2DA] rounded-lg p-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#18181B] tracking-wide">
              <StickyNote className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
              <span>Research Notes</span>
            </div>

            {selectedPaper ? (
              <>
                <h3 className="mt-2 font-editorial text-lg font-medium text-[#18181B] leading-snug">
                  {selectedPaper.title}
                </h3>
                <p className="mt-1 text-xs text-[#57534E]">
                  {formatShortAuthors(selectedPaper.authors)} ·{' '}
                  <span className="font-mono tabular-nums">{selectedPaper.year}</span>
                </p>

                <form onSubmit={handleAddNoteSubmit} className="mt-4 space-y-2.5">
                  <label htmlFor="research-note-input" className="sr-only">
                    Add a research note for this paper
                  </label>
                  <textarea
                    id="research-note-input"
                    rows={4}
                    value={noteInput}
                    onChange={(e) => {
                      setNoteInput(e.target.value);
                      if (noteError) setNoteError(null);
                    }}
                    placeholder="Record methodology critiques, key equations, or links to your thesis sections..."
                    className="w-full p-3 bg-[#FAF9F6] border border-[#D6D3CB] rounded-md text-sm text-[#18181B] placeholder:text-[#78716C] focus:outline-none focus:border-[#1D4ED8]"
                  />
                  {noteError && (
                    <p role="alert" className="text-xs text-[#DC2626]">
                      {noteError}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={isSavingNote}
                    className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md transition-colors"
                  >
                    {isSavingNote ? 'Saving Note...' : 'Save Note'}
                  </button>
                </form>

                <div className="mt-6 pt-5 border-t border-[#EFECE4] space-y-3">
                  {selectedPaperNotes.length === 0 ? (
                    <p className="text-xs text-[#78716C]">
                      No annotations recorded for this paper yet.
                    </p>
                  ) : (
                    selectedPaperNotes.map((note) => (
                      <div
                        key={note.id}
                        className="p-3.5 bg-[#FAF9F6] border border-[#EFECE4] rounded-md"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm text-[#27272A] leading-relaxed whitespace-pre-wrap">
                            {note.content}
                          </p>
                          <button
                            type="button"
                            aria-label="Delete research note"
                            onClick={() => void onDeleteNote(note.id)}
                            className="p-1 text-[#78716C] hover:text-[#DC2626] shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="mt-2 text-[11px] font-mono tabular-nums text-[#78716C]">
                          {new Date(note.updatedAt).toLocaleDateString()}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            ) : (
              <p className="mt-3 text-sm text-[#57534E]">
                Select any paper from your library to view or attach persistent research notes.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
