import { describe, expect, it } from 'vitest';
import { runGapCheck } from '../src/lib/gap-check/gapCheck';
import { calculateStartReadiness, recalculateReviewState } from '../src/lib/gap-check/readiness';
import {
  DEFAULT_SOURCE_ID,
  locateQuoteOccurrences,
  runProofCheck,
  verifyRequirementEvidence,
} from '../src/lib/proof-check/proofCheck';
import type { RequirementItem, SourceDocument } from '../src/types/brief';

function makeReq(overrides: Partial<RequirementItem> & Pick<RequirementItem, 'id' | 'description' | 'category'>): RequirementItem {
  return {
    classification: 'confirmed',
    sourceQuote: null,
    reason: 'Test requirement',
    proofStatus: 'verified',
    ...overrides,
  };
}

describe('Phase 4: Proof Check, Gap Check & Start Readiness', () => {
  it('1. verifies exact quotation exists in original request and records offsets', () => {
    const sourceText = 'Build a 3-page website for Acme Dental. Launch by 10 June 2027.';
    const sources: SourceDocument[] = [
      { id: DEFAULT_SOURCE_ID, label: 'Original Client Request', text: sourceText },
    ];

    const { item, downgraded } = verifyRequirementEvidence(
      makeReq({
        id: 'r1',
        description: 'Deliver a 3-page website for Acme Dental.',
        category: 'pages_screens',
        sourceQuote: 'Build a 3-page website for Acme Dental.',
      }),
      sources
    );

    expect(downgraded).toBe(false);
    expect(item.evidenceStatus).toBe('verified');
    expect(item.classification).toBe('confirmed');
    expect(item.sourceLabel).toBe('Original Client Request');
    expect(item.occurrences).toHaveLength(1);
    expect(item.occurrences?.[0].startOffset).toBe(0);
    // Original source remains completely untouched
    expect(sources[0].text).toBe(sourceText);
  });

  it('2. rejects invented quotation and downgrades Confirmed to Unclear', () => {
    const sources: SourceDocument[] = [
      {
        id: DEFAULT_SOURCE_ID,
        label: 'Original Client Request',
        text: 'We need a simple brochure website for our law firm.',
      },
    ];

    const { item, downgraded } = verifyRequirementEvidence(
      makeReq({
        id: 'r2',
        description: 'Add Stripe subscription checkout.',
        category: 'feature',
        sourceQuote: 'Include Stripe recurring billing on launch day.',
      }),
      sources
    );

    expect(downgraded).toBe(true);
    expect(item.evidenceStatus).toBe('invalid');
    expect(item.classification).toBe('unclear');
    expect(item.proofStatus).toBe('unverified');
    expect(item.invalidReason).toMatch(/not found/i);
  });

  it('3. rejects partial mid-word or altered-case quotation when exact evidence is required', () => {
    const sources: SourceDocument[] = [
      {
        id: DEFAULT_SOURCE_ID,
        label: 'Original Client Request',
        text: 'We need a Booking Calendar inside the portal.',
      },
    ];

    const midWord = verifyRequirementEvidence(
      makeReq({
        id: 'r3a',
        description: 'Booking calendar feature.',
        category: 'feature',
        sourceQuote: 'ooking Calend',
      }),
      sources
    );
    expect(midWord.item.evidenceStatus).toBe('invalid');
    expect(midWord.item.classification).toBe('unclear');
    expect(midWord.item.invalidReason).toMatch(/partial|mid-word|verbatim/i);

    const alteredCase = verifyRequirementEvidence(
      makeReq({
        id: 'r3b',
        description: 'Booking calendar feature.',
        category: 'feature',
        sourceQuote: 'booking calendar',
      }),
      sources
    );
    expect(alteredCase.item.evidenceStatus).toBe('invalid');
    expect(alteredCase.item.classification).toBe('unclear');
  });

  it('4. rejects quotation attributed to the wrong source', () => {
    const sources: SourceDocument[] = [
      { id: 'original-request', label: 'Original Client Request', text: 'Build a landing page.' },
      { id: 'client-reply-1', label: 'Client Reply #1', text: 'Include multilingual support for French.' },
    ];

    const { item, downgraded } = verifyRequirementEvidence(
      makeReq({
        id: 'r4',
        description: 'Support French language.',
        category: 'feature',
        sourceId: 'original-request',
        sourceQuote: 'Include multilingual support for French.',
      }),
      sources
    );

    expect(downgraded).toBe(true);
    expect(item.evidenceStatus).toBe('invalid');
    expect(item.classification).toBe('unclear');
    expect(item.invalidReason).toContain('Client Reply #1');
  });

  it('5. handles repeated quotations cleanly with distinct offsets and sentences', () => {
    const text =
      'Phase one requires mobile support. Keep the layout simple. Phase two requires mobile support for tablets.';
    const occurrences = locateQuoteOccurrences('requires mobile support', text);

    expect(occurrences).toHaveLength(2);
    expect(occurrences[0].occurrenceIndex).toBe(0);
    expect(occurrences[1].occurrenceIndex).toBe(1);
    expect(occurrences[0].startOffset).toBeLessThan(occurrences[1].startOffset);
    expect(occurrences[0].sentence).toBe('Phase one requires mobile support.');
    expect(occurrences[1].sentence).toBe('Phase two requires mobile support for tablets.');

    const proof = runProofCheck(
      [
        makeReq({
          id: 'r5',
          description: 'Mobile support is required.',
          category: 'design',
          sourceQuote: 'requires mobile support',
        }),
      ],
      [{ id: DEFAULT_SOURCE_ID, label: 'Original Client Request', text }]
    );

    expect(proof.summary.repeatedMatchesCount).toBe(1);
    expect(proof.requirements[0].occurrences).toHaveLength(2);
  });

  it('6. flags negated statements and preserves the full enclosing sentence', () => {
    const text =
      'We need a website, but we do not need a blog. Online payments are not required. Please exclude user accounts and work without a CMS. There is no need for live chat, and the app must not store card details.';
    const sources: SourceDocument[] = [
      { id: DEFAULT_SOURCE_ID, label: 'Original Client Request', text },
    ];

    const checks = [
      'We need a website', // Partial quote inside negated sentence!
      'Online payments are not required.',
      'exclude user accounts',
      'without a CMS',
      'no need for live chat',
      'must not store card details',
    ];

    checks.forEach((quote, idx) => {
      const { item } = verifyRequirementEvidence(
        makeReq({
          id: `neg-${idx}`,
          description: `Check statement ${idx + 1}`,
          category: 'constraint',
          sourceQuote: quote,
        }),
        sources
      );
      expect(item.containsNegation).toBe(true);
      expect(item.evidenceStatus).toBe('needs_review');
      expect(item.negationWarning).toBeTruthy();
      expect(item.enclosingSentence).toBeTruthy();
    });

    // Specifically confirm the classic blog example preserves the full negated sentence
    const blogCheck = verifyRequirementEvidence(
      makeReq({
        id: 'blog-example',
        description: 'Client requests a website without a blog.',
        category: 'pages_screens',
        sourceQuote: 'We need a website',
      }),
      sources
    );
    expect(blogCheck.item.enclosingSentence).toBe('We need a website, but we do not need a blog.');
  });

  it('7. detects missing deadline in Gap Check and flags it as a critical blocker', () => {
    const gap = runGapCheck([
      makeReq({ id: 'o1', description: 'Build website.', category: 'objective', evidenceStatus: 'verified' }),
      makeReq({ id: 'p1', description: 'Home page.', category: 'pages_screens', evidenceStatus: 'verified' }),
      makeReq({ id: 'f1', description: 'Contact form.', category: 'feature', evidenceStatus: 'verified' }),
      makeReq({ id: 'c1', description: 'Client provides copy.', category: 'content', evidenceStatus: 'verified' }),
      makeReq({ id: 'd1', description: 'QA sign-off pass.', category: 'completion_criteria', evidenceStatus: 'verified' }),
    ]);

    expect(gap.totalItems).toBe(10);
    expect(gap.items.find((i) => i.id === 'deadline')?.coverage).toBe('missing');

    const readiness = calculateStartReadiness(gap, []);
    expect(readiness.isReady).toBe(false);
    expect(readiness.blockers.some((b) => b.id === 'missing_deadline')).toBe(true);
  });

  it('8. detects missing definition of done in Gap Check and flags it as a critical blocker', () => {
    const gap = runGapCheck([
      makeReq({ id: 'o1', description: 'Build website.', category: 'objective', evidenceStatus: 'verified' }),
      makeReq({ id: 'p1', description: 'Home page.', category: 'pages_screens', evidenceStatus: 'verified' }),
      makeReq({ id: 'f1', description: 'Contact form.', category: 'feature', evidenceStatus: 'verified' }),
      makeReq({ id: 'c1', description: 'Client provides copy.', category: 'content', evidenceStatus: 'verified' }),
      makeReq({ id: 't1', description: 'Launch 10 May 2027.', category: 'timeline', evidenceStatus: 'verified' }),
    ]);

    expect(gap.items.find((i) => i.id === 'definition_of_done')?.coverage).toBe('missing');

    const readiness = calculateStartReadiness(gap, []);
    expect(readiness.isReady).toBe(false);
    expect(readiness.blockers.some((b) => b.id === 'undefined_done')).toBe(true);
  });

  it('9. identifies partially covered checklist categories accurately', () => {
    const gap = runGapCheck([
      makeReq({
        id: 'f1',
        description: 'Contact form confirmed.',
        category: 'feature',
        classification: 'confirmed',
        evidenceStatus: 'verified',
      }),
      makeReq({
        id: 'f2',
        description: 'Booking integration unclear.',
        category: 'feature',
        classification: 'unclear',
        evidenceStatus: 'verified',
      }),
      makeReq({
        id: 't1',
        description: 'Launch ASAP.',
        category: 'timeline',
        classification: 'confirmed',
        evidenceStatus: 'invalid',
        proofStatus: 'unverified',
      }),
      makeReq({
        id: 'd1',
        description: 'Do not use dark mode.',
        category: 'design',
        classification: 'confirmed',
        evidenceStatus: 'needs_review',
        proofStatus: 'needs_review',
      }),
    ]);

    expect(gap.items.find((i) => i.id === 'features')?.coverage).toBe('partial');
    expect(gap.items.find((i) => i.id === 'deadline')?.coverage).toBe('partial');
    expect(gap.items.find((i) => i.id === 'design_expectations')?.coverage).toBe('partial');
    expect(gap.partialCount).toBe(3);
  });

  it('10. recalculates Start Readiness when blockers are resolved', () => {
    const sourceText = [
      'Build a clinic site for patients.',
      'Pages: Home, Contact.',
      'Feature: enquiry form.',
      'Client provides all copy and images.',
      'Design uses existing brand palette.',
      'Budget is $3,000.',
      'Client owns hosting and domain.',
      'Launch date is 20 April 2027.',
      'Done when enquiry form emails arrive and QA passes.',
    ].join(' ');
    const sources: SourceDocument[] = [
      { id: DEFAULT_SOURCE_ID, label: 'Original Client Request', text: sourceText },
    ];

    const unresolvedReqs: RequirementItem[] = [
      makeReq({ id: '1', description: 'Build clinic site.', category: 'objective', sourceQuote: 'Build a clinic site for patients.' }),
      makeReq({ id: '2', description: 'Target patients.', category: 'target_users', sourceQuote: 'for patients.' }),
      makeReq({ id: '3', description: 'Home and Contact pages.', category: 'pages_screens', sourceQuote: 'Pages: Home, Contact.' }),
      makeReq({ id: '4', description: 'Enquiry form.', category: 'feature', sourceQuote: 'Feature: enquiry form.' }),
      makeReq({ id: '5', description: 'Design palette.', category: 'design', sourceQuote: 'Design uses existing brand palette.' }),
      makeReq({ id: '6', description: 'Budget $3,000.', category: 'budget', sourceQuote: 'Budget is $3,000.' }),
      makeReq({ id: '7', description: 'Client owns hosting.', category: 'responsibility', sourceQuote: 'Client owns hosting and domain.' }),
      // Blockers still missing:
      makeReq({ id: '8', description: 'Content requirements missing.', category: 'content', classification: 'missing', proofStatus: 'not_applicable' }),
      makeReq({ id: '9', description: 'Deadline missing.', category: 'timeline', classification: 'missing', proofStatus: 'not_applicable' }),
      makeReq({ id: '10', description: 'Definition of done missing.', category: 'completion_criteria', classification: 'missing', proofStatus: 'not_applicable' }),
    ];

    const before = recalculateReviewState(unresolvedReqs, sources);
    expect(before.readiness.isReady).toBe(false);
    expect(before.readiness.status).toBe('needs_clarification');
    expect(before.readiness.criticalBlockersCount).toBe(3);

    const resolvedReqs: RequirementItem[] = [
      ...unresolvedReqs.slice(0, 7),
      makeReq({ id: '8', description: 'Client provides copy and images.', category: 'content', sourceQuote: 'Client provides all copy and images.' }),
      makeReq({ id: '9', description: 'Launch 20 April 2027.', category: 'timeline', sourceQuote: 'Launch date is 20 April 2027.' }),
      makeReq({ id: '10', description: 'Enquiry form emails arrive and QA passes.', category: 'completion_criteria', sourceQuote: 'Done when enquiry form emails arrive and QA passes.' }),
    ];

    const after = recalculateReviewState(resolvedReqs, sources);
    expect(after.readiness.isReady).toBe(true);
    expect(after.readiness.status).toBe('ready');
    expect(after.readiness.criticalBlockersCount).toBe(0);
    expect(after.gapCheck.coveredCount).toBe(10);
    expect(after.gapCheck.missingCount).toBe(0);
    expect(after.gapCheck.partialCount).toBe(0);
  });

  it('11. does not falsely flag negation when only the AI summary says "no" or "not"', () => {
    const sourceText = 'We need this launched ASAP.';
    const { item } = verifyRequirementEvidence(
      makeReq({
        id: 'neg-fp',
        description: 'No specific deadline provided; client asked to launch ASAP.',
        category: 'timeline',
        classification: 'unclear',
        sourceQuote: 'We need this launched ASAP.',
        containsNegation: true,
      }),
      [{ id: DEFAULT_SOURCE_ID, label: 'Original Client Request', text: sourceText }]
    );

    expect(item.containsNegation).toBeUndefined();
    expect(item.negationWarning).toBeUndefined();
    expect(item.evidenceStatus).toBe('verified');
  });

  it('12. verifies quotes containing [EMAIL_REDACTED] and [PHONE_REDACTED] against masked source while rejecting invented quotes', () => {
    const originalText =
      'Please build a bakery site. You can reach me at owner@sweetcrumb-test.com or +91 98765 43210 if you need anything.';
    const sources: SourceDocument[] = [
      { id: DEFAULT_SOURCE_ID, label: 'Original Client Request', text: originalText },
    ];

    const valid = verifyRequirementEvidence(
      makeReq({
        id: 'pii-valid',
        description: 'Client contact details provided.',
        category: 'other',
        classification: 'confirmed',
        sourceQuote: 'You can reach me at [EMAIL_REDACTED] or [PHONE_REDACTED] if you need anything.',
        validationNote: 'Stale error note that must be cleared on verification.',
      }),
      sources
    );
    expect(valid.downgraded).toBe(false);
    expect(valid.item.evidenceStatus).toBe('verified');
    expect(valid.item.classification).toBe('confirmed');
    expect(valid.item.validationNote).toBeUndefined();
    expect(valid.item.occurrences).toHaveLength(1);
    const slice = originalText.slice(
      valid.item.occurrences![0].startOffset,
      valid.item.occurrences![0].endOffset
    );
    expect(slice).toBe('You can reach me at owner@sweetcrumb-test.com or +91 98765 43210 if you need anything.');

    const invented = verifyRequirementEvidence(
      makeReq({
        id: 'pii-invented',
        description: 'Call me anytime.',
        category: 'other',
        classification: 'confirmed',
        sourceQuote: 'Call me urgently at [PHONE_REDACTED] tomorrow.',
      }),
      sources
    );
    expect(invented.downgraded).toBe(true);
    expect(invented.item.evidenceStatus).toBe('invalid');
    expect(invented.item.classification).toBe('unclear');
  });
});
