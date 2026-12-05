export type CitationStyle = 'apa' | 'mla' | 'ieee' | 'chicago' | 'bibtex';

export type PaperSource =
  | 'OpenAlex'
  | 'arXiv'
  | 'Curated Corpus'
  | 'User Added';

export type ActiveTab = 'discover' | 'summarize' | 'citations' | 'topics' | 'library';

export interface PaperSummary {
  executiveSynthesis: string;
  researchQuestion: string;
  methodology: string;
  keyFindings: string[];
  limitations: string[];
  followUpQuestions: string[];
  generatedAt: string;
}

export interface Paper {
  id: string;
  title: string;
  authors: string[];
  year: number;
  venue: string;
  source: PaperSource;
  doi: string | null;
  url: string | null;
  abstract: string;
  citationsCount: number;
  field: string;
  tags: string[];
  summary: PaperSummary | null;
  saved: boolean;
  collectionId: string | null;
  similarityScore?: number;
  createdAt: string;
}

export interface Collection {
  id: string;
  name: string;
  description: string;
  paperCount: number;
  createdAt: string;
}

export interface ResearchNote {
  id: string;
  paperId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface SynthesisResult {
  overview: string;
  consensusPoints: string[];
  methodologicalApproaches: string[];
  researchGaps: string[];
  citedPaperIds: string[];
}

export interface TopicNode {
  id: string;
  label: string;
  category: 'core' | 'subtopic' | 'frontier' | 'method' | 'bridge';
  description: string;
  keyQuestion: string;
  suggestedQuery: string;
  angle: number;
  radius: number;
}

export interface TopicEdge {
  from: string;
  to: string;
  relation: string;
}

export interface TopicMap {
  topic: string;
  overview: string;
  seminalQuestions: string[];
  openDebates: string[];
  nodes: TopicNode[];
  edges: TopicEdge[];
  relatedPapers: Paper[];
}

export interface QaMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

export interface InTextCitationSuggestion {
  narrative: string;
  parenthetical: string;
  literatureReviewSentence: string;
}
