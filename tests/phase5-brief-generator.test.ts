import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  formatCompleteBrief,
  formatCompletionSection,
  formatConfirmedScopeSection,
  formatConstraintsSection,
  formatDeliverablesSection,
  formatOverviewSection,
  formatUnresolvedSection,
} from '../src/lib/brief-generator/formatBrief';
import {
  applyRequirementUpdate,
  checkBriefConsistency,
  generateProjectBrief,
} from '../src/lib/brief-generator/generateBrief';
import { DEFAULT_SOURCE_ID } from '../src/lib/proof-check/proofCheck';
import {
  BRIEFS_STORAGE_KEY,
  deleteSavedBrief,
  loadSavedBriefs,
  upsertSavedBrief,
} from '../src/lib/storage/briefStorage';
import type { BriefRecord, RequirementItem, SourceDocument } from '../src/types/brief';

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

describe('Phase 5: Editable Requirements, Brief Generator & Persistence', () => {
  const sourceText =
    'Build a 3-page marketing site (Home, About, Contact) for dental patients. Launch date is 12 July 2027. Client supplies all copy.';
  const sources: SourceDocument[] = [
    { id: DEFAULT_SOURCE_ID, label: 'Original Client Request', text: sourceText },
  ];

  const baseReq: RequirementItem = {
    id: 'req-1',
    description: 'Marketing site pages.',
    category: 'pages_screens',
    classification: 'unclear',
    sourceQuote: 'Build a 3-page marketing site (Home, About, Contact)',
    reason: 'Extracted from request.',
    proofStatus: 'verified',
    evidenceStatus: 'verified',
    origin: 'ai',
  };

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

  it('1. edits an existing requirement description, category, and reviewer note', () => {
    const outcome = applyRequirementUpdate(
      baseReq,
      {
        description: 'Deliver Home, About, and Contact pages.',
        category: 'deliverable',
        classification: 'unclear',
        sourceQuote: baseReq.sourceQuote,
        userNote: 'Confirm whether Privacy Policy page is needed.',
      },
      sources
    );

    expect(outcome.blockedConfirmation).toBe(false);
    expect(outcome.item.description).toBe('Deliver Home, About, and Contact pages.');
    expect(outcome.item.category).toBe('deliverable');
    expect(outcome.item.userNote).toBe('Confirm whether Privacy Policy page is needed.');
    expect(outcome.item.origin).toBe('ai');
  });

  it('2. changes classification to Confirmed when backed by verified verbatim evidence', () => {
    const outcome = applyRequirementUpdate(
      baseReq,
      {
        description: 'Build Home, About, and Contact pages.',
        category: 'pages_screens',
        classification: 'confirmed',
        sourceQuote: 'Build a 3-page marketing site (Home, About, Contact)',
      },
      sources
    );

    expect(outcome.blockedConfirmation).toBe(false);
    expect(outcome.item.classification).toBe('confirmed');
    expect(outcome.item.evidenceStatus).toBe('verified');
  });

  it('3. blocks attempting to confirm an unsupported requirement', () => {
    const outcome = applyRequirementUpdate(
      baseReq,
      {
        description: 'Add AI chatbot integration.',
        category: 'feature',
        classification: 'confirmed',
        sourceQuote: 'Please add a 24/7 AI chatbot.',
      },
      sources
    );

    expect(outcome.blockedConfirmation).toBe(true);
    expect(outcome.item.classification).toBe('unclear');
    expect(outcome.item.evidenceStatus).toBe('invalid');
    expect(outcome.feedback).toBeTruthy();
  });

  it('4. adds a manual requirement and prevents automatic confirmation', () => {
    const outcome = applyRequirementUpdate(
      null,
      {
        description: 'Include GDPR cookie consent banner.',
        category: 'other',
        classification: 'confirmed',
        sourceQuote: 'Build a 3-page marketing site',
        userNote: 'Mentioned verbally on intro call.',
      },
      sources,
      { isManualCreate: true }
    );

    expect(outcome.blockedConfirmation).toBe(true);
    expect(outcome.item.origin).toBe('manual');
    expect(outcome.item.classification).toBe('unclear');
    expect(outcome.item.id).toMatch(/^manual-/);
  });

  it('5. removes an incorrect requirement cleanly from requirement list', () => {
    const list: RequirementItem[] = [
      baseReq,
      {
        ...baseReq,
        id: 'req-wrong',
        description: 'Hallucinated mobile app.',
      },
    ];
    const filtered = list.filter((r) => r.id !== 'req-wrong');
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe('req-1');
  });

  it('6. generates a structured project brief containing verified Confirmed requirements', () => {
    const reqs: RequirementItem[] = [
      {
        id: 'r-obj',
        description: 'Build a 3-page marketing site for dental patients.',
        category: 'objective',
        classification: 'confirmed',
        sourceQuote: 'Build a 3-page marketing site (Home, About, Contact) for dental patients.',
        reason: 'Explicit.',
        proofStatus: 'verified',
        evidenceStatus: 'verified',
      },
      {
        id: 'r-users',
        description: 'Prospective dental patients.',
        category: 'target_users',
        classification: 'confirmed',
        sourceQuote: 'for dental patients.',
        reason: 'Explicit.',
        proofStatus: 'verified',
        evidenceStatus: 'verified',
      },
      {
        id: 'r-pages',
        description: 'Home, About, and Contact pages.',
        category: 'pages_screens',
        classification: 'confirmed',
        sourceQuote: 'Build a 3-page marketing site (Home, About, Contact)',
        reason: 'Explicit.',
        proofStatus: 'verified',
        evidenceStatus: 'verified',
      },
      {
        id: 'r-time',
        description: 'Launch on 12 July 2027.',
        category: 'timeline',
        classification: 'confirmed',
        sourceQuote: 'Launch date is 12 July 2027.',
        reason: 'Explicit.',
        proofStatus: 'verified',
        evidenceStatus: 'verified',
      },
    ];

    const doc = generateProjectBrief('Smile Dental Website', reqs);
    expect(doc.title).toBe('Smile Dental Website');
    expect(doc.objective).toContain('Build a 3-page marketing site');
    expect(doc.targetUsers).toContain('dental patients');
    expect(doc.confirmedScope).toContain('Home, About, and Contact pages.');
    expect(doc.deliverables).toContain('Home, About, and Contact pages.');
    expect(doc.timeline).toBe('Launch on 12 July 2027.');
  });

  it('7. keeps unclear requirements outside Confirmed Scope and under Unresolved Decisions', () => {
    const reqs: RequirementItem[] = [
      {
        id: 'u1',
        description: 'Booking calendar integration unclear.',
        category: 'feature',
        classification: 'unclear',
        sourceQuote: null,
        reason: 'No tool specified.',
        proofStatus: 'not_applicable',
        evidenceStatus: 'missing_evidence',
      },
    ];

    const doc = generateProjectBrief('Test Project', reqs);
    expect(doc.confirmedScope.join(' ')).not.toContain('Booking calendar integration unclear.');
    expect(doc.unresolvedDecisions.some((d) => d.includes('Booking calendar integration unclear.'))).toBe(true);

    // Consistency check detects if someone manually leaks an unclear item into Confirmed Scope
    const badDoc = {
      ...doc,
      confirmedScope: ['Booking calendar integration unclear.'],
    };
    const report = checkBriefConsistency(badDoc, reqs);
    expect(report.isConsistent).toBe(false);
    expect(report.issues.some((i) => /unclear/i.test(i))).toBe(true);
  });

  it('8. displays "To be confirmed" for missing fields', () => {
    const reqs: RequirementItem[] = [
      {
        id: 'm1',
        description: 'Budget not stated.',
        category: 'budget',
        classification: 'missing',
        sourceQuote: null,
        reason: 'Absent.',
        proofStatus: 'not_applicable',
        evidenceStatus: 'missing_evidence',
      },
      {
        id: 'm2',
        description: 'Definition of done missing.',
        category: 'completion_criteria',
        classification: 'missing',
        sourceQuote: null,
        reason: 'Absent.',
        proofStatus: 'not_applicable',
        evidenceStatus: 'missing_evidence',
      },
    ];

    const doc = generateProjectBrief('Sparse Brief', reqs);
    expect(doc.objective).toContain('To be confirmed');
    expect(doc.targetUsers).toContain('To be confirmed');
    expect(doc.budget).toContain('To be confirmed');
    expect(doc.timeline).toContain('To be confirmed');
    expect(doc.definitionOfDone).toContain('To be confirmed');
    expect(doc.responsibilities[0]).toContain('To be confirmed');
    expect(doc.unresolvedDecisions.some((d) => d.includes('Budget not stated.'))).toBe(true);
  });

  it('9. preserves manual edits to brief document when saved', () => {
    const doc = generateProjectBrief('Original Title', [baseReq]);
    const editedDoc = {
      ...doc,
      title: 'Edited Client Specification',
      objective: 'Manually clarified objective.',
      confirmedScope: ['Confirmed custom scope bullet'],
    };

    const record: BriefRecord = {
      id: 'brief-edit-test',
      title: editedDoc.title,
      clientLabel: 'Live AI analysis',
      updatedAt: 'Just now',
      readinessStatus: 'needs_clarification',
      confirmedCount: 0,
      unclearCount: 1,
      missingCount: 0,
      isSampleData: false,
      hasManualEdits: true,
      originalRequest: sourceText,
      vagueTerms: [],
      requirements: [baseReq],
      checklist: [],
      clarificationQuestions: [],
      document: editedDoc,
    };

    const saved = upsertSavedBrief(record);
    expect(saved[0].hasManualEdits).toBe(true);
    expect(saved[0].document.title).toBe('Edited Client Specification');
    expect(saved[0].document.objective).toBe('Manually clarified objective.');
    expect(saved[0].document.confirmedScope).toEqual(['Confirmed custom scope bullet']);
  });

  it('10. persists briefs across reloads via localStorage and supports delete', () => {
    const doc = generateProjectBrief('Persisted Brief', [baseReq]);
    const record: BriefRecord = {
      id: 'brief-persist-1',
      title: doc.title,
      clientLabel: 'Live AI analysis',
      updatedAt: 'Just now',
      readinessStatus: 'needs_clarification',
      confirmedCount: 0,
      unclearCount: 1,
      missingCount: 0,
      isSampleData: false,
      originalRequest: sourceText,
      vagueTerms: [],
      requirements: [baseReq],
      checklist: [],
      clarificationQuestions: [],
      document: doc,
    };

    upsertSavedBrief(record);
    expect(globalThis.localStorage.getItem(BRIEFS_STORAGE_KEY)).toBeTruthy();

    // Simulate page refresh by reading fresh from localStorage
    const reloaded = loadSavedBriefs();
    expect(reloaded).toHaveLength(1);
    expect(reloaded[0].id).toBe('brief-persist-1');
    expect(reloaded[0].originalRequest).toBe(sourceText);

    // Delete removes cleanly
    const afterDelete = deleteSavedBrief('brief-persist-1');
    expect(afterDelete).toHaveLength(0);
    expect(loadSavedBriefs()).toHaveLength(0);

    // Corrupted JSON degrades gracefully without crashing
    globalThis.localStorage.setItem(BRIEFS_STORAGE_KEY, '{not-valid-json');
    expect(loadSavedBriefs()).toEqual([]);
  });

  it('11. formats complete brief and individual sections cleanly for copying', () => {
    const doc = generateProjectBrief('Formatter Test Project', [
      {
        id: 'c1',
        description: 'Deliver responsive website.',
        category: 'deliverable',
        classification: 'confirmed',
        sourceQuote: sourceText,
        reason: 'Explicit.',
        proofStatus: 'verified',
        evidenceStatus: 'verified',
      },
      {
        id: 'u1',
        description: 'Confirm hosting owner.',
        category: 'responsibility',
        classification: 'unclear',
        sourceQuote: null,
        reason: 'Missing owner.',
        proofStatus: 'not_applicable',
        evidenceStatus: 'missing_evidence',
      },
    ]);

    const complete = formatCompleteBrief(doc, false);
    expect(complete).toContain('# Formatter Test Project');
    expect(complete).toContain('## Project Overview');
    expect(complete).toContain('## Confirmed Scope');
    expect(complete).toContain('## Deliverables');
    expect(complete).toContain('## Project Constraints');
    expect(complete).toContain('## Completion Criteria');
    expect(complete).toContain('## Unresolved Decisions');
    expect(complete).not.toContain('SAMPLE PREVIEW');

    expect(formatOverviewSection(doc)).toContain('Target Users:');
    expect(formatConfirmedScopeSection(doc)).toContain('## Confirmed Scope');
    expect(formatDeliverablesSection(doc)).toContain('Deliver responsive website.');
    expect(formatConstraintsSection(doc)).toContain('Budget:');
    expect(formatCompletionSection(doc)).toContain('Acceptance Conditions:');
    expect(formatUnresolvedSection(doc)).toContain('[ ] [Unclear] Confirm hosting owner.');
  });

  it('12. keeps contradictory requirements visible in consistency check and unresolved decisions', () => {
    const contradictoryReqs: RequirementItem[] = [
      {
        id: 'ct1',
        description: 'Static website with no backend.',
        category: 'constraint',
        classification: 'unclear',
        sourceQuote: 'Static only.',
        reason: 'Conflicts with login.',
        proofStatus: 'needs_review',
        evidenceStatus: 'needs_review',
        isContradictory: true,
      },
      {
        id: 'ct2',
        description: 'Customer login portal required.',
        category: 'feature',
        classification: 'unclear',
        sourceQuote: 'Need login.',
        reason: 'Conflicts with static only.',
        proofStatus: 'needs_review',
        evidenceStatus: 'needs_review',
        isContradictory: true,
      },
    ];

    const doc = generateProjectBrief('Contradictory Project', contradictoryReqs);
    expect(doc.unresolvedDecisions.some((d) => d.includes('[Contradiction]'))).toBe(true);

    const report = checkBriefConsistency(doc, contradictoryReqs);
    expect(report.isConsistent).toBe(false);
    expect(report.contradictionItems).toHaveLength(2);
    expect(report.issues.some((i) => /contradictory/i.test(i))).toBe(true);
  });
});
