import type { VercelRequest, VercelResponse } from '@vercel/node';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import replyHandler from '../api/analyse-reply';
import {
  createCustomQuestion,
  formatQuestionsForCopy,
  generateClarificationQuestions,
  reorderQuestions,
} from '../src/lib/clarification/generateQuestions';
import { runGapCheck } from '../src/lib/gap-check/gapCheck';
import { calculateStartReadiness, recalculateReviewState } from '../src/lib/gap-check/readiness';
import { DEFAULT_SOURCE_ID } from '../src/lib/proof-check/proofCheck';
import {
  acceptProposedUpdate,
  buildAllSources,
  buildRuleBasedReplyFallback,
  rejectProposedUpdate,
  verifyReplyUpdates,
} from '../src/lib/reply-loop/replyLoop';
import {
  loadSavedBriefs,
  upsertSavedBrief,
} from '../src/lib/storage/briefStorage';
import type { BriefRecord, RequirementItem } from '../src/types/brief';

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

function makeBrief(requirements: RequirementItem[], originalRequest: string): BriefRecord {
  const gap = runGapCheck(requirements);
  const questions = generateClarificationQuestions({ requirements, checklist: gap.items });
  return {
    id: 'brief-p6-1',
    title: 'Phase 6 Test Project',
    clientLabel: 'Live AI analysis',
    updatedAt: 'Just now',
    readinessStatus: calculateStartReadiness(gap, requirements).status,
    confirmedCount: requirements.filter((r) => r.classification === 'confirmed').length,
    unclearCount: requirements.filter((r) => r.classification === 'unclear').length,
    missingCount: requirements.filter((r) => r.classification === 'missing').length,
    isSampleData: false,
    originalRequest,
    vagueTerms: ['modern'],
    requirements,
    checklist: gap.items,
    clarificationQuestions: questions,
    clientReplies: [],
    proposedUpdates: [],
    updateHistory: [],
    document: {
      title: 'Phase 6 Test Project',
      objective: 'Deliver a client website.',
      confirmedScope: [],
      deliverables: [],
      constraints: [],
      responsibilities: [],
      timeline: 'Delivery required by January 15.',
      definitionOfDone: 'To be confirmed.',
      unresolvedDecisions: [],
    },
  };
}

describe('Phase 6: Clarification Engine & Reply Loop', () => {
  const originalApiKey = process.env.GEMINI_API_KEY;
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
    if (originalApiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalApiKey;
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

  it('1. generates ranked questions from missing checklist information', () => {
    const reqs: RequirementItem[] = [
      {
        id: 'o1',
        description: 'Build marketing website.',
        category: 'objective',
        classification: 'confirmed',
        sourceQuote: 'Build marketing website.',
        reason: 'Explicit.',
        proofStatus: 'verified',
        evidenceStatus: 'verified',
      },
    ];
    const gap = runGapCheck(reqs);
    const questions = generateClarificationQuestions({ requirements: reqs, checklist: gap.items });

    expect(questions.length).toBeGreaterThanOrEqual(5);
    expect(questions[0].priority).toBe(1);
    expect(questions[0].priorityLevel).toBe('critical');
    expect(questions.some((q) => q.relatedCategory === 'timeline')).toBe(true);
    expect(questions.some((q) => q.relatedCategory === 'completion_criteria')).toBe(true);
    expect(questions.some((q) => q.relatedCategory === 'budget')).toBe(true);
    expect(formatQuestionsForCopy(questions.slice(0, 5))).toContain('Why it matters:');
  });

  it('2. generates specific questions for unclear, contradictory, and vague items without duplicates', () => {
    const reqs: RequirementItem[] = [
      {
        id: 'c1',
        description: 'Static website only.',
        category: 'constraint',
        classification: 'unclear',
        sourceQuote: 'Static only.',
        reason: 'Conflicts with login.',
        proofStatus: 'needs_review',
        evidenceStatus: 'needs_review',
        isContradictory: true,
      },
      {
        id: 'u1',
        description: 'Online booking flow.',
        category: 'feature',
        classification: 'unclear',
        sourceQuote: 'book online',
        reason: 'Tool unspecified.',
        proofStatus: 'verified',
        evidenceStatus: 'verified',
      },
    ];
    const gap = runGapCheck(reqs);
    const questions = generateClarificationQuestions({
      requirements: reqs,
      checklist: gap.items,
      vagueTerms: [
        {
          term: 'modern',
          quote: 'modern layout',
          clarificationNeeded: 'Ask for 2-3 visual references.',
        },
      ],
    });

    // Contradiction ranks #1!
    expect(questions[0].whyItMatters).toMatch(/contradiction/i);
    expect(questions.some((q) => q.question.includes('Online booking flow'))).toBe(true);
    expect(questions.some((q) => q.question.includes('"modern"'))).toBe(true);
    // No duplicate normalized questions
    const normalized = questions.map((q) => q.question.toLowerCase());
    expect(new Set(normalized).size).toBe(normalized.length);
  });

  it('3. supports adding, editing, reordering, marking answered, and deleting questions', () => {
    const custom = createCustomQuestion({
      question: 'Will you need multilingual pages at launch?',
      whyItMatters: 'Impacts routing and translation effort.',
      relatedCategory: 'content',
    });
    const list = [
      custom,
      createCustomQuestion({
        question: 'Which CMS do you prefer?',
        whyItMatters: 'Affects hosting cost.',
        relatedCategory: 'feature',
      }),
    ];

    const reordered = reorderQuestions(list, 0, 1);
    expect(reordered[0].question).toBe('Which CMS do you prefer?');
    expect(reordered[0].priority).toBe(1);
    expect(reordered[1].priority).toBe(2);

    const edited = reordered.map((q) =>
      q.id === custom.id ? { ...q, question: 'Updated question text?', status: 'answered' as const } : q
    );
    expect(edited[1].question).toBe('Updated question text?');
    expect(edited[1].status).toBe('answered');

    const deleted = edited.filter((q) => q.id !== custom.id);
    expect(deleted).toHaveLength(1);
  });

  it('4 & 5. pastes a client reply, extracts answers, and preserves the original request', () => {
    const originalRequest = 'Delivery required by January 15. Build a 3-page site.';
    const brief = makeBrief(
      [
        {
          id: 't1',
          description: 'Delivery required by January 15.',
          category: 'timeline',
          classification: 'confirmed',
          sourceQuote: 'Delivery required by January 15.',
          reason: 'Explicit.',
          proofStatus: 'verified',
          evidenceStatus: 'verified',
        },
        {
          id: 'b1',
          description: 'Budget not stated.',
          category: 'budget',
          classification: 'missing',
          sourceQuote: null,
          reason: 'Absent.',
          proofStatus: 'not_applicable',
          evidenceStatus: 'missing_evidence',
        },
      ],
      originalRequest
    );

    const replyText = 'Our approved budget is $5,000 fixed. We will supply final copy and images.';
    const { replyRecord, proposedUpdates } = buildRuleBasedReplyFallback({
      replyText,
      replyId: 'reply-1',
      replyLabel: 'Client Reply #1',
      existingRequirements: brief.requirements,
      openQuestions: brief.clarificationQuestions,
    });

    expect(brief.originalRequest).toBe(originalRequest);
    expect(replyRecord.label).toBe('Client Reply #1');
    expect(proposedUpdates.some((u) => u.category === 'budget')).toBe(true);
    expect(proposedUpdates.some((u) => u.category === 'content')).toBe(true);
    expect(proposedUpdates.every((u) => u.sourceId === 'reply-1')).toBe(true);
    expect(proposedUpdates.every((u) => u.sourceType === 'client_reply')).toBe(true);
  });

  it('6. verifies reply quotations STRICTLY against the reply source (never original request)', () => {
    const replySource = {
      id: 'reply-1',
      label: 'Client Reply #1',
      text: 'Our budget is $4,000.',
    };

    const verified = verifyReplyUpdates(
      {
        updates: [
          {
            changeType: 'new',
            category: 'budget',
            newValue: 'Budget is $4,000.',
            proposedClassification: 'confirmed',
            sourceQuote: 'Our budget is $4,000.',
            whatChanged: 'Added budget.',
          },
          {
            changeType: 'new',
            category: 'pages_screens',
            newValue: 'Include 10 pages.',
            proposedClassification: 'confirmed',
            // Quote exists only in original request, NOT in reply!
            sourceQuote: 'Build a 3-page site.',
            whatChanged: 'Wrong source quote.',
          },
        ],
        answeredQuestionIds: [],
        unansweredQuestionIds: [],
        warnings: [],
      },
      replySource,
      'reply-1',
      'Client Reply #1',
      []
    );

    expect(verified[0].evidenceStatus).toBe('verified');
    expect(verified[1].evidenceStatus).toBe('invalid');
    expect(verified[1].proposedClassification).toBe('unclear');
    expect(verified[1].invalidReason).toMatch(/cannot be verified against the original request/i);
  });

  it('7 & 8. detects changed deadline contradiction without silently overwriting', () => {
    const originalRequest = 'Delivery required by January 15.';
    const replyText = 'Actually, we need delivery by January 25.';
    const brief = makeBrief(
      [
        {
          id: 't1',
          description: 'Delivery required by January 15.',
          category: 'timeline',
          classification: 'confirmed',
          sourceQuote: 'Delivery required by January 15.',
          reason: 'Original deadline.',
          proofStatus: 'verified',
          evidenceStatus: 'verified',
        },
      ],
      originalRequest
    );

    const updates = verifyReplyUpdates(
      {
        updates: [
          {
            changeType: 'updated',
            targetRequirementId: 't1',
            category: 'timeline',
            previousValue: 'Delivery required by January 15.',
            newValue: 'Delivery required by January 25.',
            proposedClassification: 'confirmed',
            sourceQuote: 'Actually, we need delivery by January 25.',
            whatChanged: 'Deadline moved 10 days later.',
          },
        ],
        answeredQuestionIds: [],
        unansweredQuestionIds: [],
        warnings: [],
      },
      { id: 'reply-1', label: 'Client Reply #1', text: replyText },
      'reply-1',
      'Client Reply #1',
      brief.requirements
    );

    expect(updates[0].changeType).toBe('contradiction');
    expect(updates[0].previousValue).toContain('January 15');
    expect(updates[0].newValue).toContain('January 25');
    expect(updates[0].sourceQuote).toBe('Actually, we need delivery by January 25.');
    expect(updates[0].evidenceStatus).toBe('needs_review');
    // Original requirement untouched before user decides!
    expect(brief.requirements[0].description).toBe('Delivery required by January 15.');
  });

  it('9, 10 & 11. accepts and rejects updates while preserving full update history', () => {
    const originalRequest = 'Delivery required by January 15.';
    const replyText = 'Actually, we need delivery by January 25. Budget is $6,000.';
    let brief = makeBrief(
      [
        {
          id: 't1',
          description: 'Delivery required by January 15.',
          category: 'timeline',
          classification: 'confirmed',
          sourceQuote: 'Delivery required by January 15.',
          reason: 'Original.',
          proofStatus: 'verified',
          evidenceStatus: 'verified',
        },
        {
          id: 'b1',
          description: 'Budget missing.',
          category: 'budget',
          classification: 'missing',
          sourceQuote: null,
          reason: 'Missing.',
          proofStatus: 'not_applicable',
          evidenceStatus: 'missing_evidence',
        },
      ],
      originalRequest
    );

    brief = {
      ...brief,
      clarificationQuestions: [
        {
          id: 'q-deadline-1',
          priority: 1,
          priorityLevel: 'critical',
          question: 'Can you confirm the final delivery date?',
          whyItMatters: 'Locks sprint schedule.',
          relatedCategory: 'timeline',
          status: 'open',
          selected: true,
        },
        ...brief.clarificationQuestions,
      ],
      clientReplies: [
        {
          id: 'reply-1',
          label: 'Client Reply #1',
          text: replyText,
          receivedAt: new Date().toISOString(),
          analysisSource: 'gemini',
          redactions: { emails: 0, phones: 0 },
          unansweredQuestionIds: [],
          warnings: [],
        },
      ],
      proposedUpdates: [
        {
          id: 'u-accept',
          replyId: 'reply-1',
          replyLabel: 'Client Reply #1',
          createdAt: new Date().toISOString(),
          status: 'pending',
          changeType: 'contradiction',
          targetRequirementId: 't1',
          category: 'timeline',
          previousValue: 'Delivery required by January 15.',
          newValue: 'Delivery required by January 25.',
          proposedClassification: 'confirmed',
          sourceId: 'reply-1',
          sourceLabel: 'Client Reply #1',
          sourceType: 'client_reply',
          sourceQuote: 'Actually, we need delivery by January 25.',
          evidenceStatus: 'needs_review',
          whatChanged: 'Deadline changed from Jan 15 to Jan 25.',
        },
        {
          id: 'u-reject',
          replyId: 'reply-1',
          replyLabel: 'Client Reply #1',
          createdAt: new Date().toISOString(),
          status: 'pending',
          changeType: 'new',
          targetRequirementId: 'b1',
          category: 'budget',
          previousValue: 'Budget missing.',
          newValue: 'Budget is $6,000.',
          proposedClassification: 'confirmed',
          sourceId: 'reply-1',
          sourceLabel: 'Client Reply #1',
          sourceType: 'client_reply',
          sourceQuote: 'Budget is $6,000.',
          evidenceStatus: 'verified',
          whatChanged: 'Added budget.',
        },
      ],
    };

    // Accept deadline update
    const afterAccept = acceptProposedUpdate(brief, 'u-accept');
    expect(afterAccept.requirements.find((r) => r.id === 't1')?.description).toBe(
      'Delivery required by January 25.'
    );
    expect(afterAccept.requirements.find((r) => r.id === 't1')?.sourceType).toBe('client_reply');
    expect(afterAccept.proposedUpdates?.find((u) => u.id === 'u-accept')?.status).toBe('accepted');
    expect(
      afterAccept.clarificationQuestions.some(
        (q) => q.relatedCategory === 'timeline' && q.status === 'answered'
      )
    ).toBe(true);

    // Reject budget update — preserves previous value!
    const afterReject = rejectProposedUpdate(afterAccept, 'u-reject');
    expect(afterReject.requirements.find((r) => r.id === 'b1')?.description).toBe('Budget missing.');
    expect(afterReject.proposedUpdates?.find((u) => u.id === 'u-reject')?.status).toBe('rejected');

    // Update history records both actions!
    expect(afterReject.updateHistory).toHaveLength(2);
    expect(afterReject.updateHistory?.[0].action).toBe('update_rejected');
    expect(afterReject.updateHistory?.[1].action).toBe('update_accepted');
    expect(afterReject.updateHistory?.[1].previousValue).toBe('Delivery required by January 15.');
    expect(afterReject.updateHistory?.[1].newValue).toBe('Delivery required by January 25.');
  });

  it('12. recalculates Start Readiness and never marks Ready while critical blockers remain', () => {
    const reqs: RequirementItem[] = [
      {
        id: 't1',
        description: 'Launch 30 March 2027.',
        category: 'timeline',
        classification: 'confirmed',
        sourceQuote: 'Launch 30 March 2027.',
        reason: 'Answered in reply.',
        proofStatus: 'verified',
        evidenceStatus: 'verified',
        sourceId: 'reply-1',
        sourceLabel: 'Client Reply #1',
      },
      {
        id: 'd1',
        description: 'Definition of done missing.',
        category: 'completion_criteria',
        classification: 'missing',
        sourceQuote: null,
        reason: 'Unanswered.',
        proofStatus: 'not_applicable',
        evidenceStatus: 'missing_evidence',
      },
    ];

    const state = recalculateReviewState(reqs, [
      { id: DEFAULT_SOURCE_ID, label: 'Original Client Request', text: 'Need a website.' },
      { id: 'reply-1', label: 'Client Reply #1', text: 'Launch 30 March 2027.' },
    ]);

    expect(state.gapCheck.items.find((i) => i.id === 'deadline')?.coverage).toBe('covered');
    expect(state.gapCheck.items.find((i) => i.id === 'definition_of_done')?.coverage).toBe('missing');
    expect(state.readiness.isReady).toBe(false);
    expect(state.readiness.blockers.some((b) => b.id === 'undefined_done')).toBe(true);
    expect(state.readiness.blockers.some((b) => b.id === 'missing_deadline')).toBe(false);
  });

  it('13. persists clarification questions, replies, updates, and history across refreshes', () => {
    let brief = makeBrief([], 'Initial request.');
    brief = {
      ...brief,
      clarificationQuestions: [
        {
          id: 'q-deadline-1',
          priority: 1,
          priorityLevel: 'critical',
          question: 'Can you confirm the final delivery date?',
          whyItMatters: 'Locks sprint schedule.',
          relatedCategory: 'timeline',
          status: 'open',
          selected: true,
        },
        ...brief.clarificationQuestions,
      ],
      clientReplies: [
        {
          id: 'reply-1',
          label: 'Client Reply #1',
          text: 'Deadline is May 1.',
          receivedAt: new Date().toISOString(),
          analysisSource: 'fallback',
          redactions: { emails: 0, phones: 0 },
          unansweredQuestionIds: [],
          warnings: [],
        },
      ],
      updateHistory: [
        {
          id: 'h1',
          timestamp: new Date().toISOString(),
          action: 'reply_analysed',
          replyLabel: 'Client Reply #1',
          summary: 'Analysed Client Reply #1.',
        },
      ],
    };

    upsertSavedBrief(brief);
    const reloaded = loadSavedBriefs();
    expect(reloaded).toHaveLength(1);
    expect(reloaded[0].clientReplies).toHaveLength(1);
    expect(reloaded[0].updateHistory).toHaveLength(1);
    expect(reloaded[0].clarificationQuestions.length).toBeGreaterThan(0);

    // Ensure multi-source builder includes saved replies
    const allSources = buildAllSources(reloaded[0]);
    expect(allSources).toHaveLength(2);
    expect(allSources[1].label).toBe('Client Reply #1');
  });

  it('14. handles Gemini API failure gracefully in /api/analyse-reply', async () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_MODEL;

    const noKey = createMockRes();
    await replyHandler(
      { method: 'POST', body: { replyText: 'Budget is $2,000.' } } as VercelRequest,
      noKey.res
    );
    expect(noKey.getStatus()).toBe(503);
    expect(noKey.getBody().code).toBe('MISSING_API_KEY');

    process.env.GEMINI_API_KEY = 'placeholder-key';
    const noModel = createMockRes();
    await replyHandler(
      { method: 'POST', body: { replyText: 'Budget is $2,000.' } } as VercelRequest,
      noModel.res
    );
    expect(noModel.getStatus()).toBe(503);
    expect(noModel.getBody().code).toBe('MISSING_MODEL');

    const empty = createMockRes();
    await replyHandler(
      { method: 'POST', body: { replyText: '   ' } } as VercelRequest,
      empty.res
    );
    expect(empty.getStatus()).toBe(400);
    expect(empty.getBody().code).toBe('EMPTY_INPUT');

    const wrongMethod = createMockRes();
    await replyHandler({ method: 'GET' } as VercelRequest, wrongMethod.res);
    expect(wrongMethod.getStatus()).toBe(405);
    expect(wrongMethod.getHeaders().Allow).toBe('POST');
  });
});
