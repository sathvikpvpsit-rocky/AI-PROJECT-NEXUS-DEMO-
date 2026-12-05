import { useCallback, useEffect, useState } from 'react';
import type {
  ActiveTab,
  Collection,
  Paper,
  PaperSummary,
  ResearchNote,
} from './types/research';
import { researchApi } from './lib/api';
import { TopBar } from './components/TopBar';
import { DiscoverView } from './components/DiscoverView';
import { SummarizeView } from './components/SummarizeView';
import { CitationsView } from './components/CitationsView';
import { TopicsView } from './components/TopicsView';
import { LibraryView } from './components/LibraryView';
import { AddPaperModal } from './components/AddPaperModal';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('discover');
  const [corpusPapers, setCorpusPapers] = useState<Paper[]>([]);
  const [discoverPapers, setDiscoverPapers] = useState<Paper[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [notes, setNotes] = useState<ResearchNote[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  // Discover search state
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceMode, setSourceMode] = useState<'all' | 'local' | 'live'>('all');
  const [activeField, setActiveField] = useState('All');
  const [sourcesQueried, setSourcesQueried] = useState<string[]>(['SQLite Vector Index']);
  const [isSearching, setIsSearching] = useState(true);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Cross-view focus state
  const [summarizerPaperId, setSummarizerPaperId] = useState<string | null>(null);
  const [citationPaperId, setCitationPaperId] = useState<string | null>(null);
  const [exploreTopicSeed, setExploreTopicSeed] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);

  const hydrateWorkspace = useCallback(async () => {
    try {
      const [papersRes, colsRes, notesRes] = await Promise.all([
        researchApi.getPapers(),
        researchApi.getCollections(),
        researchApi.getNotes(),
      ]);
      setCorpusPapers(papersRes.papers);
      setDiscoverPapers(papersRes.papers);
      setRecentSearches(papersRes.recentSearches);
      setCollections(colsRes.collections);
      setNotes(notesRes.notes);
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : 'Unable to load Research Nexus workspace.'
      );
    } finally {
      setIsSearching(false);
    }
  }, []);

  useEffect(() => {
    void hydrateWorkspace();
  }, [hydrateWorkspace]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeTab]);

  const handleSearch = useCallback(
    async (query: string, source: 'all' | 'local' | 'live', field: string) => {
      setSearchQuery(query);
      setSourceMode(source);
      setActiveField(field);
      setIsSearching(true);
      setSearchError(null);
      try {
        const res = await researchApi.searchPapers(query, source, field);
        setDiscoverPapers(res.papers);
        setSourcesQueried(res.sourcesQueried);
        setRecentSearches(res.recentSearches);
      } catch (err) {
        setSearchError(
          err instanceof Error ? err.message : 'Search failed. Please try again.'
        );
      } finally {
        setIsSearching(false);
      }
    },
    []
  );

  const syncPaperAcrossLists = useCallback((updated: Paper) => {
    setCorpusPapers((prev) => {
      const exists = prev.some((p) => p.id === updated.id);
      return exists ? prev.map((p) => (p.id === updated.id ? updated : p)) : [updated, ...prev];
    });
    setDiscoverPapers((prev) =>
      prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p))
    );
  }, []);

  const handleToggleSavePaper = useCallback(
    async (paper: Paper, collectionId?: string | null) => {
      const nextSaved = !paper.saved;
      const targetCollection = nextSaved ? (collectionId ?? paper.collectionId ?? null) : null;

      const existsLocally = corpusPapers.some((p) => p.id === paper.id);
      let updated: Paper;
      if (!existsLocally) {
        const res = await researchApi.addPaper({
          id: paper.id,
          title: paper.title,
          authors: paper.authors,
          year: paper.year,
          venue: paper.venue,
          field: paper.field,
          doi: paper.doi,
          url: paper.url,
          abstract: paper.abstract,
          tags: paper.tags,
          source: paper.source,
          citationsCount: paper.citationsCount,
          saved: nextSaved,
          collectionId: targetCollection,
        });
        updated = res.paper;
      } else {
        const res = await researchApi.updatePaperLibrary(
          paper.id,
          nextSaved,
          targetCollection
        );
        updated = res.paper;
      }

      syncPaperAcrossLists(updated);
      const colsRes = await researchApi.getCollections();
      setCollections(colsRes.collections);
    },
    [corpusPapers, syncPaperAcrossLists]
  );

  const handleUpdatePaperLibrary = useCallback(
    async (paper: Paper, saved: boolean, collectionId: string | null) => {
      const res = await researchApi.updatePaperLibrary(paper.id, saved, collectionId);
      syncPaperAcrossLists(res.paper);
      const colsRes = await researchApi.getCollections();
      setCollections(colsRes.collections);
    },
    [syncPaperAcrossLists]
  );

  const handlePaperSummaryUpdated = useCallback(
    (paperId: string, summary: PaperSummary) => {
      setCorpusPapers((prev) =>
        prev.map((p) => (p.id === paperId ? { ...p, summary } : p))
      );
      setDiscoverPapers((prev) =>
        prev.map((p) => (p.id === paperId ? { ...p, summary } : p))
      );
    },
    []
  );

  const handleOpenSummarizer = useCallback(
    async (paper: Paper) => {
      // Ensure external papers from OpenAlex/arXiv are persisted in local state so Summarizer can select them
      if (!corpusPapers.some((p) => p.id === paper.id)) {
        try {
          const res = await researchApi.addPaper({
            ...paper,
            saved: paper.saved,
          });
          syncPaperAcrossLists(res.paper);
        } catch {
          setCorpusPapers((prev) => [paper, ...prev]);
        }
      }
      setSummarizerPaperId(paper.id);
      setActiveTab('summarize');
    },
    [corpusPapers, syncPaperAcrossLists]
  );

  const handleOpenCitations = useCallback(
    async (paper: Paper) => {
      if (!corpusPapers.some((p) => p.id === paper.id)) {
        setCorpusPapers((prev) => [paper, ...prev]);
      }
      setCitationPaperId(paper.id);
      setActiveTab('citations');
    },
    [corpusPapers]
  );

  const handleExploreTopic = useCallback((topic: string) => {
    setExploreTopicSeed(topic);
    setActiveTab('topics');
  }, []);

  const handleSearchFromTopics = useCallback(
    (query: string) => {
      setActiveTab('discover');
      void handleSearch(query, 'all', 'All');
    },
    [handleSearch]
  );

  const handleAddCustomPaper = useCallback(
    async (payload: {
      title: string;
      authors: string;
      year: number;
      venue: string;
      field: string;
      doi: string | null;
      url: string | null;
      abstract: string;
      tags: string;
      collectionId: string | null;
    }) => {
      const res = await researchApi.addPaper({
        ...payload,
        source: 'User Added',
        saved: true,
      });
      syncPaperAcrossLists(res.paper);
      setDiscoverPapers((prev) =>
        prev.some((p) => p.id === res.paper.id) ? prev : [res.paper, ...prev]
      );
      const colsRes = await researchApi.getCollections();
      setCollections(colsRes.collections);
      setActiveTab('library');
      return res.paper;
    },
    [syncPaperAcrossLists]
  );

  const handleCreateCollection = useCallback(
    async (name: string, description: string) => {
      const res = await researchApi.createCollection(name, description);
      setCollections((prev) => [...prev, res.collection]);
    },
    []
  );

  const handleDeleteCollection = useCallback(async (id: string) => {
    await researchApi.deleteCollection(id);
    setCollections((prev) => prev.filter((c) => c.id !== id));
    setCorpusPapers((prev) =>
      prev.map((p) => (p.collectionId === id ? { ...p, collectionId: null } : p))
    );
  }, []);

  const handleCreateNote = useCallback(async (paperId: string, content: string) => {
    const res = await researchApi.createNote(paperId, content);
    setNotes((prev) => [res.note, ...prev]);
  }, []);

  const handleDeleteNote = useCallback(async (noteId: string) => {
    await researchApi.deleteNote(noteId);
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#18181B]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenAddPaper={() => setAddModalOpen(true)}
      />

      <main className="flex-1">
        {activeTab === 'discover' && (
          <DiscoverView
            papers={discoverPapers}
            collections={collections}
            recentSearches={recentSearches}
            isSearching={isSearching}
            searchQuery={searchQuery}
            sourceMode={sourceMode}
            activeField={activeField}
            sourcesQueried={sourcesQueried}
            searchError={searchError}
            onSearch={handleSearch}
            onToggleSavePaper={handleToggleSavePaper}
            onOpenSummarizer={handleOpenSummarizer}
            onOpenCitations={handleOpenCitations}
            onExploreTopic={handleExploreTopic}
          />
        )}

        {activeTab === 'summarize' && (
          <SummarizeView
            papers={corpusPapers}
            initialPaperId={summarizerPaperId}
            onPaperSummaryUpdated={handlePaperSummaryUpdated}
            onExploreTopic={handleExploreTopic}
          />
        )}

        {activeTab === 'citations' && (
          <CitationsView papers={corpusPapers} initialPaperId={citationPaperId} />
        )}

        {activeTab === 'topics' && (
          <TopicsView
            papers={corpusPapers}
            initialTopic={exploreTopicSeed}
            onSearchDiscover={handleSearchFromTopics}
            onOpenSummarizer={handleOpenSummarizer}
          />
        )}

        {activeTab === 'library' && (
          <LibraryView
            papers={corpusPapers}
            collections={collections}
            notes={notes}
            onCreateCollection={handleCreateCollection}
            onDeleteCollection={handleDeleteCollection}
            onUpdatePaperLibrary={handleUpdatePaperLibrary}
            onCreateNote={handleCreateNote}
            onDeleteNote={handleDeleteNote}
            onOpenSummarizer={handleOpenSummarizer}
            onOpenCitations={handleOpenCitations}
            onOpenAddPaper={() => setAddModalOpen(true)}
          />
        )}
      </main>

      <footer className="mt-12 border-t border-[#E5E2DA] bg-[#FAF9F6]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#78716C]">
          <span>Research Nexus — Explore and Research Assistant</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActiveTab('discover')}
              className="hover:text-[#18181B] transition-colors"
            >
              Literature Search
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('citations')}
              className="hover:text-[#18181B] transition-colors"
            >
              Citations
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('library')}
              className="hover:text-[#18181B] transition-colors"
            >
              Knowledge Library
            </button>
          </div>
        </div>
      </footer>

      <AddPaperModal
        isOpen={addModalOpen}
        collections={collections}
        onClose={() => setAddModalOpen(false)}
        onAddPaper={handleAddCustomPaper}
      />
    </div>
  );
}
