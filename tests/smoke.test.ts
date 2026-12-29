import { describe, expect, it } from 'vitest';
import { formatBriefAsPlainText, SAMPLE_BRIEFS } from '../src/data/sampleData';
import { GAP_CHECKLIST_ITEMS } from '../src/types/brief';

describe('BriefReady Phase 1 & 2 foundation', () => {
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

  it('ensures sample briefs have all 10 checklist entries and valid source quotes', () => {
    for (const brief of SAMPLE_BRIEFS) {
      expect(brief.checklist).toHaveLength(10);
      expect(brief.isSampleData).toBe(true);
      for (const req of brief.requirements) {
        if (req.sourceQuote) {
          expect(brief.originalRequest).toContain(req.sourceQuote);
        }
      }
    }
  });

  it('labels copied sample brief output clearly as demonstration data', () => {
    const primary = SAMPLE_BRIEFS[0];
    const exported = formatBriefAsPlainText(primary.document, primary.isSampleData);
    expect(exported).toContain('SAMPLE PREVIEW');
    expect(exported).toContain(primary.document.title);
    expect(exported).toContain('## Unresolved Decisions');
  });
});
