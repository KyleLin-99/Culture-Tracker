import { describe, expect, it } from '@jest/globals';

import {
  buildRequest,
  CONTAMINANTS,
  contextText,
  parseResult,
  PROMPT_VERSION,
  TOOL,
  toBase64,
} from '../../../supabase/functions/_shared/contamination';

const answer = (input: Record<string, unknown>) => ({ content: [{ type: 'text', text: 'ok' }, { type: 'tool_use', name: TOOL.name, input }] });

describe('the request sent to Claude', () => {
  it('sends the photo and one short line of context, and forces the report tool', () => {
    const body = buildRequest('claude-test', 'QUJD', { medium: 'agar', daysOld: 5 });
    expect(body.model).toBe('claude-test');
    expect(body.tool_choice).toEqual({ type: 'tool', name: 'report_plate' });
    expect(body.messages[0].content[0]).toEqual({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'QUJD' } });
    expect(body.messages[0].content[1]).toEqual({ type: 'text', text: 'Check this culture for contamination. It is on agar. It was made 5 days ago.' });
  });

  it('says nothing about the lab, strain or person, and copes with missing details', () => {
    expect(contextText({ medium: null, daysOld: null })).toBe('Check this culture for contamination.');
    expect(contextText({ medium: 'spore_print', daysOld: 1 })).toBe('Check this culture for contamination. It is on spore print. It was made 1 day ago.');
    expect(contextText({ medium: 'agar', daysOld: -3 })).toBe('Check this culture for contamination. It is on agar.');
  });

  it('lets the model answer only with the known contaminants', () => {
    expect(TOOL.input_schema.properties.contaminant.enum).toEqual([...CONTAMINANTS]);
    expect(PROMPT_VERSION).toBe('contamination-v1');
  });
});

describe('reading the answer', () => {
  it('accepts a good answer, rounding confidence and trimming notes', () => {
    expect(parseResult(answer({ contaminant: 'trichoderma', confidence: 0.7349, notes: '  Green patch at the edge. ' }))).toEqual({
      contaminant: 'trichoderma', confidence: 0.73, notes: 'Green patch at the edge.',
    });
  });

  it('keeps confidence between 0 and 1', () => {
    expect(parseResult(answer({ contaminant: 'none', confidence: 1.4, notes: '' })).confidence).toBe(1);
    expect(parseResult(answer({ contaminant: 'none', confidence: -2, notes: '' })).confidence).toBe(0);
  });

  it('cuts very long notes', () => {
    expect(parseResult(answer({ contaminant: 'unclear', confidence: 0.1, notes: 'x'.repeat(900) })).notes).toHaveLength(500);
  });

  it('refuses answers it can\'t use', () => {
    expect(() => parseResult({ content: [{ type: 'text', text: 'It looks fine' }] })).toThrow('The model gave no answer');
    expect(() => parseResult(null)).toThrow('The model gave no answer');
    expect(() => parseResult(answer({ contaminant: 'aliens', confidence: 0.5, notes: '' }))).toThrow("recognise");
    expect(() => parseResult(answer({ contaminant: 'none', confidence: 'high', notes: '' }))).toThrow('no confidence');
  });
});

describe('photo bytes', () => {
  it('encodes to base64, including large inputs', () => {
    expect(toBase64(new Uint8Array([65, 66, 67]))).toBe('QUJD');
    const big = new Uint8Array(200_000).fill(7);
    expect(atob(toBase64(big))).toHaveLength(200_000);
  });
});
