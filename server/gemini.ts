import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  InTextCitationSuggestion,
  Paper,
  PaperSummary,
  SynthesisResult,
  TopicMap,
} from '../src/types/research.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please verify your API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(operation: () => Promise<T>, retries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.includes('API_KEY_INVALID') ||
        msg.includes('PERMISSION_DENIED') ||
        msg.includes('not configured')
      ) {
        throw err;
      }
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 450 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

export async function embedText(text: string): Promise<number[] | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;

  try {
    const ai = getAiClient();
    const result = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: text.slice(0, 3500),
    });
    const values = result.embeddings?.[0]?.values;
    return Array.isArray(values) && values.length > 0 ? values : null;
  } catch {
    return null;
  }
}

export async function summarizePaperWithGemini(input: {
  title: string;
  authors: string[];
  year?: number;
  venue?: string;
  text: string;
}): Promise<PaperSummary> {
  const ai = getAiClient();

  const prompt = [
    'Analyze the following academic research paper or abstract and produce a rigorous, structured scholarly summary.',
    `Title: ${input.title}`,
    `Authors: ${input.authors.join(', ') || 'Not specified'}`,
    input.venue ? `Venue: ${input.venue} (${input.year ?? ''})` : '',
    '',
    'Text:',
    input.text.slice(0, 18000),
  ]
    .filter(Boolean)
    .join('\n');

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are a senior academic research analyst. Write concise, accurate scholarly summaries grounded strictly in the provided text without inventing metrics or claims not present in the source.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSynthesis: {
              type: Type.STRING,
              description: '2-3 crisp sentences synthesizing the paper contribution.',
            },
            researchQuestion: {
              type: Type.STRING,
              description: 'Single clear sentence stating the core research question or hypothesis.',
            },
            methodology: {
              type: Type.STRING,
              description: '2-3 sentences summarizing experimental setup, architecture, or empirical method.',
            },
            keyFindings: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 to 4 concrete key empirical or theoretical findings.',
            },
            limitations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 3 explicit limitations, assumptions, or open boundaries.',
            },
            followUpQuestions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 3 sharp follow-up research questions a scholar should investigate next.',
            },
          },
          required: [
            'executiveSynthesis',
            'researchQuestion',
            'methodology',
            'keyFindings',
            'limitations',
            'followUpQuestions',
          ],
        },
      },
    })
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Omit<PaperSummary, 'generatedAt'>;

  return {
    executiveSynthesis: parsed.executiveSynthesis || 'Summary unavailable.',
    researchQuestion: parsed.researchQuestion || 'Not explicitly stated.',
    methodology: parsed.methodology || 'Not explicitly detailed.',
    keyFindings: Array.isArray(parsed.keyFindings) ? parsed.keyFindings : [],
    limitations: Array.isArray(parsed.limitations) ? parsed.limitations : [],
    followUpQuestions: Array.isArray(parsed.followUpQuestions) ? parsed.followUpQuestions : [],
    generatedAt: new Date().toISOString(),
  };
}

export async function synthesizeLiteratureWithGemini(
  query: string,
  papers: Paper[]
): Promise<SynthesisResult> {
  const ai = getAiClient();
  const selected = papers.slice(0, 6);

  const context = selected
    .map(
      (p, idx) =>
        `[${idx + 1}] (${p.id}) "${p.title}" — ${p.authors.slice(0, 3).join(', ')} (${p.year}, ${p.venue})\nAbstract: ${p.abstract.slice(0, 750)}`
    )
    .join('\n\n');

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Research query: "${query}"\n\nRetrieved papers:\n${context}\n\nSynthesize these papers into a concise cross-paper literature brief referencing papers as [1], [2], etc.`,
      config: {
        systemInstruction:
          'You are an academic literature synthesis engine. Cite only the provided numbered papers using [1], [2], etc. Never fabricate references.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overview: {
              type: Type.STRING,
              description: '3-4 sentence scholarly synthesis referencing papers as [1], [2], etc.',
            },
            consensusPoints: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-3 themes where the retrieved literature aligns.',
            },
            methodologicalApproaches: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-3 distinct methods or frameworks compared across the papers.',
            },
            researchGaps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-3 open questions or methodological gaps suggested by the corpus.',
            },
          },
          required: [
            'overview',
            'consensusPoints',
            'methodologicalApproaches',
            'researchGaps',
          ],
        },
      },
    })
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Omit<
    SynthesisResult,
    'citedPaperIds'
  >;

  return {
    overview: parsed.overview || '',
    consensusPoints: Array.isArray(parsed.consensusPoints) ? parsed.consensusPoints : [],
    methodologicalApproaches: Array.isArray(parsed.methodologicalApproaches)
      ? parsed.methodologicalApproaches
      : [],
    researchGaps: Array.isArray(parsed.researchGaps) ? parsed.researchGaps : [],
    citedPaperIds: selected.map((p) => p.id),
  };
}

export async function askPaperQuestionWithGemini(input: {
  title: string;
  abstract: string;
  question: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<string> {
  const ai = getAiClient();
  const transcript = input.history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Researcher' : 'Assistant'}: ${m.content}`)
    .join('\n');

  const prompt = [
    `Paper Title: ${input.title}`,
    `Paper Text / Abstract:\n${input.abstract.slice(0, 14000)}`,
    transcript ? `\nConversation so far:\n${transcript}` : '',
    `\nResearcher Question: ${input.question}`,
  ]
    .filter(Boolean)
    .join('\n');

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'Answer the researcher concisely (3-6 sentences) grounded strictly in the paper text. If a detail is not covered in the paper text, state that clearly rather than speculating.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );

  return (response.text ?? 'Unable to generate an answer for this question.').trim();
}

export async function exploreTopicWithGemini(
  topic: string,
  relatedPapers: Paper[]
): Promise<TopicMap> {
  const ai = getAiClient();

  const paperTitles = relatedPapers
    .slice(0, 5)
    .map((p) => `- ${p.title} (${p.year})`)
    .join('\n');

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Create a structured academic topic map for: "${topic}".\n\nRelevant papers already in the user's knowledge base:\n${paperTitles || '(none)'}`,
      config: {
        systemInstruction:
          'You are a scholarly domain cartographer. Produce exactly 6 distinct satellite concept nodes around the central topic spanning subtopics, methods, frontiers, and cross-disciplinary bridges. Keep labels concise (2-4 words).',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overview: {
              type: Type.STRING,
              description: '2-3 sentence scholarly overview framing the research landscape.',
            },
            seminalQuestions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 foundational research questions driving this field.',
            },
            openDebates: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-3 active methodological or theoretical debates.',
            },
            nodes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  label: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    description: 'One of: subtopic, frontier, method, bridge',
                  },
                  description: { type: Type.STRING },
                  keyQuestion: { type: Type.STRING },
                  suggestedQuery: { type: Type.STRING },
                },
                required: [
                  'id',
                  'label',
                  'category',
                  'description',
                  'keyQuestion',
                  'suggestedQuery',
                ],
              },
            },
          },
          required: ['overview', 'seminalQuestions', 'openDebates', 'nodes'],
        },
      },
    })
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    overview?: string;
    seminalQuestions?: string[];
    openDebates?: string[];
    nodes?: Array<{
      id: string;
      label: string;
      category: string;
      description: string;
      keyQuestion: string;
      suggestedQuery: string;
    }>;
  };

  const validCategories = new Set(['subtopic', 'frontier', 'method', 'bridge']);
  const rawNodes = Array.isArray(parsed.nodes) ? parsed.nodes.slice(0, 6) : [];
  const total = Math.max(rawNodes.length, 1);

  const centerNode = {
    id: 'core',
    label: topic,
    category: 'core' as const,
    description: parsed.overview || `Core research landscape for ${topic}.`,
    keyQuestion: parsed.seminalQuestions?.[0] || `What defines current progress in ${topic}?`,
    suggestedQuery: topic,
    angle: 0,
    radius: 0,
  };

  const satelliteNodes = rawNodes.map((node, index) => ({
    id: node.id || `node-${index + 1}`,
    label: node.label,
    category: (validCategories.has(node.category) ? node.category : 'subtopic') as
      | 'subtopic'
      | 'frontier'
      | 'method'
      | 'bridge',
    description: node.description,
    keyQuestion: node.keyQuestion,
    suggestedQuery: node.suggestedQuery || `${topic} ${node.label}`,
    angle: (index * (2 * Math.PI)) / total - Math.PI / 2,
    radius: index % 2 === 0 ? 155 : 175,
  }));

  const edges = satelliteNodes.map((node) => ({
    from: 'core',
    to: node.id,
    relation: node.category,
  }));

  return {
    topic,
    overview: parsed.overview || '',
    seminalQuestions: Array.isArray(parsed.seminalQuestions) ? parsed.seminalQuestions : [],
    openDebates: Array.isArray(parsed.openDebates) ? parsed.openDebates : [],
    nodes: [centerNode, ...satelliteNodes],
    edges,
    relatedPapers,
  };
}

export async function generateInTextCitationWithGemini(
  paper: Paper,
  style: string,
  contextNote: string
): Promise<InTextCitationSuggestion> {
  const ai = getAiClient();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Paper: "${paper.title}" by ${paper.authors.join(', ')} (${paper.year}, ${paper.venue}).\nAbstract: ${paper.abstract.slice(0, 1200)}\nCitation Style: ${style.toUpperCase()}\nResearcher drafting context: ${contextNote || 'Related work section of an academic paper'}`,
      config: {
        systemInstruction:
          'You are an academic writing editor. Provide accurate in-text citation examples following the requested style (APA 7th, MLA 9th, IEEE, Chicago 17th, or BibTeX \\cite{}).',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            narrative: {
              type: Type.STRING,
              description: 'Narrative in-text citation sentence where the author is part of the sentence.',
            },
            parenthetical: {
              type: Type.STRING,
              description: 'Parenthetical or bracketed in-text citation sentence.',
            },
            literatureReviewSentence: {
              type: Type.STRING,
              description: 'A polished 2-sentence literature review paragraph excerpt citing this work accurately.',
            },
          },
          required: ['narrative', 'parenthetical', 'literatureReviewSentence'],
        },
      },
    })
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as InTextCitationSuggestion;
  return {
    narrative: parsed.narrative || '',
    parenthetical: parsed.parenthetical || '',
    literatureReviewSentence: parsed.literatureReviewSentence || '',
  };
}
