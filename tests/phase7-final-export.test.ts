import { Packer } from 'docx';
import { describe, expect, it } from 'vitest';
import { buildSafeFilename } from '../src/lib/final-brief/exporters/download';
import {
  buildFinalBriefDocx,
  downloadFinalBriefDocx,
} from '../src/lib/final-brief/exporters/exportDocx';
import {
  buildFinalBriefMarkdown,
  downloadFinalBriefMarkdown,
} from '../src/lib/final-brief/exporters/exportMarkdown';
import {
  buildFinalBriefPdf,
  downloadFinalBriefPdf,
} from '../src/lib/final-brief/exporters/exportPdf';
import {
  generateFinalBrief,
  NOT_SPECIFIED,
} from '../src/lib/final-brief/generateFinalBrief';
import type { BriefRecord, FinalBriefDocument, RequirementItem } from '../src/types/brief';

function makeCompleteBrief(): BriefRecord {
  const reqs: RequirementItem[] = [
    {
      id: 'obj-1',
      description: 'Build a client-facing clinic website supporting online consultations.',
      category: 'objective',
      classification: 'confirmed',
      sourceQuote: 'clinic website supporting online consultations',
      reason: 'Explicit.',
      proofStatus: 'verified',
      evidenceStatus: 'verified',
      sourceLabel: 'Original Client Request',
    },
    {
      id: 'usr-1',
      description: 'Prospective and returning dental patients on mobile.',
      category: 'target_users',
      classification: 'confirmed',
      sourceQuote: 'dental patients on mobile',
      reason: 'Explicit.',
      proofStatus: 'verified',
      evidenceStatus: 'verified',
      sourceLabel: 'Original Client Request',
    },
    {
      id: 'pg-1',
      description: 'Home, Services, Team, and Booking pages.',
      category: 'pages_screens',
      classification: 'confirmed',
      sourceQuote: 'Home, Services, Team, and Booking pages.',
      reason: 'Explicit.',
      proofStatus: 'verified',
      evidenceStatus: 'verified',
      sourceLabel: 'Original Client Request',
    },
    {
      id: 'ft-1',
      description: 'Embed Cliniko booking calendar with email confirmations.',
      category: 'feature',
      classification: 'confirmed',
      sourceQuote: 'Embed Cliniko booking calendar',
      reason: 'Confirmed in reply.',
      proofStatus: 'verified',
      evidenceStatus: 'verified',
      origin: 'client_reply',
      sourceId: 'reply-1',
      sourceLabel: 'Client Reply #1',
    },
    {
      id: 'del-1',
      description: 'Responsive production website deployed to Vercel.',
      category: 'deliverable',
      classification: 'confirmed',
      sourceQuote: 'deployed to Vercel',
      reason: 'Explicit.',
      proofStatus: 'verified',
      evidenceStatus: 'verified',
    },
    {
      id: 'con-1',
      description: 'Client supplies all final page copy and clinic photography.',
      category: 'content',
      classification: 'confirmed',
      sourceQuote: 'final page copy and clinic photography',
      reason: 'Explicit.',
      proofStatus: 'verified',
      evidenceStatus: 'verified',
    },
    {
      id: 'des-1',
      description: 'Apply existing brand palette with WCAG AA contrast.',
      category: 'design',
      classification: 'confirmed',
      sourceQuote: 'existing brand palette',
      reason: 'Explicit.',
      proofStatus: 'verified',
      evidenceStatus: 'verified',
    },
    {
      id: 'bud-1',
      description: '$6,500 fixed fee.',
      category: 'budget',
      classification: 'confirmed',
      sourceQuote: '$6,500 fixed fee.',
      reason: 'Confirmed in reply.',
      proofStatus: 'verified',
      evidenceStatus: 'verified',
      origin: 'client_reply',
      sourceLabel: 'Client Reply #1',
    },
    {
      id: 'tm-1',
      description: 'Launch date is April 30, 2027.',
      category: 'timeline',
      classification: 'confirmed',
      sourceQuote: 'April 30, 2027',
      reason: 'Explicit.',
      proofStatus: 'verified',
      evidenceStatus: 'verified',
    },
    {
      id: 'resp-1',
      description: 'Client owns domain registrar and hosting billing.',
      category: 'responsibility',
      classification: 'confirmed',
      sourceQuote: 'domain registrar',
      reason: 'Explicit.',
      proofStatus: 'verified',
      evidenceStatus: 'verified',
    },
    {
      id: 'done-1',
      description: 'Done when booking emails arrive and Lighthouse mobile >= 90.',
      category: 'completion_criteria',
      classification: 'confirmed',
      sourceQuote: 'Lighthouse mobile >= 90',
      reason: 'Explicit.',
      proofStatus: 'verified',
      evidenceStatus: 'verified',
    },
  ];

  return {
    id: 'brief-p7',
    title: 'Northside Dental Website Redesign',
    clientLabel: 'Northside Dental',
    updatedAt: 'Just now',
    readinessStatus: 'ready',
    confirmedCount: reqs.length,
    unclearCount: 0,
    missingCount: 0,
    isSampleData: false,
    originalRequest: 'Original clinic request text.',
    vagueTerms: [],
    requirements: reqs,
    checklist: [],
    clarificationQuestions: [
      {
        id: 'q1',
        priority: 1,
        priorityLevel: 'critical',
        question: 'Confirm booking platform?',
        whyItMatters: 'Technical scope.',
        relatedCategory: 'feature',
        status: 'answered',
      },
    ],
    clientReplies: [
      {
        id: 'reply-1',
        label: 'Client Reply #1',
        text: 'Embed Cliniko booking calendar. $6,500 fixed fee.',
        receivedAt: '2026-12-29T10:00:00.000Z',
        analysisSource: 'gemini',
        redactions: { emails: 0, phones: 0 },
        unansweredQuestionIds: [],
        warnings: [],
      },
    ],
    proposedUpdates: [
      {
        id: 'upd-rejected',
        replyId: 'reply-1',
        replyLabel: 'Client Reply #1',
        createdAt: '2026-12-29T10:00:00.000Z',
        decidedAt: '2026-12-29T10:05:00.000Z',
        status: 'rejected',
        changeType: 'new',
        category: 'feature',
        previousValue: null,
        newValue: 'Build a rejected custom mobile native app',
        proposedClassification: 'confirmed',
        sourceId: 'reply-1',
        sourceLabel: 'Client Reply #1',
        sourceType: 'client_reply',
        sourceQuote: 'rejected custom mobile app',
        evidenceStatus: 'verified',
        whatChanged: 'Rejected out-of-scope addition.',
      },
    ],
    updateHistory: [],
    document: {
      title: 'Northside Dental Website Redesign',
      objective: 'Build a client-facing clinic website.',
      confirmedScope: [],
      deliverables: [],
      constraints: [],
      responsibilities: [],
      timeline: 'April 30, 2027',
      definitionOfDone: 'Lighthouse >= 90',
      unresolvedDecisions: [],
    },
  };
}

describe('Phase 7: Final Brief Generation & Export Engine', () => {
  it('1. generates all 18 required sections with metadata and generation date', () => {
    const brief = makeCompleteBrief();
    const { document: doc, versionIncremented } = generateFinalBrief(brief, {
      now: '2026-12-29T12:00:00.000Z',
    });

    expect(versionIncremented).toBe(false);
    expect(doc.version).toBe('1.0');
    expect(doc.generatedAt).toBe('2026-12-29T12:00:00.000Z');
    expect(doc.sections).toHaveLength(18);
    expect(doc.sections.map((s) => s.title)).toEqual([
      'Project Title',
      'Executive Summary',
      'Project Objectives',
      'Target Audience',
      'Scope of Work',
      'Functional Requirements',
      'Non-Functional Requirements',
      'Technical Requirements',
      'Design and UI/UX Expectations',
      'Budget and Cost Constraints',
      'Timeline and Milestones',
      'Deliverables',
      'Dependencies',
      'Assumptions',
      'Risks and Constraints',
      'Open Questions',
      'Client Responsibilities',
      'Success Criteria',
    ]);
  });

  it('2. includes confirmed information from both original request and accepted client replies', () => {
    const brief = makeCompleteBrief();
    const { document: doc } = generateFinalBrief(brief);

    expect(doc.status).toBe('final');
    const functional = doc.sections.find((s) => s.id === 'functional-requirements');
    expect(functional?.tableRows?.some((r) => r.value.includes('Cliniko'))).toBe(true);
    expect(functional?.tableRows?.some((r) => r.source === 'Client Reply #1')).toBe(true);

    const budget = doc.sections.find((s) => s.id === 'budget-cost');
    expect(budget?.content).toContain('$6,500');
  });

  it('3. strictly excludes rejected proposed changes from the generated brief', () => {
    const brief = makeCompleteBrief();
    const { document: doc } = generateFinalBrief(brief);
    const serialized = JSON.stringify(doc);

    expect(serialized).not.toContain('Build a rejected custom mobile native app');
    expect(doc.sourceSummary).toContain('rejected change(s) excluded');
  });

  it('4. reports unresolved contradictions separately without overwriting confirmed values', () => {
    const brief = makeCompleteBrief();
    brief.proposedUpdates = [
      ...(brief.proposedUpdates ?? []),
      {
        id: 'upd-conflict',
        replyId: 'reply-1',
        replyLabel: 'Client Reply #1',
        createdAt: '2026-12-29T10:10:00.000Z',
        status: 'pending',
        changeType: 'contradiction',
        category: 'timeline',
        previousValue: 'Launch date is April 30, 2027.',
        newValue: 'Launch date moved to May 15, 2027.',
        proposedClassification: 'unclear',
        sourceId: 'reply-1',
        sourceLabel: 'Client Reply #1',
        sourceType: 'client_reply',
        sourceQuote: 'Actually launch May 15, 2027.',
        evidenceStatus: 'needs_review',
        whatChanged: 'Conflicting deadline.',
      },
    ];

    const { document: doc } = generateFinalBrief(brief);
    expect(doc.unresolvedContradictions).toHaveLength(1);
    expect(doc.unresolvedContradictions[0].newValue).toContain('May 15, 2027');
    expect(doc.status).toBe('draft');
    expect(doc.completionReport.unresolvedContradictionsCount).toBe(1);
    // Confirmed timeline section was NOT silently overwritten
    expect(doc.sections.find((s) => s.id === 'timeline-milestones')?.content).toContain(
      'April 30, 2027'
    );
  });

  it('5. marks missing information explicitly as "Not specified" without inventing details', () => {
    const sparse = makeCompleteBrief();
    sparse.requirements = [];
    sparse.document.objective = 'To be confirmed';
    sparse.document.timeline = 'To be confirmed';
    sparse.document.definitionOfDone = 'To be confirmed';

    const { document: doc } = generateFinalBrief(sparse);
    expect(doc.sections.find((s) => s.id === 'budget-cost')?.content).toBe(NOT_SPECIFIED);
    expect(doc.sections.find((s) => s.id === 'timeline-milestones')?.content).toBe(NOT_SPECIFIED);
    expect(doc.sections.find((s) => s.id === 'deliverables')?.content).toBe(NOT_SPECIFIED);
    expect(doc.sections.find((s) => s.id === 'success-criteria')?.content).toBe(NOT_SPECIFIED);
  });

  it('6. marks document as draft when critical questions or mandatory sections remain incomplete', () => {
    const brief = makeCompleteBrief();
    brief.clarificationQuestions.push({
      id: 'q-crit-open',
      priority: 1,
      priorityLevel: 'critical',
      question: 'Confirm final sign-off owner?',
      whyItMatters: 'Blocks completion.',
      relatedCategory: 'completion_criteria',
      status: 'open',
    });

    const { document: doc } = generateFinalBrief(brief);
    expect(doc.status).toBe('draft');
    expect(doc.completionReport.isReadyForFinal).toBe(false);
    expect(doc.completionReport.unansweredCriticalCount).toBe(1);
    expect(doc.completionReport.warnings.length).toBeGreaterThan(0);
  });

  it('7. increments version from 1.0 to 1.1 after meaningful confirmed changes', () => {
    const brief = makeCompleteBrief();
    const first = generateFinalBrief(brief, { now: '2026-12-29T12:00:00.000Z' });
    expect(first.document.version).toBe('1.0');

    const updatedBrief: BriefRecord = {
      ...brief,
      finalBrief: first.document,
      finalBriefVersions: first.versions,
      requirements: [
        ...brief.requirements,
        {
          id: 'new-feat',
          description: 'Add multi-language Spanish toggle.',
          category: 'feature',
          classification: 'confirmed',
          sourceQuote: 'Spanish toggle',
          reason: 'Added later.',
          proofStatus: 'verified',
          evidenceStatus: 'verified',
        },
      ],
    };

    const second = generateFinalBrief(updatedBrief, { now: '2026-12-29T12:15:00.000Z' });
    expect(second.versionIncremented).toBe(true);
    expect(second.document.version).toBe('1.1');
    expect(second.versions).toHaveLength(2);
    expect(second.versions[1].version).toBe('1.0');
  });

  it('8. does NOT increment version when regenerating unchanged content', () => {
    const brief = makeCompleteBrief();
    const first = generateFinalBrief(brief);
    const updatedBrief: BriefRecord = {
      ...brief,
      finalBrief: first.document,
      finalBriefVersions: first.versions,
    };

    const second = generateFinalBrief(updatedBrief);
    expect(second.versionIncremented).toBe(false);
    expect(second.document.version).toBe('1.0');
    expect(second.versions).toHaveLength(1);
  });

  it('9. exports clean Markdown preserving TOC, tables, all 18 sections, and real data', () => {
    const brief = makeCompleteBrief();
    const { document: doc } = generateFinalBrief(brief);
    const md = buildFinalBriefMarkdown(doc);

    expect(md).toContain('# Northside Dental Website Redesign');
    expect(md).toContain('## Table of Contents');
    expect(md).toContain('## 1. Project Title');
    expect(md).toContain('## 18. Success Criteria');
    expect(md).toContain('Embed Cliniko booking calendar');
    expect(md).toContain('$6,500 fixed fee.');
    expect(md).toContain('v1.0');
    expect(md).not.toContain('Build a rejected custom mobile native app');
  });

  it('10. generates a real multi-page PDF with cover page, TOC, and page numbers', () => {
    const brief = makeCompleteBrief();
    const { document: doc } = generateFinalBrief(brief);
    const pdf = buildFinalBriefPdf(doc);

    // Cover page + TOC page + at least 1 content page = >= 3 pages
    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(3);
    const pdfOutput = pdf.output('arraybuffer');
    const bytes = new Uint8Array(pdfOutput);
    const header = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3], bytes[4]);
    expect(header).toBe('%PDF-');
    expect(bytes.byteLength).toBeGreaterThan(2000);
  });

  it('11. generates a real editable DOCX binary package containing valid OOXML ZIP signature', async () => {
    const brief = makeCompleteBrief();
    const { document: doc } = generateFinalBrief(brief);
    const wordDoc = buildFinalBriefDocx(doc);
    const buffer = await Packer.toBuffer(wordDoc);

    // Valid DOCX/ZIP magic bytes: PK (0x50 0x4B 0x03 0x04)
    expect(buffer[0]).toBe(0x50);
    expect(buffer[1]).toBe(0x4b);
    expect(buffer[2]).toBe(0x03);
    expect(buffer[3]).toBe(0x04);
    expect(buffer.byteLength).toBeGreaterThan(4000);
  });

  it('12. handles export errors gracefully without crashing', async () => {
    expect(buildSafeFilename('My Project / Brief!', '1.0', 'pdf')).toBe(
      'my-project-brief-v1.0.pdf'
    );

    const invalidDoc = null as unknown as FinalBriefDocument;
    expect(() => buildFinalBriefPdf(invalidDoc)).toThrow(/Invalid final brief/i);
    expect(() => buildFinalBriefDocx(invalidDoc)).toThrow(/Invalid final brief/i);

    const mdErr = downloadFinalBriefMarkdown(invalidDoc);
    // In Node without document/URL, or with null doc, returns structured error safely
    expect(mdErr.ok).toBe(false);
    expect(mdErr.error).toBeTruthy();

    const pdfErr = downloadFinalBriefPdf(invalidDoc);
    expect(pdfErr.ok).toBe(false);
    expect(pdfErr.error).toBeTruthy();

    const docxErr = await downloadFinalBriefDocx(invalidDoc);
    expect(docxErr.ok).toBe(false);
    expect(docxErr.error).toBeTruthy();
  });
});
