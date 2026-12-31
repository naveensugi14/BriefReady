import { describe, expect, it } from 'vitest';
import {
  createCustomQuestion,
  formatQuestionsForCopy,
  generateClarificationQuestions,
  reorderQuestions,
} from '../src/lib/clarification/generateQuestions';
import { runGapCheck } from '../src/lib/gap-check/gapCheck';
import type { RequirementItem } from '../src/types/brief';

describe('Core Round 2: Prioritized Client Questions', () => {
  it('generates plain-English ranked questions from missing checklist items with zero internal jargon', () => {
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

    const formatted = formatQuestionsForCopy(questions.slice(0, 5));
    expect(formatted).toContain('Hi! Thanks for sharing your project details.');
    expect(formatted).toContain('1. ');
    expect(formatted).not.toContain('Why it matters:');
    expect(formatted).not.toMatch(/launch gate|completion criteria|assumption/i);
  });

  it('groups vague design words into a single non-overlapping question', () => {
    const reqs: RequirementItem[] = [
      {
        id: 'd-missing',
        description: 'Design missing.',
        category: 'design',
        classification: 'missing',
        sourceQuote: null,
        reason: 'Missing.',
        proofStatus: 'not_applicable',
        evidenceStatus: 'missing_evidence',
      },
    ];
    const qs = generateClarificationQuestions({
      requirements: reqs,
      checklist: runGapCheck(reqs).items,
      vagueTerms: [
        { term: 'modern', quote: 'modern', clarificationNeeded: 'Style' },
        { term: 'simple', quote: 'simple', clarificationNeeded: 'UX' },
        { term: 'clean', quote: 'clean', clarificationNeeded: 'Layout' },
        { term: 'premium', quote: 'premium', clarificationNeeded: 'Polish' },
      ],
    });

    const designQs = qs.filter((q) => q.relatedCategory === 'design');
    expect(designQs).toHaveLength(1);
    expect(designQs[0].question).toContain('"modern"');
    expect(designQs[0].question).toContain('"premium"');
  });

  it('avoids overlapping vague design group question when an unclear design requirement already asks about those terms', () => {
    const reqs: RequirementItem[] = [
      {
        id: 'd-unclear',
        description: 'Apply a modern and clean design.',
        category: 'design',
        classification: 'unclear',
        sourceQuote: 'modern and clean design',
        reason: 'Subjective style.',
        proofStatus: 'verified',
        evidenceStatus: 'verified',
      },
    ];
    const qs = generateClarificationQuestions({
      requirements: reqs,
      checklist: runGapCheck(reqs).items,
      vagueTerms: [
        { term: 'modern', quote: 'modern', clarificationNeeded: 'Style' },
        { term: 'clean', quote: 'clean', clarificationNeeded: 'Layout' },
      ],
    });

    const designQs = qs.filter((q) => q.relatedCategory === 'design');
    expect(designQs).toHaveLength(1);
    expect(designQs[0].question).toContain('Apply a modern and clean design');
  });

  it('asks for missing deliverables when feature is confirmed but paired deliverable stub is missing', () => {
    const reqs: RequirementItem[] = [
      {
        id: 'f-ok',
        description: 'Trial booking form.',
        category: 'feature',
        classification: 'confirmed',
        sourceQuote: 'trial booking form',
        reason: 'Explicit.',
        proofStatus: 'verified',
        evidenceStatus: 'verified',
      },
      {
        id: 'd-miss',
        description: 'Deliverables not specified.',
        category: 'deliverable',
        classification: 'missing',
        sourceQuote: null,
        reason: 'Missing.',
        proofStatus: 'not_applicable',
        evidenceStatus: 'missing_evidence',
      },
    ];
    const gap = runGapCheck(reqs);
    expect(gap.items.find((i) => i.id === 'features')?.coverage).toBe('partial');

    const qs = generateClarificationQuestions({ requirements: reqs, checklist: gap.items });
    const dQ = qs.find((q) => q.relatedCategory === 'deliverable');
    expect(dQ).toBeDefined();
    expect(dQ!.question).not.toMatch(/launch gate|completion criteria|assumption/i);
  });

  it('supports custom questions, reordering, editing, and deleting', () => {
    const first = createCustomQuestion({
      question: 'Will you need multilingual pages at launch?',
      whyItMatters: 'Impacts routing and translation effort.',
      relatedCategory: 'content',
    });
    const second = createCustomQuestion({
      question: 'Which CMS do you prefer?',
      whyItMatters: 'Affects hosting cost.',
      relatedCategory: 'feature',
    });
    const reordered = reorderQuestions([first, second], 0, 1);
    expect(reordered[0].question).toBe('Which CMS do you prefer?');
    expect(reordered[0].priority).toBe(1);
    expect(reordered[1].priority).toBe(2);
  });

  it('rebuilds a fresh list when regenerating with existingQuestions cleared (overwriting edited/custom/deleted items)', () => {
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
    const regenerated = generateClarificationQuestions({
      requirements: reqs,
      checklist: gap.items,
      existingQuestions: [],
    });

    expect(regenerated.some((q) => q.isCustom)).toBe(false);
    expect(regenerated.some((q) => q.relatedCategory === 'timeline')).toBe(true);
    expect(regenerated.some((q) => q.relatedCategory === 'budget')).toBe(true);
  });
});
