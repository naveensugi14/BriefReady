import type { VercelRequest, VercelResponse } from '@vercel/node';
import { afterEach, describe, expect, it } from 'vitest';
import analyseHandler from '../api/analyse';
import { buildBriefRecordFromAnalysis, deriveChecklistFromRequirements } from '../src/lib/analysis/buildAnalysisArtifacts';
import { buildRuleBasedFallbackAnalysis, detectVagueTermsRuleBased } from '../src/lib/analysis/fallbackAnalysis';
import { maskPii } from '../src/lib/privacy/maskPii';
import { AnalyseRequestBodySchema, MAX_REQUEST_LENGTH } from '../src/schemas/analysis';
import { validateAiAnalysis } from '../src/lib/validation/validateAnalysis';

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

describe('Phase 3: Request Analysis, Validation & Safety', () => {
  const originalApiKey = process.env.GEMINI_API_KEY;
  const originalModel = process.env.GEMINI_MODEL;

  afterEach(() => {
    if (originalApiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalApiKey;
    }
    if (originalModel === undefined) {
      delete process.env.GEMINI_MODEL;
    } else {
      process.env.GEMINI_MODEL = originalModel;
    }
  });

  it('1. validates a detailed client request with exact supporting quotations', () => {
    const source =
      'Build a 4-page marketing website (Home, Services, Pricing, Contact) for B2B accountants. Launch date is 15 March 2027. Fixed budget is $4,500. Client provides all final copy and logos. Done when Lighthouse mobile performance exceeds 90 and forms submit successfully.';

    const outcome = validateAiAnalysis(
      {
        projectTitle: 'B2B Accounting Marketing Website',
        summary: '4-page marketing website with fixed deadline, budget, and completion criteria.',
        requirements: [
          {
            description: 'Build four pages: Home, Services, Pricing, and Contact.',
            classification: 'confirmed',
            category: 'pages_screens',
            sourceQuote: 'Build a 4-page marketing website (Home, Services, Pricing, Contact)',
            reason: 'Explicitly lists required pages.',
          },
          {
            description: 'Target audience is B2B accountants.',
            classification: 'confirmed',
            category: 'target_users',
            sourceQuote: 'for B2B accountants.',
            reason: 'Target users are directly named.',
          },
          {
            description: 'Launch date is 15 March 2027.',
            classification: 'confirmed',
            category: 'timeline',
            sourceQuote: 'Launch date is 15 March 2027.',
            reason: 'Concrete calendar deadline stated.',
          },
          {
            description: 'Fixed budget is $4,500.',
            classification: 'confirmed',
            category: 'budget',
            sourceQuote: 'Fixed budget is $4,500.',
            reason: 'Explicit commercial budget provided.',
          },
          {
            description: 'Client supplies final copy and logos.',
            classification: 'confirmed',
            category: 'responsibility',
            sourceQuote: 'Client provides all final copy and logos.',
            reason: 'Asset responsibility clearly assigned.',
          },
          {
            description: 'Accepted when Lighthouse mobile exceeds 90 and forms submit.',
            classification: 'confirmed',
            category: 'completion_criteria',
            sourceQuote: 'Done when Lighthouse mobile performance exceeds 90 and forms submit successfully.',
            reason: 'Measurable definition of done stated.',
          },
        ],
        vagueTerms: [],
        warnings: [],
      },
      source
    );

    expect(outcome.valid).toBe(true);
    if (!outcome.valid) return;
    expect(outcome.rejectedQuotesCount).toBe(0);
    expect(outcome.analysis.requirements.every((r) => r.classification === 'confirmed')).toBe(true);
    expect(outcome.analysis.requirements.every((r) => r.proofStatus === 'verified')).toBe(true);

    const checklist = deriveChecklistFromRequirements(outcome.analysis.requirements);
    expect(checklist.find((c) => c.id === 'deadline')?.coverage).toBe('covered');
    expect(checklist.find((c) => c.id === 'budget')?.coverage).toBe('covered');
    expect(checklist.find((c) => c.id === 'definition_of_done')?.coverage).toBe('covered');
  });

  it('2. handles a very vague client request without inventing Confirmed scope', () => {
    const source = 'Hey, I need a cool modern website ASAP.';
    const fallback = buildRuleBasedFallbackAnalysis(source);

    expect(fallback.source).toBe('fallback');
    expect(fallback.requirements.some((r) => r.classification === 'confirmed')).toBe(false);
    expect(fallback.vagueTerms.map((v) => v.term)).toContain('modern');
    expect(fallback.vagueTerms.map((v) => v.term)).toContain('ASAP');
    expect(fallback.checklist.find((c) => c.id === 'budget')?.coverage).toBe('missing');
    expect(fallback.checklist.find((c) => c.id === 'definition_of_done')?.coverage).toBe('missing');
  });

  it('3. marks missing deadline accurately and strips invented quotes from Missing items', () => {
    const source = 'We need a simple landing page for our bakery with a contact form.';
    const outcome = validateAiAnalysis(
      {
        projectTitle: 'Bakery Landing Page',
        summary: 'Single landing page with contact form.',
        requirements: [
          {
            description: 'Deadline is not provided in the request.',
            classification: 'missing',
            category: 'timeline',
            sourceQuote: 'launch next month',
            reason: 'No launch date appears in the client message.',
          },
        ],
        vagueTerms: [],
        warnings: [],
      },
      source
    );

    expect(outcome.valid).toBe(true);
    if (!outcome.valid) return;
    const deadlineReq = outcome.analysis.requirements[0];
    expect(deadlineReq.classification).toBe('missing');
    expect(deadlineReq.sourceQuote).toBeNull();
    expect(deadlineReq.proofStatus).toBe('not_applicable');

    const checklist = deriveChecklistFromRequirements(outcome.analysis.requirements);
    expect(checklist.find((c) => c.id === 'deadline')?.coverage).toBe('missing');
  });

  it('4. flags contradictory requirements in both AI validation and rule-based fallback', () => {
    const source =
      'Please build a static website only with no backend. It must also have a customer login and online booking system. We need it ASAP, though no rush on the deadline.';

    const aiCheck = validateAiAnalysis(
      {
        projectTitle: 'Contradictory Website Request',
        summary: 'Request conflicts on static vs dynamic scope and urgency.',
        requirements: [
          {
            description: 'Static website with no backend.',
            classification: 'unclear',
            category: 'constraint',
            sourceQuote: 'static website only with no backend.',
            reason: 'Conflicts with customer login and booking system requirement.',
            isContradictory: true,
          },
          {
            description: 'Customer login and online booking system.',
            classification: 'unclear',
            category: 'feature',
            sourceQuote: 'customer login and online booking system.',
            reason: 'Conflicts with static-only constraint.',
            isContradictory: true,
          },
        ],
        vagueTerms: [],
        warnings: [],
      },
      source
    );

    expect(aiCheck.valid).toBe(true);
    if (!aiCheck.valid) return;
    expect(aiCheck.contradictionCount).toBe(2);
    expect(aiCheck.analysis.requirements.every((r) => r.isContradictory)).toBe(true);
    expect(aiCheck.analysis.warnings.some((w) => /contradiction/i.test(w))).toBe(true);

    const fallback = buildRuleBasedFallbackAnalysis(source);
    expect(fallback.meta.contradictionCount).toBeGreaterThanOrEqual(2);
  });

  it('5. preserves negations and marks them for manual review', () => {
    const source = 'Build a portfolio site. Do not include user login or payment processing.';
    const outcome = validateAiAnalysis(
      {
        projectTitle: 'Portfolio Website',
        summary: 'Portfolio site excluding login and payments.',
        requirements: [
          {
            description: 'Do not include user login or payment processing.',
            classification: 'confirmed',
            category: 'constraint',
            sourceQuote: 'Do not include user login or payment processing.',
            reason: 'Explicit exclusion stated by the client.',
          },
        ],
        vagueTerms: [],
        warnings: [],
      },
      source
    );

    expect(outcome.valid).toBe(true);
    if (!outcome.valid) return;
    const item = outcome.analysis.requirements[0];
    expect(item.containsNegation).toBe(true);
    expect(item.proofStatus).toBe('needs_review');
    expect(outcome.negationFlaggedCount).toBe(1);
    expect(
      outcome.analysis.warnings.some((w) =>
        w.includes('1 requirement contains negation words.')
      )
    ).toBe(true);
  });

  it('6. detects all core vague expressions with exact quotes and clarifications', () => {
    const source =
      'We want a modern, simple, user-friendly, professional, fast, and secure app that is easy to use and launched ASAP.';
    const findings = detectVagueTermsRuleBased(source);
    const terms = findings.map((f) => f.term.toLowerCase());

    for (const expected of [
      'modern',
      'simple',
      'user-friendly',
      'professional',
      'fast',
      'secure',
      'asap',
      'easy to use',
    ]) {
      expect(terms).toContain(expected);
    }

    for (const finding of findings) {
      expect(source).toContain(finding.quote);
      expect(finding.clarificationNeeded.length).toBeGreaterThan(10);
    }
  });

  it('7. rejects invented quotations and never keeps unsupported items as Confirmed', () => {
    const source = 'We need a clean landing page for our SaaS beta.';
    const outcome = validateAiAnalysis(
      {
        projectTitle: 'SaaS Beta Landing Page',
        summary: 'Landing page for beta launch.',
        requirements: [
          {
            description: 'Integrate Stripe subscriptions with annual billing.',
            classification: 'confirmed',
            category: 'feature',
            sourceQuote: 'Please integrate Stripe annual subscriptions immediately.',
            reason: 'Claimed feature requirement.',
          },
          {
            description: 'Build an iOS mobile app.',
            classification: 'confirmed',
            category: 'deliverable',
            sourceQuote: null,
            reason: 'Missing quote.',
          },
        ],
        vagueTerms: [
          {
            term: 'robust',
            quote: 'Make the backend super robust.',
            clarificationNeeded: 'Define uptime SLA.',
          },
        ],
        warnings: [],
      },
      source
    );

    expect(outcome.valid).toBe(true);
    if (!outcome.valid) return;
    expect(outcome.rejectedQuotesCount).toBe(3);

    for (const req of outcome.analysis.requirements) {
      expect(req.classification).toBe('unclear');
      expect(req.proofStatus).toBe('unverified');
      expect(req.sourceQuote).toBeNull();
    }
    expect(outcome.analysis.vagueTerms).toHaveLength(0);
    expect(outcome.analysis.warnings.length).toBeGreaterThan(0);

    // Ensure building a BriefRecord never promotes unverified items to Confirmed Scope
    const record = buildBriefRecordFromAnalysis({
      source: 'gemini',
      projectTitle: outcome.analysis.projectTitle,
      summary: outcome.analysis.summary,
      originalRequest: source,
      requirements: outcome.analysis.requirements,
      vagueTerms: outcome.analysis.vagueTerms,
      checklist: deriveChecklistFromRequirements(outcome.analysis.requirements),
      warnings: outcome.analysis.warnings,
      meta: {
        redactions: { emails: 0, phones: 0 },
        rejectedQuotesCount: outcome.rejectedQuotesCount,
        negationFlaggedCount: outcome.negationFlaggedCount,
        contradictionCount: outcome.contradictionCount,
      },
      analysedAt: new Date().toISOString(),
    });
    expect(record.confirmedCount).toBe(0);
    expect(record.isSampleData).toBe(false);
    expect(record.document.confirmedScope[0]).toContain('To be confirmed — no verified confirmed scope items yet.');
  });

  it('7b. rejects malformed AI responses outright via Zod', () => {
    const outcome = validateAiAnalysis({ wrong: 'shape' }, 'Sample request');
    expect(outcome.valid).toBe(false);
  });

  it('8. handles unavailable Gemini API, missing key/model, empty input, and oversized input gracefully', async () => {
    // Missing API key
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_MODEL;

    const missingKeyRes = createMockRes();
    await analyseHandler(
      { method: 'POST', body: { requestText: 'Need a website.' } } as VercelRequest,
      missingKeyRes.res
    );
    expect(missingKeyRes.getStatus()).toBe(503);
    expect(missingKeyRes.getBody().code).toBe('MISSING_API_KEY');

    // Missing model
    process.env.GEMINI_API_KEY = 'test-key-placeholder';
    delete process.env.GEMINI_MODEL;
    const missingModelRes = createMockRes();
    await analyseHandler(
      { method: 'POST', body: { requestText: 'Need a website.' } } as VercelRequest,
      missingModelRes.res
    );
    expect(missingModelRes.getStatus()).toBe(503);
    expect(missingModelRes.getBody().code).toBe('MISSING_MODEL');

    // Empty input
    const emptyRes = createMockRes();
    await analyseHandler(
      { method: 'POST', body: { requestText: '   ' } } as VercelRequest,
      emptyRes.res
    );
    expect(emptyRes.getStatus()).toBe(400);
    expect(emptyRes.getBody().code).toBe('EMPTY_INPUT');

    // Oversized input
    const oversizedText = 'a'.repeat(MAX_REQUEST_LENGTH + 5);
    expect(AnalyseRequestBodySchema.safeParse({ requestText: oversizedText }).success).toBe(false);
    const oversizedRes = createMockRes();
    await analyseHandler(
      { method: 'POST', body: { requestText: oversizedText } } as VercelRequest,
      oversizedRes.res
    );
    expect(oversizedRes.getStatus()).toBe(400);
    expect(oversizedRes.getBody().code).toBe('INPUT_TOO_LONG');

    // Wrong HTTP method
    const getRes = createMockRes();
    await analyseHandler({ method: 'GET' } as VercelRequest, getRes.res);
    expect(getRes.getStatus()).toBe(405);
    expect(getRes.getHeaders().Allow).toBe('POST');

    // Fallback when API unavailable preserves input and never marks Confirmed
    const originalInput = 'Please email me at founder@example.com or +1 555-234-5678 about a modern site.';
    const fallback = buildRuleBasedFallbackAnalysis(originalInput, 'API unavailable');
    expect(fallback.originalRequest).toBe(originalInput);
    expect(fallback.meta.redactions.emails).toBe(1);
    expect(fallback.meta.redactions.phones).toBe(1);
    expect(fallback.requirements.every((r) => r.classification !== 'confirmed')).toBe(true);
  });

  it('masks email addresses and phone numbers before sending text to Gemini', () => {
    const raw = 'Contact Jane at jane.doe@company.org or call (415) 555-0199 before Friday.';
    const result = maskPii(raw);
    expect(result.maskedText).not.toContain('jane.doe@company.org');
    expect(result.maskedText).not.toContain('555-0199');
    expect(result.maskedText).toContain('[EMAIL_REDACTED]');
    expect(result.maskedText).toContain('[PHONE_REDACTED]');
    expect(result.redactions).toEqual({ emails: 1, phones: 1 });
  });

  it('masks Indian 5+5 and compact phone formats without breaking dates or currency', () => {
    const samples = [
      'Reach me at +91 98765 43210 anytime.',
      'Call 98765 43210 for urgent updates.',
      'Alt line: +91-98765-43210.',
      'WhatsApp: +919876543210.',
    ];
    for (const text of samples) {
      const result = maskPii(text);
      expect(result.maskedText).toContain('[PHONE_REDACTED]');
      expect(result.maskedText).not.toMatch(/98765[\s.-]?43210/);
      expect(result.redactions.phones).toBe(1);
    }

    // Ensure dates and currency figures are untouched
    const safeText = 'Budget is ₹45,000 fixed. Launch date is 2027-02-15 (ages 18-45).';
    const safeResult = maskPii(safeText);
    expect(safeResult.maskedText).toBe(safeText);
    expect(safeResult.redactions).toEqual({ emails: 0, phones: 0 });
  });

  it('does not falsely detect deadline on phrases like "by customers" in rule-based fallback', () => {
    const fb = buildRuleBasedFallbackAnalysis('Orders are placed by customers via a form.');
    expect(fb.checklist.find((c) => c.id === 'deadline')?.coverage).toBe('missing');

    const shortFb = buildRuleBasedFallbackAnalysis('Build a site');
    expect(shortFb.requirements.every((r) => r.classification !== 'confirmed')).toBe(true);
    expect(shortFb.checklist).toHaveLength(10);
  });
});
