import { describe, expect, it } from 'vitest';
import { formatCompleteBrief } from '../src/lib/brief-generator/formatBrief';
import { GAP_CHECKLIST_ITEMS } from '../src/types/brief';

describe('BriefReady foundation', () => {
  it('defines the fixed 10-item Gap Check checklist', () => {
    expect(GAP_CHECKLIST_ITEMS).toHaveLength(10);
    expect(GAP_CHECKLIST_ITEMS.map((item) => item.label)).toEqual([
      'Project objective',
      'Target users',
      'Pages/screens',
      'Features',
      'Content',
      'Design expectations',
      'Deadline',
      'Budget',
      'Responsibilities',
      'Definition of done',
    ]);
  });

  it('formats real project briefs without sample watermarks', () => {
    const exported = formatCompleteBrief(
      {
        title: 'Client Portal Specification',
        objective: 'Provide self-service status tracking.',
        confirmedScope: ['Status dashboard'],
        deliverables: ['Responsive web app'],
        constraints: ['To be confirmed'],
        responsibilities: ['To be confirmed'],
        timeline: 'To be confirmed',
        definitionOfDone: 'To be confirmed',
        unresolvedDecisions: ['Confirm launch date'],
      },
      false
    );
    expect(exported).toContain('# Client Portal Specification');
    expect(exported).not.toContain('SAMPLE PREVIEW');
    expect(exported).toContain('## Unresolved Decisions');
  });
});
