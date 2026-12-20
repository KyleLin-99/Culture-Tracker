// Pure helpers for reading contamination from a plate photo (no Deno or network
// code here, so Jest can test them). The prompt is versioned: change the text,
// bump PROMPT_VERSION, and re-run the evaluation (docs/ai/contamination-prompt.md).

export const PROMPT_VERSION = 'contamination-v1';

export const CONTAMINANTS = ['none', 'trichoderma', 'cobweb_mold', 'other_mold', 'bacteria', 'yeast', 'unclear'] as const;
export type Contaminant = (typeof CONTAMINANTS)[number];

export type ContaminationResult = {
  contaminant: Contaminant;
  /** 0 to 1: how sure the model says it is. A suggestion, never a verdict. */
  confidence: number;
  /** One or two sentences on what it saw. */
  notes: string;
};

export const SYSTEM_PROMPT = `You help a mushroom grower check agar plates, grain jars and similar cultures for contamination from one photo.
Look for: Trichoderma (green or dark-green patches, often with a white advancing edge), cobweb mold (fast, wispy, grey-white growth that is lighter and finer than the mycelium), other molds (black, blue, orange, pink), bacteria (wet, slimy, sour-looking patches, often at the edge of the colony), and yeast (cream or pink glossy dots).
Healthy mycelium is usually white and rhizomorphic or tomentose; do not call it contamination just because it is dense or uneven.
Report what is visible only. If the photo is dark, blurry, too far away, or you cannot tell, answer "unclear" with a low confidence. Never claim certainty: the grower will confirm or reject your suggestion.
Always answer by calling the report_plate tool.`;

export const TOOL = {
  name: 'report_plate',
  description: 'Report whether the culture in the photo looks contaminated.',
  input_schema: {
    type: 'object',
    properties: {
      contaminant: { type: 'string', enum: [...CONTAMINANTS], description: 'The most likely contaminant, "none" if it looks clean, or "unclear".' },
      confidence: { type: 'number', minimum: 0, maximum: 1, description: 'How confident you are, from 0 to 1.' },
      notes: { type: 'string', description: 'One or two plain sentences on what you can see and where.' },
    },
    required: ['contaminant', 'confidence', 'notes'],
  },
} as const;

export type PlateContext = { medium: string | null; daysOld: number | null };

/** The text sent with the photo: only what helps reading it, nothing that identifies the lab. */
export function contextText(c: PlateContext): string {
  const parts = ['Check this culture for contamination.'];
  if (c.medium) parts.push(`It is on ${c.medium.replace(/_/g, ' ')}.`);
  if (c.daysOld !== null && c.daysOld >= 0) parts.push(`It was made ${c.daysOld} day${c.daysOld === 1 ? '' : 's'} ago.`);
  return parts.join(' ');
}

/** The body of the Messages API request. */
export function buildRequest(model: string, imageBase64: string, context: PlateContext) {
  return {
    model,
    max_tokens: 400,
    system: SYSTEM_PROMPT,
    tools: [TOOL],
    tool_choice: { type: 'tool', name: TOOL.name },
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: imageBase64 } },
          { type: 'text', text: contextText(context) },
        ],
      },
    ],
  };
}

/** Reads and checks the model's answer; throws a readable error if it isn't usable. */
export function parseResult(response: unknown): ContaminationResult {
  const content = (response as { content?: unknown })?.content;
  const block = Array.isArray(content)
    ? (content.find((b) => (b as { type?: string; name?: string })?.type === 'tool_use' && (b as { name?: string }).name === TOOL.name) as
        | { input?: Record<string, unknown> }
        | undefined)
    : undefined;
  const input = block?.input;
  if (!input) throw new Error('The model gave no answer');
  const contaminant = input.contaminant;
  if (typeof contaminant !== 'string' || !(CONTAMINANTS as readonly string[]).includes(contaminant)) {
    throw new Error('The model gave an answer we don\'t recognise');
  }
  const confidence = Number(input.confidence);
  if (!Number.isFinite(confidence)) throw new Error('The model gave no confidence');
  const notes = typeof input.notes === 'string' ? input.notes.trim().slice(0, 500) : '';
  return {
    contaminant: contaminant as Contaminant,
    confidence: Math.min(1, Math.max(0, Math.round(confidence * 100) / 100)),
    notes,
  };
}

/** Bytes to base64 without blowing the call stack on large photos. */
export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(binary);
}
