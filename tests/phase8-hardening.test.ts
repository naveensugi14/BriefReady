import fs from 'node:fs';
import path from 'node:path';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import analyseHandler from '../api/analyse';
import healthHandler from '../api/health';
import { buildBriefRecordFromAnalysis } from '../src/lib/analysis/buildAnalysisArtifacts';
import { buildRuleBasedFallbackAnalysis } from '../src/lib/analysis/fallbackAnalysis';
import { formatCompleteBrief } from '../src/lib/brief-generator/formatBrief';
import { formatQuestionsForCopy } from '../src/lib/clarification/generateQuestions';
import {
  BRIEFS_STORAGE_KEY,
  exportBriefsBackupJson,
  importBriefsBackupJson,
  loadSavedBriefs,
  upsertSavedBrief,
} from '../src/lib/storage/briefStorage';

function createMemoryLocalStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

function createMockRes() {
  let statusCode = 200;
  let body: unknown = null;
  const headers: Record<string, string> = {};
  const res = {
    setHeader(key: string, value: string) {
      headers[key] = value;
      return res;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: unknown) {
      body = payload;
      return res;
    },
  } as unknown as VercelResponse;
  return {
    res,
    getStatus: () => statusCode,
    getBody: () => body as Record<string, unknown>,
    getHeaders: () => headers,
  };
}

describe('Core Round 2: Hardening, Persistence, Backup & API Safety', () => {
  const originalKey = process.env.GEMINI_API_KEY;
  const originalModel = process.env.GEMINI_MODEL;
  let originalStorage: Storage | undefined;

  beforeEach(() => {
    originalStorage = (globalThis as { localStorage?: Storage }).localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryLocalStorage(),
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
    if (originalModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = originalModel;
    if (originalStorage === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      Object.defineProperty(globalThis, 'localStorage', {
        value: originalStorage,
        configurable: true,
        writable: true,
      });
    }
  });

  it('runs the core Round 2 workflow from pasted request to draft brief and copyable questions', () => {
    const rawRequest =
      'We need a modern website for SweetCrumb bakery with a menu page and order form. Launch ASAP.';
    const fallback = buildRuleBasedFallbackAnalysis(rawRequest, 'Offline test run');
    const brief = buildBriefRecordFromAnalysis(fallback);

    expect(brief.vagueTerms.length).toBeGreaterThan(0);
    expect(brief.checklist).toHaveLength(10);
    expect(brief.clarificationQuestions.length).toBeGreaterThan(0);

    const copiedQuestions = formatQuestionsForCopy(brief.clarificationQuestions.slice(0, 5));
    expect(copiedQuestions).toContain('1. ');
    expect(copiedQuestions).not.toMatch(/launch gate|completion criteria|assumption/i);

    upsertSavedBrief(brief);
    const reloaded = loadSavedBriefs();
    expect(reloaded).toHaveLength(1);

    const markdown = formatCompleteBrief(reloaded[0].document, false);
    expect(markdown).toContain('To be confirmed');
    expect(markdown).toContain('## Unresolved Decisions');
  });

  it('recovers gracefully from corrupted localStorage and ignores removed legacy fields', () => {
    globalThis.localStorage.setItem(BRIEFS_STORAGE_KEY, 'not-json{{{');
    expect(loadSavedBriefs()).toEqual([]);

    const legacyRecord = [
      {
        id: 'legacy-1',
        title: 'Legacy Project',
        clientLabel: 'Saved earlier',
        updatedAt: 'Yesterday',
        readinessStatus: 'draft',
        confirmedCount: 0,
        unclearCount: 0,
        missingCount: 0,
        isSampleData: false,
        originalRequest: 'Old request',
        vagueTerms: [],
        requirements: [],
        checklist: [],
        clientReplies: [{ id: 'ignored' }],
        clarificationQuestions: [
          {
            id: 'lq1',
            priority: 1,
            question: 'What is the budget?',
            whyItMatters: 'Scope.',
            relatedCategory: 'budget',
          },
        ],
        document: {
          title: 'Legacy Project',
          objective: 'To be confirmed',
          confirmedScope: [],
          deliverables: [],
          constraints: [],
          responsibilities: [],
          timeline: 'To be confirmed',
          definitionOfDone: 'To be confirmed',
          unresolvedDecisions: [],
        },
      },
    ];
    globalThis.localStorage.setItem(BRIEFS_STORAGE_KEY, JSON.stringify(legacyRecord));

    const migrated = loadSavedBriefs();
    expect(migrated).toHaveLength(1);
    expect(migrated[0].clarificationQuestions[0].priority).toBe(1);
  });

  it('exports and restores JSON backups without overwriting existing briefs', () => {
    const base = buildBriefRecordFromAnalysis(
      buildRuleBasedFallbackAnalysis('Need a SaaS landing page.')
    );
    upsertSavedBrief(base);

    const backupJson = exportBriefsBackupJson(loadSavedBriefs());
    expect(backupJson).toContain('"schemaVersion": 1');

    const dupResult = importBriefsBackupJson(backupJson);
    expect(dupResult.ok).toBe(true);
    expect(dupResult.importedCount).toBe(0);
    expect(dupResult.skippedCount).toBe(1);

    globalThis.localStorage.clear();
    const restoreResult = importBriefsBackupJson(backupJson);
    expect(restoreResult.ok).toBe(true);
    expect(restoreResult.importedCount).toBe(1);
    expect(loadSavedBriefs()).toHaveLength(1);

    expect(importBriefsBackupJson('invalid{').ok).toBe(false);
    expect(importBriefsBackupJson(JSON.stringify({ wrong: true })).ok).toBe(false);
  });

  it('validates /api/health without exposing secret values and handles malformed POST bodies', async () => {
    process.env.GEMINI_API_KEY = 'super-secret-value-never-leak';
    process.env.GEMINI_MODEL = 'test-model-name';

    const health = createMockRes();
    healthHandler({ method: 'GET' } as VercelRequest, health.res);
    expect(health.getStatus()).toBe(200);
    expect(health.getBody()).toEqual({
      ok: true,
      status: 'ok',
      service: 'briefready-api',
      geminiConfigured: true,
      modelConfigured: true,
    });
    expect(JSON.stringify(health.getBody())).not.toContain('super-secret-value-never-leak');

    const badHealth = createMockRes();
    healthHandler({ method: 'POST' } as VercelRequest, badHealth.res);
    expect(badHealth.getStatus()).toBe(405);

    const badAnalyse = createMockRes();
    await analyseHandler(
      { method: 'POST', body: '{bad-json' } as VercelRequest,
      badAnalyse.res
    );
    expect(badAnalyse.getStatus()).toBe(400);
    expect(badAnalyse.getBody().code).toBe('INVALID_REQUEST');
  });

  it('validates vercel.json production headers and omits dev-breaking catch-all rewrites', () => {
    const raw = fs.readFileSync(path.resolve(import.meta.dirname, '../vercel.json'), 'utf8');
    const config = JSON.parse(raw) as {
      framework?: string;
      buildCommand?: string;
      outputDirectory?: string;
      headers?: { headers?: { key: string; value: string }[] }[];
      rewrites?: { source: string; destination: string }[];
    };

    expect(config.framework).toBe('vite');
    expect(config.outputDirectory).toBe('dist');
    expect(config.rewrites).toBeUndefined();
    expect(
      (config.headers ?? []).some((group) =>
        (group.headers ?? []).some((h) => h.key === 'X-Content-Type-Options')
      )
    ).toBe(true);
  });
});
