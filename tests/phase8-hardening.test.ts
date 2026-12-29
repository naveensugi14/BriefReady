import fs from 'node:fs';
import path from 'node:path';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { Packer } from 'docx';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import analyseHandler from '../api/analyse';
import replyHandler from '../api/analyse-reply';
import healthHandler from '../api/health';
import { buildBriefRecordFromAnalysis } from '../src/lib/analysis/buildAnalysisArtifacts';
import { buildRuleBasedFallbackAnalysis } from '../src/lib/analysis/fallbackAnalysis';
import { sanitizePdfText } from '../src/lib/final-brief/exporters/exportPdf';
import { generateFinalBrief } from '../src/lib/final-brief/generateFinalBrief';
import {
  acceptProposedUpdate,
  buildRuleBasedReplyFallback,
} from '../src/lib/reply-loop/replyLoop';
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

describe('Phase 8: Production Hardening, Backup, Optimization & Integration', () => {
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

  it('runs the complete end-to-end BriefReady workflow from request to final exports', async () => {
    // 1. Initial vague request -> fallback analysis
    const rawRequest =
      'We need a modern website for dental patients with a booking page. Delivery required by January 15.';
    const fallback = buildRuleBasedFallbackAnalysis(rawRequest, 'Offline test run');
    let brief = buildBriefRecordFromAnalysis(fallback);
    expect(brief.clarificationQuestions.length).toBeGreaterThan(0);

    // 2. Client reply arrives with budget & updated deadline
    const reply = buildRuleBasedReplyFallback({
      replyText:
        'Actually, delivery is required by January 25. Approved budget is $5,000. We will supply all final copy.',
      replyId: 'reply-e2e-1',
      replyLabel: 'Client Reply #1',
      existingRequirements: brief.requirements,
      openQuestions: brief.clarificationQuestions,
    });

    brief = {
      ...brief,
      clientReplies: [reply.replyRecord],
      proposedUpdates: reply.proposedUpdates,
    };

    // 3. Accept budget & content updates
    const budgetUpdate = reply.proposedUpdates.find((u) => u.category === 'budget');
    expect(budgetUpdate).toBeDefined();
    if (budgetUpdate) {
      brief = acceptProposedUpdate(brief, budgetUpdate.id);
    }

    // 4. Generate Final Brief v1.0 & persist to localStorage
    const gen1 = generateFinalBrief(brief);
    expect(gen1.document.version).toBe('1.0');
    brief = {
      ...brief,
      finalBrief: gen1.document,
      finalBriefVersions: gen1.versions,
    };
    upsertSavedBrief(brief);

    // 5. Simulate browser refresh
    const reloaded = loadSavedBriefs();
    expect(reloaded).toHaveLength(1);
    expect(reloaded[0].finalBrief?.version).toBe('1.0');

    // 6. Dynamic exporter imports produce valid Markdown, PDF, and DOCX outputs
    const mdMod = await import('../src/lib/final-brief/exporters/exportMarkdown');
    const pdfMod = await import('../src/lib/final-brief/exporters/exportPdf');
    const docxMod = await import('../src/lib/final-brief/exporters/exportDocx');

    const md = mdMod.buildFinalBriefMarkdown(reloaded[0].finalBrief!);
    expect(md).toContain('$5,000');
    expect(md).toContain('## 18. Success Criteria');

    const pdf = pdfMod.buildFinalBriefPdf(reloaded[0].finalBrief!);
    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(3);

    const docxBuffer = await Packer.toBuffer(
      docxMod.buildFinalBriefDocx(reloaded[0].finalBrief!)
    );
    expect(docxBuffer[0]).toBe(0x50);
    expect(docxBuffer[1]).toBe(0x4b);
  });

  it('recovers gracefully from corrupted localStorage and migrates older saved brief records', () => {
    globalThis.localStorage.setItem(BRIEFS_STORAGE_KEY, 'not-json{{{');
    expect(loadSavedBriefs()).toEqual([]);

    // Older record missing Phase 6/7 optional arrays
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
    expect(migrated[0].clientReplies).toEqual([]);
    expect(migrated[0].proposedUpdates).toEqual([]);
    expect(migrated[0].updateHistory).toEqual([]);
    expect(migrated[0].clarificationQuestions[0].status).toBe('open');
  });

  it('exports and restores JSON backups without overwriting existing briefs', () => {
    const base = buildBriefRecordFromAnalysis(
      buildRuleBasedFallbackAnalysis('Need a SaaS landing page.')
    );
    upsertSavedBrief(base);

    const backupJson = exportBriefsBackupJson(loadSavedBriefs());
    expect(backupJson).toContain('"schemaVersion": 1');

    // Duplicate import skips without overwriting
    const dupResult = importBriefsBackupJson(backupJson);
    expect(dupResult.ok).toBe(true);
    expect(dupResult.importedCount).toBe(0);
    expect(dupResult.skippedCount).toBe(1);

    // Clear storage then restore
    globalThis.localStorage.clear();
    const restoreResult = importBriefsBackupJson(backupJson);
    expect(restoreResult.ok).toBe(true);
    expect(restoreResult.importedCount).toBe(1);
    expect(loadSavedBriefs()).toHaveLength(1);

    // Reject invalid JSON & wrong schema
    expect(importBriefsBackupJson('invalid{').ok).toBe(false);
    expect(importBriefsBackupJson(JSON.stringify({ wrong: true })).ok).toBe(false);
  });

  it('sanitizes Unicode punctuation cleanly for jsPDF Helvetica compatibility', () => {
    const raw = '“Modern” site — launch → Q2 ≥ 90% • €5,000 / ₹50,000 / £3,000…';
    const clean = sanitizePdfText(raw);
    expect(clean).toBe('"Modern" site - launch -> Q2 >= 90% - EUR 5,000 / INR 50,000 / GBP 3,000...');
  });

  it('validates /api/health without exposing secret values and handles malformed POST bodies', async () => {
    process.env.GEMINI_API_KEY = 'super-secret-value-never-leak';
    process.env.GEMINI_MODEL = 'test-model-name';

    const health = createMockRes();
    healthHandler({ method: 'GET' } as VercelRequest, health.res);
    expect(health.getStatus()).toBe(200);
    expect(health.getBody()).toEqual({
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

    const badReply = createMockRes();
    await replyHandler(
      { method: 'POST', body: '{bad-json' } as VercelRequest,
      badReply.res
    );
    expect(badReply.getStatus()).toBe(400);
    expect(badReply.getBody().code).toBe('INVALID_REQUEST');
  });

  it('validates vercel.json production headers and API-safe SPA routing fallback', () => {
    const raw = fs.readFileSync(path.resolve(import.meta.dirname, '../vercel.json'), 'utf8');
    const config = JSON.parse(raw) as {
      headers?: { headers?: { key: string; value: string }[] }[];
      rewrites?: { source: string; destination: string }[];
    };

    const headerKeys =
      config.headers?.flatMap((h) => h.headers?.map((kv) => kv.key) ?? []) ?? [];
    expect(headerKeys).toContain('X-Content-Type-Options');
    expect(headerKeys).toContain('X-Frame-Options');
    expect(headerKeys).toContain('Referrer-Policy');

    expect(config.rewrites?.[0]).toEqual({
      source: '/api/(.*)',
      destination: '/api/$1',
    });
    expect(config.rewrites?.[1].source).toContain('(?!api/)');
    expect(config.rewrites?.[1].destination).toBe('/index.html');
  });
});
