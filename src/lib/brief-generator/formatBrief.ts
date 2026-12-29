import type { BriefDocumentSection } from '../../types/brief.js';

function formatBullets(items: string[], emptyText: string): string {
  const cleaned = items.map((i) => i.trim()).filter(Boolean);
  if (cleaned.length === 0) {
    return `- ${emptyText}`;
  }
  return cleaned.map((item) => `- ${item}`).join('\n');
}

export function formatOverviewSection(doc: BriefDocumentSection): string {
  return [
    '## Project Overview',
    `Title: ${doc.title}`,
    `Objective: ${doc.objective}`,
    `Target Users: ${doc.targetUsers ?? 'To be confirmed'}`,
    `Summary: ${doc.summary ?? 'To be confirmed'}`,
  ].join('\n');
}

export function formatConfirmedScopeSection(doc: BriefDocumentSection): string {
  return [
    '## Confirmed Scope',
    formatBullets(doc.confirmedScope, 'To be confirmed — no confirmed scope items yet.'),
  ].join('\n');
}

export function formatDeliverablesSection(doc: BriefDocumentSection): string {
  return [
    '## Deliverables',
    formatBullets(doc.deliverables, 'To be confirmed.'),
  ].join('\n');
}

export function formatConstraintsSection(doc: BriefDocumentSection): string {
  return [
    '## Project Constraints',
    `Design Expectations: ${doc.designExpectations ?? 'To be confirmed'}`,
    `Budget: ${doc.budget ?? 'To be confirmed'}`,
    `Timeline / Deadline: ${doc.timeline}`,
    '',
    'Constraints:',
    formatBullets(doc.constraints, 'To be confirmed.'),
    '',
    'Responsibilities:',
    formatBullets(doc.responsibilities, 'To be confirmed.'),
  ].join('\n');
}

export function formatCompletionSection(doc: BriefDocumentSection): string {
  return [
    '## Completion Criteria',
    `Definition of Done: ${doc.definitionOfDone}`,
    '',
    'Acceptance Conditions:',
    formatBullets(doc.acceptanceConditions ?? [], 'To be confirmed.'),
    '',
    'Expected Deliverables:',
    formatBullets(doc.deliverables, 'To be confirmed.'),
  ].join('\n');
}

export function formatUnresolvedSection(doc: BriefDocumentSection): string {
  return [
    '## Unresolved Decisions',
    formatBullets(
      doc.unresolvedDecisions.map((item) => `[ ] ${item}`),
      'None flagged.'
    ),
  ].join('\n');
}

export function formatCompleteBrief(doc: BriefDocumentSection, isSample: boolean): string {
  const parts: string[] = [];

  if (isSample) {
    parts.push('[SAMPLE PREVIEW — Demonstration Data Only, Not AI-Generated]');
    parts.push('');
  }

  parts.push(`# ${doc.title}`);
  parts.push('');
  parts.push(formatOverviewSection(doc));
  parts.push('');
  parts.push(formatConfirmedScopeSection(doc));
  parts.push('');
  parts.push(formatDeliverablesSection(doc));
  parts.push('');
  parts.push(formatConstraintsSection(doc));
  parts.push('');
  parts.push(formatCompletionSection(doc));
  parts.push('');
  parts.push(formatUnresolvedSection(doc));

  return parts.join('\n');
}
