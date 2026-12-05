import { useEffect, useState } from 'react';
import { ArrowRight, Compass, Search } from 'lucide-react';
import type { Paper, TopicMap, TopicNode } from '../types/research';
import { formatShortAuthors } from '../utils/citations';
import { researchApi } from '../lib/api';

interface TopicsViewProps {
  papers: Paper[];
  initialTopic: string | null;
  onSearchDiscover: (query: string) => void;
  onOpenSummarizer: (paper: Paper) => void;
}

const STARTER_TOPICS = [
  'Retrieval-Augmented Generation',
  'Protein Structure Prediction',
  'Quantum Error Correction',
  'Climate Tipping Points',
];

function buildDefaultTopicMap(papers: Paper[]): TopicMap {
  const related = papers
    .filter(
      (p) =>
        p.title.toLowerCase().includes('retrieval') ||
        p.title.toLowerCase().includes('graph') ||
        p.title.toLowerCase().includes('cite')
    )
    .slice(0, 4);

  const nodes: TopicNode[] = [
    {
      id: 'core',
      label: 'Retrieval-Augmented Generation',
      category: 'core',
      description:
        'A hybrid paradigm combining parametric language models with non-parametric external knowledge indices to improve factual grounding, source attribution, and temporal adaptability.',
      keyQuestion:
        'How can neural generators faithfully synthesize external evidence while avoiding retrieval noise and multi-hop reasoning failures?',
      suggestedQuery: 'retrieval augmented generation',
      angle: 0,
      radius: 0,
    },
    {
      id: 'dense-retrieval',
      label: 'Dense Bi-Encoder Retrieval',
      category: 'method',
      description:
        'Dual-encoder architectures map queries and document passages into shared vector spaces indexed by approximate nearest-neighbor structures such as FAISS or HNSW.',
      keyQuestion:
        'When do hybrid sparse-dense retrievers outperform purely neural embeddings on specialized scientific terminology?',
      suggestedQuery: 'dense passage retrieval vector indexing',
      angle: -Math.PI / 2,
      radius: 155,
    },
    {
      id: 'graph-rag',
      label: 'Graph-Structured Synthesis',
      category: 'frontier',
      description:
        'Extracts entity-relation knowledge graphs and hierarchical community summaries to answer global corpus-level sensemaking queries beyond top-k chunk retrieval.',
      keyQuestion:
        'How does community-level hierarchical summarization scale across millions of dynamic scholarly publications?',
      suggestedQuery: 'graph rag knowledge graph summarization',
      angle: -Math.PI / 6,
      radius: 175,
    },
    {
      id: 'citation-verification',
      label: 'Citation Grounding & Faithfulness',
      category: 'subtopic',
      description:
        'Evaluates whether generated scientific claims accurately trace back to retrieved primary literature without hallucinating attributions or overstating evidence.',
      keyQuestion:
        'Which automated attribution metrics best align with expert peer-reviewer citation audits?',
      suggestedQuery: 'scientific citation verification language models',
      angle: Math.PI / 6,
      radius: 155,
    },
    {
      id: 'iterative-rag',
      label: 'Multi-Hop Adaptive Retrieval',
      category: 'frontier',
      description:
        'Decomposes complex research questions into sequential retrieval-and-reasoning loops, dynamically deciding when additional literature lookups are required.',
      keyQuestion:
        'What stopping criteria minimize latency while preserving recall on multi-document literature reviews?',
      suggestedQuery: 'multi-hop adaptive retrieval augmented generation',
      angle: Math.PI / 2,
      radius: 175,
    },
    {
      id: 'chunking-eval',
      label: 'Semantic Chunking & Reranking',
      category: 'method',
      description:
        'Studies document segmentation boundaries, cross-encoder reranking, and late-interaction scoring (ColBERT) to preserve discourse context in long scholarly papers.',
      keyQuestion:
        'How do section-aware academic parsers affect downstream summarization faithfulness compared to fixed token windows?',
      suggestedQuery: 'cross-encoder reranking academic document chunking',
      angle: (5 * Math.PI) / 6,
      radius: 155,
    },
    {
      id: 'scientific-discovery',
      label: 'Automated Literature Synthesis',
      category: 'bridge',
      description:
        'Connects information retrieval with biomedical, climate, and materials science workflows to surface cross-disciplinary hypotheses and consensus gaps.',
      keyQuestion:
        'How can synthesis platforms preserve conflicting experimental results rather than smoothing over scientific disagreement?',
      suggestedQuery: 'automated scientific literature synthesis',
      angle: (-5 * Math.PI) / 6,
      radius: 175,
    },
  ];

  return {
    topic: 'Retrieval-Augmented Generation',
    overview:
      'Retrieval-Augmented Generation bridges neural language modeling and non-parametric information retrieval, enabling verifiable, continuously updatable synthesis over scientific corpora.',
    seminalQuestions: [
      'How can retrieval pipelines balance exact domain terminology matching with dense semantic recall?',
      'What architectures best support global cross-paper synthesis rather than single-fact extraction?',
      'How do we rigorously verify claim-level attribution to primary peer-reviewed sources?',
    ],
    openDebates: [
      'Long-context parametric attention windows vs. explicit external vector retrieval indices.',
      'Chunk-level vector similarity vs. entity-centric knowledge graph indexing for scientific corpora.',
    ],
    nodes,
    edges: nodes
      .filter((n) => n.id !== 'core')
      .map((n) => ({ from: 'core', to: n.id, relation: n.category })),
    relatedPapers: related,
  };
}

const CATEGORY_LABEL: Record<TopicNode['category'], string> = {
  core: 'Central Topic',
  subtopic: 'Sub-discipline',
  frontier: 'Emerging Frontier',
  method: 'Methodology',
  bridge: 'Cross-Disciplinary Bridge',
};

const CATEGORY_STROKE: Record<TopicNode['category'], string> = {
  core: '#1D4ED8',
  subtopic: '#334155',
  frontier: '#92400E',
  method: '#0F766E',
  bridge: '#4338CA',
};

export function TopicsView({
  papers,
  initialTopic,
  onSearchDiscover,
  onOpenSummarizer,
}: TopicsViewProps) {
  const [topicInput, setTopicInput] = useState(
    initialTopic || 'Retrieval-Augmented Generation'
  );
  const [topicMap, setTopicMap] = useState<TopicMap>(() => buildDefaultTopicMap(papers));
  const [selectedNodeId, setSelectedNodeId] = useState<string>('core');
  const [isExploring, setIsExploring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runExplore = async (targetTopic: string) => {
    const clean = targetTopic.trim();
    if (!clean) return;
    setTopicInput(clean);
    setIsExploring(true);
    setError(null);
    try {
      const res = await researchApi.exploreTopic(clean);
      setTopicMap(res.topicMap);
      setSelectedNodeId('core');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate topic map.');
    } finally {
      setIsExploring(false);
    }
  };

  useEffect(() => {
    if (
      initialTopic &&
      initialTopic.toLowerCase() !== topicMap.topic.toLowerCase()
    ) {
      void runExplore(initialTopic);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTopic]);

  const selectedNode =
    topicMap.nodes.find((n) => n.id === selectedNodeId) ?? topicMap.nodes[0];

  const centerX = 340;
  const centerY = 220;
  const orbitRx = 205;
  const orbitRy = 142;

  const formatNodeLines = (label: string): [string, string] => {
    const clean = label.trim();
    if (clean.length <= 20) return [clean, ''];
    const words = clean.split(/\s+/);
    let line1 = '';
    let line2 = '';
    let wrapped = false;
    for (const word of words) {
      if (!wrapped && (!line1 || `${line1} ${word}`.length <= 20)) {
        line1 = line1 ? `${line1} ${word}` : word;
      } else {
        wrapped = true;
        line2 = line2 ? `${line2} ${word}` : word;
      }
    }
    if (line1.length > 21) {
      line1 = `${line1.slice(0, 19)}…`;
    }
    if (line2.length > 21) {
      line2 = `${line2.slice(0, 19)}…`;
    }
    return [line1, line2];
  };

  return (
    <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="max-w-4xl">
        <h1 className="font-editorial text-3xl font-medium tracking-tight text-[#18181B]">
          Topic Exploration & Concept Map
        </h1>
        <p className="mt-1.5 text-sm text-[#57534E] max-w-2xl">
          Map any research domain into sub-disciplines, methods, emerging frontiers, and cross-disciplinary bridges linked to your semantic knowledge base.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runExplore(topicInput);
          }}
          className="mt-5 flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <label htmlFor="topic-explore-input" className="sr-only">
              Enter a research topic to map
            </label>
            <Compass
              className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="topic-explore-input"
              type="text"
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              placeholder="Enter any research topic, e.g., Federated Learning, CRISPR Prime Editing..."
              className="w-full h-11 pl-10 pr-4 bg-white border border-[#D6D3CB] rounded-md text-sm text-[#18181B] placeholder:text-[#78716C] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
            />
          </div>
          <button
            type="submit"
            disabled={isExploring || !topicInput.trim()}
            className="h-11 px-5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            {isExploring ? 'Mapping Topic...' : 'Map Research Topic'}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#57534E]">
          <span>Explore:</span>
          {STARTER_TOPICS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => void runExplore(preset)}
              className="text-[#1D4ED8] hover:underline underline-offset-2"
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-md text-sm text-[#991B1B]"
        >
          {error}
        </div>
      )}

      {/* Concept Constellation Canvas + Node Inspector */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white border border-[#E5E2DA] rounded-lg p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFECE4]">
            <h2 className="font-editorial text-lg font-medium text-[#18181B]">
              Concept Constellation: {topicMap.topic}
            </h2>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#57534E]">
              <span>Method</span>
              <span aria-hidden="true">·</span>
              <span>Sub-discipline</span>
              <span aria-hidden="true">·</span>
              <span>Frontier</span>
              <span aria-hidden="true">·</span>
              <span>Bridge</span>
            </div>
          </div>

          {/* Interactive SVG Scholarly Cartography */}
          <div className="mt-4 relative overflow-hidden">
            <svg
              viewBox="0 0 680 440"
              role="img"
              aria-label={`Interactive concept map for ${topicMap.topic}`}
              className="w-full h-auto select-none"
            >
              {/* Subtle archival concentric guide rings */}
              <ellipse
                cx={centerX}
                cy={centerY}
                rx={orbitRx}
                ry={orbitRy}
                fill="none"
                stroke="#EFECE4"
                strokeWidth="1"
                strokeDasharray="3 4"
              />
              <ellipse
                cx={centerX}
                cy={centerY}
                rx={orbitRx + 36}
                ry={orbitRy + 26}
                fill="none"
                stroke="#F5F3EE"
                strokeWidth="1"
              />

              {/* Radial edges */}
              {topicMap.nodes
                .filter((n) => n.id !== 'core')
                .map((node) => {
                  const nx = centerX + Math.cos(node.angle) * orbitRx;
                  const ny = centerY + Math.sin(node.angle) * orbitRy;
                  const isSelected = selectedNode?.id === node.id;
                  return (
                    <line
                      key={`edge-${node.id}`}
                      x1={centerX}
                      y1={centerY}
                      x2={nx}
                      y2={ny}
                      stroke={isSelected ? '#1D4ED8' : '#D6D3CB'}
                      strokeWidth={isSelected ? 2 : 1.2}
                    />
                  );
                })}

              {/* Nodes */}
              {topicMap.nodes.map((node) => {
                const isCore = node.id === 'core';
                const nx = isCore
                  ? centerX
                  : centerX + Math.cos(node.angle) * orbitRx;
                const ny = isCore
                  ? centerY
                  : centerY + Math.sin(node.angle) * orbitRy;
                const isSelected = selectedNode?.id === node.id;
                const strokeColor = CATEGORY_STROKE[node.category];
                const [line1, line2] = formatNodeLines(node.label);

                return (
                  <g
                    key={node.id}
                    transform={`translate(${nx}, ${ny})`}
                    onClick={() => setSelectedNodeId(node.id)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={isCore ? -88 : -80}
                      y={isCore ? -28 : -24}
                      width={isCore ? 176 : 160}
                      height={isCore ? 56 : 48}
                      rx={8}
                      fill={isSelected ? '#1D4ED8' : isCore ? '#FAF9F6' : '#FFFFFF'}
                      stroke={isSelected ? '#1D4ED8' : strokeColor}
                      strokeWidth={isSelected ? 2 : 1.4}
                    />
                    <text
                      textAnchor="middle"
                      y={line2 ? -4 : 4}
                      fill={isSelected ? '#FFFFFF' : '#18181B'}
                      fontSize={isCore ? '11.5' : '10.5'}
                      fontWeight={isCore || isSelected ? '600' : '500'}
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {line1}
                    </text>
                    {line2 && (
                      <text
                        textAnchor="middle"
                        y={11}
                        fill={isSelected ? '#E0E7FF' : '#3F3F46'}
                        fontSize={isCore ? '11' : '10'}
                        fontWeight="500"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                      >
                        {line2}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Accessible Keyboard Node Selector Buttons */}
          <div className="mt-4 pt-4 border-t border-[#EFECE4] flex flex-wrap gap-2">
            {topicMap.nodes.map((node) => {
              const active = selectedNode?.id === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                    active
                      ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                      : 'bg-[#FAF9F6] border-[#E5E2DA] text-[#18181B] hover:border-[#1D4ED8]'
                  }`}
                >
                  {node.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Column: Selected Concept Inspector + Debates */}
        <div className="lg:col-span-5 space-y-6">
          {selectedNode && (
            <div className="bg-white border border-[#E5E2DA] rounded-lg p-6">
              <div className="text-xs text-[#57534E]">
                {CATEGORY_LABEL[selectedNode.category]}
              </div>
              <h3 className="mt-1.5 font-editorial text-2xl font-medium text-[#18181B]">
                {selectedNode.label}
              </h3>
              <p className="mt-3 text-sm text-[#3F3F46] leading-relaxed">
                {selectedNode.description}
              </p>

              <div className="mt-5 pt-4 border-t border-[#EFECE4]">
                <h4 className="text-xs font-semibold text-[#78716C] tracking-wide">
                  Guiding Research Question
                </h4>
                <p className="mt-1.5 text-sm text-[#18181B] leading-relaxed italic font-editorial">
                  "{selectedNode.keyQuestion}"
                </p>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onSearchDiscover(selectedNode.suggestedQuery)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors"
                >
                  <Search className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Search Papers on Subtopic</span>
                </button>

                {selectedNode.id !== 'core' && (
                  <button
                    type="button"
                    disabled={isExploring}
                    onClick={() => void runExplore(selectedNode.label)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#18181B] bg-[#FAF9F6] border border-[#D6D3CB] hover:border-[#1D4ED8] rounded-md transition-colors"
                  >
                    <span>Pivot Map Here</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Seminal Questions & Open Debates */}
          <div className="bg-white border border-[#E5E2DA] rounded-lg p-6 space-y-5">
            <div>
              <h3 className="text-xs font-semibold text-[#18181B] tracking-wide mb-2.5">
                Seminal Research Questions
              </h3>
              <ul className="space-y-2 text-sm text-[#3F3F46] leading-relaxed">
                {topicMap.seminalQuestions.map((q, idx) => (
                  <li key={idx} className="flex gap-2.5">
                    <span className="font-mono text-xs text-[#78716C] tabular-nums pt-0.5">
                      0{idx + 1}
                    </span>
                    <span>{q}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-4 border-t border-[#EFECE4]">
              <h3 className="text-xs font-semibold text-[#18181B] tracking-wide mb-2.5">
                Active Methodological Debates
              </h3>
              <ul className="space-y-2 text-sm text-[#3F3F46] leading-relaxed">
                {topicMap.openDebates.map((d, idx) => (
                  <li key={idx} className="flex gap-2.5">
                    <span className="text-[#92400E]" aria-hidden="true">
                      —
                    </span>
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Vector-Matched Papers in Knowledge Base */}
      {topicMap.relatedPapers.length > 0 && (
        <div className="mt-8 bg-white border border-[#E5E2DA] rounded-lg p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#EFECE4]">
            <div>
              <h2 className="font-editorial text-xl font-medium text-[#18181B]">
                Related Papers in Your Knowledge Base
              </h2>
              <p className="text-xs text-[#57534E] mt-0.5">
                Matched by semantic vector similarity to "{topicMap.topic}"
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSearchDiscover(topicMap.topic)}
              className="text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
            >
              Search Live Academic Indices
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            {topicMap.relatedPapers.map((paper) => (
              <div
                key={paper.id}
                className="p-4 bg-[#FAF9F6] border border-[#EFECE4] rounded-md flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="text-xs text-[#57534E]">
                    {paper.venue} · <span className="font-mono tabular-nums">{paper.year}</span>
                  </div>
                  <h3 className="mt-1 font-editorial text-base font-medium text-[#18181B] leading-snug">
                    {paper.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#57534E]">
                    {formatShortAuthors(paper.authors)}
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => onOpenSummarizer(paper)}
                    className="text-[#1D4ED8] hover:underline"
                  >
                    Summarize Paper
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
