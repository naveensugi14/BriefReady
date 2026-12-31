import { describe, expect, it } from 'vitest';
import {
  buildModelChain,
  generateGeminiJsonWithFailover,
  isTransientGeminiError,
} from '../api/_geminiRetry';

describe('Gemini retry and model failover', () => {
  it('deduplicates model chain keeping primary first and env extras ahead of defaults', () => {
    const chain = buildModelChain('gemini-3.5-flash-lite', 'gemini-custom-flash, gemini-3.1-flash-lite');
    expect(chain[0]).toBe('gemini-3.5-flash-lite');
    expect(chain[1]).toBe('gemini-custom-flash');
    expect(chain[2]).toBe('gemini-3.1-flash-lite');
    // No duplicates
    expect(new Set(chain).size).toBe(chain.length);
  });

  it('classifies transient vs non-retryable Gemini errors accurately', () => {
    expect(isTransientGeminiError({ status: 503, message: 'UNAVAILABLE' })).toBe(true);
    expect(isTransientGeminiError({ status: 429, message: 'RESOURCE_EXHAUSTED' })).toBe(true);
    expect(isTransientGeminiError({ name: 'AbortError', message: 'aborted' })).toBe(true);
    expect(isTransientGeminiError(new Error('fetch failed'))).toBe(true);
    expect(isTransientGeminiError({ status: 401, message: 'API key not valid' })).toBe(false);
    expect(isTransientGeminiError({ status: 403, message: 'Permission denied' })).toBe(false);
    expect(isTransientGeminiError({ status: 400, message: 'Bad request' })).toBe(false);
  });

  it('fails over automatically to next healthy model when primary returns 503', async () => {
    const called: string[] = [];
    const result = await generateGeminiJsonWithFailover({
      apiKey: 'test-key',
      primaryModel: 'gemini-3.5-flash-lite',
      contents: 'test',
      systemInstruction: 'test',
      responseJsonSchema: {},
      generateFn: async (model) => {
        called.push(model);
        if (model === 'gemini-3.5-flash-lite') {
          throw Object.assign(new Error('This model is currently experiencing high demand.'), {
            status: 503,
          });
        }
        return { text: '{"ok":true}' };
      },
    });

    expect(called).toEqual(['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']);
    expect(result.modelUsed).toBe('gemini-3.1-flash-lite');
    expect(result.usedFallbackModel).toBe(true);
    expect(result.attempts).toBe(2);
    expect(result.text).toBe('{"ok":true}');
  });

  it('fails over when primary returns an empty response', async () => {
    const result = await generateGeminiJsonWithFailover({
      apiKey: 'test-key',
      primaryModel: 'gemini-3.5-flash-lite',
      contents: 'test',
      systemInstruction: 'test',
      responseJsonSchema: {},
      generateFn: async (model) =>
        model === 'gemini-3.5-flash-lite' ? { text: '   ' } : { text: '{"recovered":true}' },
    });

    expect(result.modelUsed).toBe('gemini-3.1-flash-lite');
    expect(result.attempts).toBe(2);
  });

  it('fails fast without retrying invalid API key (401)', async () => {
    let calls = 0;
    await expect(
      generateGeminiJsonWithFailover({
        apiKey: 'bad-key',
        primaryModel: 'gemini-3.5-flash-lite',
        contents: 'test',
        systemInstruction: 'test',
        responseJsonSchema: {},
        generateFn: async () => {
          calls += 1;
          throw Object.assign(new Error('API key not valid'), { status: 401 });
        },
      })
    ).rejects.toThrow(/API key not valid/i);
    expect(calls).toBe(1);
  });
});
