import { useState } from 'react';
import { X } from 'lucide-react';
import type { Collection, Paper } from '../types/research';
import { isSafeHttpUrl } from '../utils/citations';

interface AddPaperModalProps {
  isOpen: boolean;
  collections: Collection[];
  onClose: () => void;
  onAddPaper: (payload: {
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
  }) => Promise<Paper>;
}

const DISCIPLINES = [
  'Artificial Intelligence',
  'Biomedical Science',
  'Climate Science',
  'Quantum Computing',
  'Neuroscience',
  'Interdisciplinary Research',
];

export function AddPaperModal({
  isOpen,
  collections,
  onClose,
  onAddPaper,
}: AddPaperModalProps) {
  const [title, setTitle] = useState('');
  const [authors, setAuthors] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [venue, setVenue] = useState('');
  const [field, setField] = useState(DISCIPLINES[0]);
  const [doi, setDoi] = useState('');
  const [url, setUrl] = useState('');
  const [tags, setTags] = useState('');
  const [abstract, setAbstract] = useState('');
  const [collectionId, setCollectionId] = useState(collections[0]?.id ?? '');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (title.trim().length < 3) {
      setError('Paper title is required (at least 3 characters).');
      return;
    }
    if (abstract.trim().length < 15) {
      setError('Abstract or manuscript excerpt must be at least 15 characters.');
      return;
    }
    const parsedYear = Number.parseInt(year, 10);
    if (!Number.isFinite(parsedYear) || parsedYear < 1800 || parsedYear > 2100) {
      setError('Enter a valid publication year between 1800 and 2100.');
      return;
    }
    if (url.trim() && !isSafeHttpUrl(url.trim())) {
      setError('URL must start with https:// or http://.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onAddPaper({
        title: title.trim(),
        authors: authors.trim(),
        year: parsedYear,
        venue: venue.trim() || 'Independent Manuscript',
        field,
        doi: doi.trim() || null,
        url: url.trim() || null,
        abstract: abstract.trim(),
        tags: tags.trim(),
        collectionId: collectionId || null,
      });
      setTitle('');
      setAuthors('');
      setVenue('');
      setDoi('');
      setUrl('');
      setTags('');
      setAbstract('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save paper.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-paper-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#18181B]/45 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-2xl bg-white border border-[#E5E2DA] rounded-lg shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-[#EFECE4] flex items-center justify-between gap-4">
          <div>
            <h2
              id="add-paper-modal-title"
              className="font-editorial text-xl font-medium text-[#18181B]"
            >
              Add Paper to Knowledge Base
            </h2>
            <p className="text-xs text-[#57534E] mt-0.5">
              Stored in SQLite and indexed for semantic vector retrieval
            </p>
          </div>
          <button
            type="button"
            aria-label="Close add paper dialog"
            onClick={onClose}
            className="p-1.5 text-[#78716C] hover:text-[#18181B] rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-md text-xs text-[#991B1B]"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="add-paper-title"
              className="block text-xs font-medium text-[#18181B] mb-1"
            >
              Title *
            </label>
            <input
              id="add-paper-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Sparse Autoencoders Find Highly Interpretable Features"
              className="w-full h-10 px-3 bg-[#FAF9F6] border border-[#D6D3CB] rounded-md text-sm text-[#18181B] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="add-paper-authors"
                className="block text-xs font-medium text-[#18181B] mb-1"
              >
                Authors (comma-separated)
              </label>
              <input
                id="add-paper-authors"
                type="text"
                value={authors}
                onChange={(e) => setAuthors(e.target.value)}
                placeholder="Jane Doe, John Smith"
                className="w-full h-10 px-3 bg-[#FAF9F6] border border-[#D6D3CB] rounded-md text-sm text-[#18181B] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div>
              <label
                htmlFor="add-paper-year"
                className="block text-xs font-medium text-[#18181B] mb-1"
              >
                Year *
              </label>
              <input
                id="add-paper-year"
                type="number"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full h-10 px-3 bg-[#FAF9F6] border border-[#D6D3CB] rounded-md text-sm font-mono tabular-nums text-[#18181B] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="add-paper-venue"
                className="block text-xs font-medium text-[#18181B] mb-1"
              >
                Journal or Conference Venue
              </label>
              <input
                id="add-paper-venue"
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="e.g., ICML, Nature, arXiv"
                className="w-full h-10 px-3 bg-[#FAF9F6] border border-[#D6D3CB] rounded-md text-sm text-[#18181B] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div>
              <label
                htmlFor="add-paper-field"
                className="block text-xs font-medium text-[#18181B] mb-1"
              >
                Discipline
              </label>
              <select
                id="add-paper-field"
                value={field}
                onChange={(e) => setField(e.target.value)}
                className="w-full h-10 px-3 bg-[#FAF9F6] border border-[#D6D3CB] rounded-md text-sm text-[#18181B] focus:outline-none focus:border-[#1D4ED8]"
              >
                {DISCIPLINES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="add-paper-doi"
                className="block text-xs font-medium text-[#18181B] mb-1"
              >
                DOI (Optional)
              </label>
              <input
                id="add-paper-doi"
                type="text"
                value={doi}
                onChange={(e) => setDoi(e.target.value)}
                placeholder="10.48550/arXiv.2401.00001"
                className="w-full h-10 px-3 bg-[#FAF9F6] border border-[#D6D3CB] rounded-md text-sm font-mono text-[#18181B] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div>
              <label
                htmlFor="add-paper-url"
                className="block text-xs font-medium text-[#18181B] mb-1"
              >
                Source URL (Optional)
              </label>
              <input
                id="add-paper-url"
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://arxiv.org/abs/..."
                className="w-full h-10 px-3 bg-[#FAF9F6] border border-[#D6D3CB] rounded-md text-sm text-[#18181B] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="add-paper-tags"
                className="block text-xs font-medium text-[#18181B] mb-1"
              >
                Keywords (comma-separated)
              </label>
              <input
                id="add-paper-tags"
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="Interpretability, Mechanistic Analysis"
                className="w-full h-10 px-3 bg-[#FAF9F6] border border-[#D6D3CB] rounded-md text-sm text-[#18181B] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div>
              <label
                htmlFor="add-paper-collection"
                className="block text-xs font-medium text-[#18181B] mb-1"
              >
                Save to Collection
              </label>
              <select
                id="add-paper-collection"
                value={collectionId}
                onChange={(e) => setCollectionId(e.target.value)}
                className="w-full h-10 px-3 bg-[#FAF9F6] border border-[#D6D3CB] rounded-md text-sm text-[#18181B] focus:outline-none focus:border-[#1D4ED8]"
              >
                <option value="">Unsorted Library</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="add-paper-abstract"
              className="block text-xs font-medium text-[#18181B] mb-1"
            >
              Abstract or Manuscript Excerpt *
            </label>
            <textarea
              id="add-paper-abstract"
              rows={5}
              value={abstract}
              onChange={(e) => setAbstract(e.target.value)}
              placeholder="Paste the paper abstract or key excerpt..."
              className="w-full p-3 bg-[#FAF9F6] border border-[#D6D3CB] rounded-md text-sm text-[#18181B] leading-relaxed focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#57534E] hover:text-[#18181B]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md transition-colors"
            >
              {isSubmitting ? 'Indexing Paper...' : 'Save to Knowledge Base'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
