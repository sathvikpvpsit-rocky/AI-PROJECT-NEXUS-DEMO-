import type { PaperSummary } from '../src/types/research.ts';

export interface SeedPaper {
  id: string;
  title: string;
  authors: string[];
  year: number;
  venue: string;
  source: 'Curated Corpus';
  doi: string | null;
  url: string | null;
  abstract: string;
  citationsCount: number;
  field: string;
  tags: string[];
  saved: boolean;
  collectionId: string | null;
  summary: PaperSummary | null;
}

export interface SeedCollection {
  id: string;
  name: string;
  description: string;
}

export interface SeedNote {
  id: string;
  paperId: string;
  content: string;
}

export const SEED_COLLECTIONS: SeedCollection[] = [
  {
    id: 'col-lit-review',
    name: 'Literature Review',
    description: 'Foundational papers for survey synthesis and related work sections.',
  },
  {
    id: 'col-methods',
    name: 'Core Methodology',
    description: 'Architectures, retrieval pipelines, and empirical evaluation protocols.',
  },
  {
    id: 'col-reading-queue',
    name: 'Reading Queue',
    description: 'High-priority recent publications queued for deep reading.',
  },
];

export const SEED_PAPERS: SeedPaper[] = [
  {
    id: 'corpus-rag-2020',
    title: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks',
    authors: ['Patrick Lewis', 'Ethan Perez', 'Aleksandra Piktus', 'Fabio Petroni', 'Vladimir Karpukhin'],
    year: 2020,
    venue: 'Advances in Neural Information Processing Systems (NeurIPS)',
    source: 'Curated Corpus',
    doi: '10.48550/arXiv.2005.11401',
    url: 'https://arxiv.org/abs/2005.11401',
    abstract:
      'Large pre-trained language models store factual knowledge in their parameters and achieve strong performance on downstream NLP tasks, yet their ability to access and precisely manipulate knowledge remains limited. We explore a general-purpose fine-tuning recipe for retrieval-augmented generation (RAG) models that combine pre-trained parametric memory with a non-parametric dense vector index over Wikipedia accessed via a neural retriever. On open-domain question answering benchmarks, RAG establishes state-of-the-art accuracy and generates more specific, diverse, and factual language than purely parametric sequence-to-sequence baselines while allowing provenance inspection and hot-swappable knowledge indices.',
    citationsCount: 11480,
    field: 'Artificial Intelligence',
    tags: ['Retrieval-Augmented Generation', 'Dense Retrieval', 'Knowledge Grounding'],
    saved: true,
    collectionId: 'col-lit-review',
    summary: {
      executiveSynthesis:
        'Lewis et al. introduce Retrieval-Augmented Generation (RAG), pairing a pre-trained sequence-to-sequence generator (BART) with a dense neural retriever (DPR) querying an external Wikipedia vector index. By decoupling parametric language fluency from non-parametric factual storage, the framework reduces hallucinations and enables updating world knowledge without retraining model weights.',
      researchQuestion:
        'Can combining parametric neural language models with a differentiable non-parametric dense retrieval memory improve factuality, provenance, and accuracy on knowledge-intensive NLP tasks?',
      methodology:
        'End-to-end joint fine-tuning of a Dense Passage Retriever (BERT bi-encoder with FAISS MIPS index) and a BART-large generator under two marginalization formulations: RAG-Sequence (same document per output sequence) and RAG-Token (different documents per generated token), evaluated on Natural Questions, TriviaQA, WebQuestions, CuratedTrec, Jeopardy Question Generation, and FEVER.',
      keyFindings: [
        'Outperforms both extractive open-domain QA systems and closed-book parametric T5-11B baselines on three of four open-domain QA benchmarks.',
        'Human evaluators rated RAG generations as significantly more factual and specific than BART-only outputs on Jeopardy question generation.',
        'Replacing the underlying Wikipedia index with a newer snapshot immediately updates factual answers without updating model parameters.',
      ],
      limitations: [
        'Retrieval quality acts as an upper bound; missing or noisy top-k passages degrade generation accuracy.',
        'Static single-hop retrieval struggles with multi-hop reasoning queries requiring iterative evidence gathering.',
      ],
      followUpQuestions: [
        'How does iterative or agentic multi-hop retrieval compare with single-pass RAG-Sequence?',
        'What indexing trade-offs arise when scaling FAISS indices beyond Wikipedia to multi-million scholarly PDFs?',
      ],
      generatedAt: '2026-02-10T09:00:00.000Z',
    },
  },
  {
    id: 'corpus-attention-2017',
    title: 'Attention Is All You Need',
    authors: ['Ashish Vaswani', 'Noam Shazeer', 'Niki Parmar', 'Jakob Uszkoreit', 'Llion Jones', 'Aidan N. Gomez'],
    year: 2017,
    venue: 'Advances in Neural Information Processing Systems (NeurIPS)',
    source: 'Curated Corpus',
    doi: '10.48550/arXiv.1706.03762',
    url: 'https://arxiv.org/abs/1706.03762',
    abstract:
      'Dominant sequence transduction models rely on complex recurrent or convolutional neural networks with encoder-decoder structures. We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely. Experiments on two machine translation tasks show these models achieve superior quality while being far more parallelizable and requiring substantially less time to train, achieving 28.4 BLEU on WMT 2014 English-to-German translation.',
    citationsCount: 142300,
    field: 'Artificial Intelligence',
    tags: ['Transformers', 'Self-Attention', 'Sequence Modeling'],
    saved: true,
    collectionId: 'col-methods',
    summary: null,
  },
  {
    id: 'corpus-alphafold2-2021',
    title: 'Highly accurate protein structure prediction with AlphaFold',
    authors: ['John Jumper', 'Richard Evans', 'Alexander Pritzel', 'Tim Green', 'Michael Figurnov', 'Demis Hassabis'],
    year: 2021,
    venue: 'Nature',
    source: 'Curated Corpus',
    doi: '10.1038/s41586-021-03819-2',
    url: 'https://www.nature.com/articles/s41586-021-03819-2',
    abstract:
      'Proteins are essential to life, and understanding their three-dimensional structure facilitates mechanistic insight into biological function. We demonstrate the first computational method capable of regularly predicting protein structures with atomic accuracy even when no similar structure is known. Incorporating evolutionary, physical, and geometric constraints into a novel neural network architecture (Evoformer and invariant point attention), AlphaFold achieves a median backbone accuracy of 0.96 Angstroms r.m.s.d.95 in CASP14.',
    citationsCount: 28940,
    field: 'Biomedical Science',
    tags: ['Protein Folding', 'Structural Biology', 'Geometric Deep Learning'],
    saved: true,
    collectionId: 'col-lit-review',
    summary: null,
  },
  {
    id: 'corpus-dpr-2020',
    title: 'Dense Passage Retrieval for Open-Domain Question Answering',
    authors: ['Vladimir Karpukhin', 'Barlas Oguz', 'Sewon Min', 'Patrick Lewis', 'Ledell Wu', 'Wen-tau Yih'],
    year: 2020,
    venue: 'Proceedings of EMNLP',
    source: 'Curated Corpus',
    doi: '10.18653/v1/2020.emnlp-main.550',
    url: 'https://aclanthology.org/2020.emnlp-main.550/',
    abstract:
      'Open-domain question answering relies on efficient passage retrieval to select candidate contexts, where traditional sparse vector space models such as TF-IDF or BM25 are the de facto method. In this work, we show that retrieval can be practically implemented using dense representations alone, where embeddings are learned from a small number of questions and passages by a simple dual-encoder framework. Evaluated on five open-domain QA datasets, our dense retriever outperforms a strong Lucene-BM25 system by 9% to 19% in top-20 passage retrieval accuracy.',
    citationsCount: 5340,
    field: 'Artificial Intelligence',
    tags: ['Dense Retrieval', 'Bi-Encoder', 'Vector Databases'],
    saved: true,
    collectionId: 'col-methods',
    summary: null,
  },
  {
    id: 'corpus-graphrag-2024',
    title: 'From Local to Global: A Graph RAG Approach to Query-Focused Summarization',
    authors: ['Darren Edge', 'Ha Trinh', 'Newman Cheng', 'Joshua Bradley', 'Alex Chao', 'Jonathan Larson'],
    year: 2024,
    venue: 'arXiv Preprint',
    source: 'Curated Corpus',
    doi: '10.48550/arXiv.2404.16130',
    url: 'https://arxiv.org/abs/2404.16130',
    abstract:
      'Vector-based retrieval-augmented generation excels at localized factual lookups but struggles on global sensemaking queries directed at an entire text corpus, such as identifying overarching themes across thousands of research documents. We introduce Graph RAG, which uses an LLM to extract an entity knowledge graph from source documents, partitions it into hierarchical communities via Leiden clustering, pre-generates community summaries, and synthesizes global answers through map-reduce over community reports.',
    citationsCount: 1620,
    field: 'Artificial Intelligence',
    tags: ['Knowledge Graphs', 'RAG', 'Corpus Summarization'],
    saved: true,
    collectionId: 'col-reading-queue',
    summary: null,
  },
  {
    id: 'corpus-climate-tipping-2022',
    title: 'Exceeding 1.5°C global warming could trigger multiple climate tipping points',
    authors: ['David I. Armstrong McKay', 'Arie Staal', 'Jesse F. Abrams', 'Ricarda Winkelmann', 'Timothy M. Lenton'],
    year: 2022,
    venue: 'Science',
    source: 'Curated Corpus',
    doi: '10.1126/science.abn7950',
    url: 'https://www.science.org/doi/10.1126/science.abn7950',
    abstract:
      'We synthesize paleoclimate records, observational evidence, and Earth system model simulations to reassess sixteen major climate tipping elements and their critical global warming thresholds. Our analysis indicates that even current warming of ~1.1°C leaves the Earth system within the uncertainty range for several tipping points, and exceeding 1.5°C makes abrupt Greenland and West Antarctic ice sheet collapse, boreal permafrost thaw, and low-latitude coral reef die-off likely.',
    citationsCount: 2410,
    field: 'Climate Science',
    tags: ['Tipping Points', 'Earth System Models', 'Cryosphere'],
    saved: false,
    collectionId: null,
    summary: null,
  },
  {
    id: 'corpus-quantum-qec-2023',
    title: 'Suppressing quantum errors by scaling a surface code logical qubit',
    authors: ['Rajeev Acharya', 'Igor Aleiner', 'Richard Allen', 'Trond I. Andersen', 'Hartmut Neven'],
    year: 2023,
    venue: 'Nature',
    source: 'Curated Corpus',
    doi: '10.1038/s41586-022-05434-1',
    url: 'https://www.nature.com/articles/s41586-022-05434-1',
    abstract:
      'Practical quantum computing requires error rates far below those achievable by physical qubits alone. Quantum error correction bridges this gap by encoding logical qubits across many physical qubits. Here we demonstrate experimentally that scaling a superconducting surface code logical qubit from distance-3 (17 physical qubits) to distance-5 (49 physical qubits) modestly reduces the logical error probability per cycle, marking an experimental milestone toward fault-tolerant scaling.',
    citationsCount: 1180,
    field: 'Quantum Computing',
    tags: ['Error Correction', 'Surface Codes', 'Superconducting Qubits'],
    saved: false,
    collectionId: null,
    summary: null,
  },
  {
    id: 'corpus-crispr-prime-2019',
    title: 'Search-and-replace genome editing without double-strand breaks or donor DNA',
    authors: ['Andrew V. Anzalone', 'Peyton B. Randolph', 'Jessie R. Davis', 'Alexander A. Sousa', 'David R. Liu'],
    year: 2019,
    venue: 'Nature',
    source: 'Curated Corpus',
    doi: '10.1038/s41586-019-1711-4',
    url: 'https://www.nature.com/articles/s41586-019-1711-4',
    abstract:
      'Most genetic variants that contribute to human disease are difficult to correct efficiently without introducing excess byproducts. We describe prime editing, a versatile and precise genome editing method that directly writes new genetic information into a specified DNA site using a catalytically impaired Cas9 fused to an engineered reverse transcriptase, programmed with a prime editing guide RNA (pegRNA) that both specifies the target site and encodes the desired edit.',
    citationsCount: 4920,
    field: 'Biomedical Science',
    tags: ['Prime Editing', 'CRISPR', 'Genomics'],
    saved: false,
    collectionId: null,
    summary: null,
  },
  {
    id: 'corpus-semantic-citation-2023',
    title: 'CiteME: Can Language Models Accurately Cite Scientific Claims?',
    authors: ['Ori Press', 'Andreas Hochlehnert', 'Ameya Prabhu', 'Vishaal Udandarao', 'Matthias Bethge'],
    year: 2024,
    venue: 'Advances in Neural Information Processing Systems (NeurIPS) Datasets & Benchmarks',
    source: 'Curated Corpus',
    doi: '10.48550/arXiv.2407.12861',
    url: 'https://arxiv.org/abs/2407.12861',
    abstract:
      'Scientific writing demands verifiable attribution of claims to primary literature. We introduce CiteME, a benchmark derived from peer-reviewed machine learning papers that tests whether language models and literature search agents can identify the exact cited source supporting an excerpted scientific claim. While parametric LLMs frequently hallucinate plausible-sounding references, augmenting models with multi-step academic search tools markedly boosts exact-citation precision.',
    citationsCount: 285,
    field: 'Artificial Intelligence',
    tags: ['Citation Verification', 'Scientific Benchmarks', 'Scholarly Search'],
    saved: true,
    collectionId: 'col-reading-queue',
    summary: null,
  },
  {
    id: 'corpus-neuro-connectome-2024',
    title: 'Neuronal wiring diagram of an adult brain',
    authors: ['Sven Dorkenwald', 'Arie Matsliah', 'Amy R. Sterling', 'Philipp Schlegel', 'Mala Murthy', 'Sebastian Seung'],
    year: 2024,
    venue: 'Nature',
    source: 'Curated Corpus',
    doi: '10.1038/s41586-024-07558-y',
    url: 'https://www.nature.com/articles/s41586-024-07558-y',
    abstract:
      'Connections between neurons can be mapped by acquiring and analyzing nanoscale electron microscopic brain images. We present the first complete neuronal wiring diagram (connectome) of an adult Drosophila melanogaster brain, containing 139,255 neurons and 54.5 million chemical synapses reconstructed via automated convolutional segmentation coupled with global human proofreading, providing an open reference resource for circuit neuroscience.',
    citationsCount: 640,
    field: 'Neuroscience',
    tags: ['Connectomics', 'Neural Circuits', 'Electron Microscopy'],
    saved: false,
    collectionId: null,
    summary: null,
  },
  {
    id: 'corpus-ocean-heat-2023',
    title: 'Mini-review: Ocean thermal stratification and vertical heat uptake under anthropogenic forcing',
    authors: ['Lijing Cheng', 'Karina von Schuckmann', 'John P. Abraham', 'Kevin E. Trenberth', 'Michael E. Mann'],
    year: 2023,
    venue: 'Nature Reviews Earth & Environment',
    source: 'Curated Corpus',
    doi: '10.1038/s43017-022-00345-1',
    url: 'https://www.nature.com/articles/s43017-022-00345-1',
    abstract:
      'Over 90% of excess heat trapped by anthropogenic greenhouse gases accumulates in the global ocean. Synthesizing Argo profiling float observations and CMIP6 ensembles, we show that upper-2000m ocean stratification increased by 5.3% since 1960, weakening vertical mixing, impeding deep-ocean oxygenation, and altering regional carbon uptake efficiency across subtropical gyres.',
    citationsCount: 412,
    field: 'Climate Science',
    tags: ['Ocean Heat Content', 'Stratification', 'CMIP6'],
    saved: false,
    collectionId: null,
    summary: null,
  },
  {
    id: 'corpus-lora-2021',
    title: 'LoRA: Low-Rank Adaptation of Large Language Models',
    authors: ['Edward J. Hu', 'Yelong Shen', 'Phillip Wallis', 'Zeyuan Allen-Zhu', 'Yuanzhi Li', 'Weizhu Chen'],
    year: 2021,
    venue: 'International Conference on Learning Representations (ICLR)',
    source: 'Curated Corpus',
    doi: '10.48550/arXiv.2106.09685',
    url: 'https://arxiv.org/abs/2106.09685',
    abstract:
      'Full fine-tuning of billion-parameter language models is prohibitively expensive in compute and storage. We propose Low-Rank Adaptation (LoRA), which freezes pre-trained model weights and injects trainable rank decomposition matrices into each layer of the Transformer architecture. LoRA reduces the number of trainable parameters by 10,000x and GPU memory requirements by 3x on GPT-3 175B while matching or exceeding full fine-tuning quality with zero added inference latency.',
    citationsCount: 16890,
    field: 'Artificial Intelligence',
    tags: ['Parameter-Efficient Fine-Tuning', 'Transformers', 'Optimization'],
    saved: false,
    collectionId: null,
    summary: null,
  },
];

export const SEED_NOTES: SeedNote[] = [
  {
    id: 'note-rag-1',
    paperId: 'corpus-rag-2020',
    content:
      'Compare RAG-Token vs RAG-Sequence marginalization when synthesizing multi-document literature reviews. Key baseline for section 2.1.',
  },
  {
    id: 'note-dpr-1',
    paperId: 'corpus-dpr-2020',
    content:
      'Dense bi-encoder outperforms BM25 by 9–19% on top-20 recall; hybrid lexical + dense cosine scoring combines exact DOI/terminology hits with semantic matches.',
  },
];
