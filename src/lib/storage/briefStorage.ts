import { z } from 'zod';
import {
  AnalysisMetaSchema,
  RawVagueTermSchema,
  RequirementCategorySchema,
  ValidatedRequirementSchema,
} from '../../schemas/analysis.js';
import type { BriefRecord } from '../../types/brief.js';

export const BRIEFS_STORAGE_KEY = 'briefready.saved_briefs.v1';

const GapChecklistEntrySchema = z.object({
  id: z.enum([
    'project_objective',
    'target_users',
    'pages_screens',
    'features',
    'content',
    'design_expectations',
    'deadline',
    'budget',
    'responsibilities',
    'definition_of_done',
  ]),
  label: z.string(),
  coverage: z.enum(['covered', 'partial', 'missing']),
  summary: z.string(),
});

const ClarificationQuestionSchema = z.object({
  id: z.string(),
  priority: z.number(),
  priorityLevel: z.enum(['critical', 'high', 'medium']).optional(),
  question: z.string(),
  whyItMatters: z.string(),
  relatedCategory: RequirementCategorySchema,
  relatedRequirementId: z.string().optional(),
  selected: z.boolean().optional(),
  isCustom: z.boolean().optional(),
});

const BriefDocumentSectionSchema = z.object({
  title: z.string(),
  objective: z.string(),
  targetUsers: z.string().optional(),
  summary: z.string().optional(),
  confirmedScope: z.array(z.string()),
  deliverables: z.array(z.string()),
  designExpectations: z.string().optional(),
  constraints: z.array(z.string()),
  budget: z.string().optional(),
  responsibilities: z.array(z.string()),
  timeline: z.string(),
  definitionOfDone: z.string(),
  acceptanceConditions: z.array(z.string()).optional(),
  unresolvedDecisions: z.array(z.string()),
});

export const SavedBriefRecordSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  clientLabel: z.string(),
  updatedAt: z.string(),
  savedAt: z.string().optional(),
  readinessStatus: z.enum(['ready', 'needs_clarification', 'draft']),
  confirmedCount: z.number().int().min(0),
  unclearCount: z.number().int().min(0),
  missingCount: z.number().int().min(0),
  isSampleData: z.boolean(),
  hasManualEdits: z.boolean().optional(),
  analysisSource: z.enum(['gemini', 'fallback', 'sample']).optional(),
  originalRequest: z.string(),
  vagueTerms: z.array(z.string()),
  vagueTermFindings: z.array(RawVagueTermSchema).optional(),
  requirements: z.array(ValidatedRequirementSchema),
  checklist: z.array(GapChecklistEntrySchema),
  clarificationQuestions: z.array(ClarificationQuestionSchema),
  document: BriefDocumentSectionSchema,
  warnings: z.array(z.string()).optional(),
  analysisMeta: AnalysisMetaSchema.optional(),
});

const SavedBriefListSchema = z.array(SavedBriefRecordSchema);

const BackupEnvelopeSchema = z.object({
  schemaVersion: z.number().int().min(1),
  exportedAt: z.string(),
  briefs: SavedBriefListSchema,
});

function normalizeLoadedBrief(raw: BriefRecord): BriefRecord {
  return {
    ...raw,
    isSampleData: false,
    warnings: raw.warnings ?? [],
    clarificationQuestions: (raw.clarificationQuestions ?? []).map((q, idx) => ({
      ...q,
      priority: q.priority ?? idx + 1,
      selected: q.selected ?? idx < 5,
    })),
  };
}

function getStorage(): Storage | null {
  if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) {
    return null;
  }
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function loadSavedBriefs(): BriefRecord[] {
  const storage = getStorage();
  if (!storage) {
    return [];
  }

  try {
    const raw = storage.getItem(BRIEFS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsedJson: unknown = JSON.parse(raw);
    const validated = SavedBriefListSchema.safeParse(parsedJson);
    if (!validated.success) {
      return [];
    }
    return (validated.data as BriefRecord[]).map(normalizeLoadedBrief);
  } catch {
    return [];
  }
}

export function exportBriefsBackupJson(briefs: BriefRecord[]): string {
  const userBriefs = briefs.filter((b) => !b.isSampleData);
  return JSON.stringify(
    {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      briefs: userBriefs,
    },
    null,
    2
  );
}

export interface BackupImportResult {
  ok: boolean;
  briefs: BriefRecord[];
  importedCount: number;
  skippedCount: number;
  error?: string;
}

export function importBriefsBackupJson(rawJson: string): BackupImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      briefs: loadSavedBriefs(),
      importedCount: 0,
      skippedCount: 0,
      error: 'Backup file is not valid JSON.',
    };
  }

  // Accept either wrapped envelope or raw brief array
  const envelopeCheck = BackupEnvelopeSchema.safeParse(parsed);
  const incomingBriefs: BriefRecord[] | null = envelopeCheck.success
    ? (envelopeCheck.data.briefs as BriefRecord[])
    : SavedBriefListSchema.safeParse(parsed).success
      ? (SavedBriefListSchema.parse(parsed) as BriefRecord[])
      : null;

  if (!incomingBriefs) {
    return {
      ok: false,
      briefs: loadSavedBriefs(),
      importedCount: 0,
      skippedCount: 0,
      error: 'Backup file does not match the BriefReady schema.',
    };
  }

  const existing = loadSavedBriefs();
  const existingIds = new Set(existing.map((b) => b.id));
  const merged: BriefRecord[] = [...existing];
  let importedCount = 0;
  let skippedCount = 0;

  for (const candidate of incomingBriefs) {
    if (existingIds.has(candidate.id)) {
      skippedCount += 1;
      continue;
    }
    merged.push(normalizeLoadedBrief(candidate));
    existingIds.add(candidate.id);
    importedCount += 1;
  }

  persistSavedBriefs(merged);
  return {
    ok: true,
    briefs: merged,
    importedCount,
    skippedCount,
  };
}

export function persistSavedBriefs(briefs: BriefRecord[]): boolean {
  const storage = getStorage();
  if (!storage) {
    return false;
  }

  try {
    storage.setItem(BRIEFS_STORAGE_KEY, JSON.stringify(briefs));
    return true;
  } catch {
    return false;
  }
}

export function upsertSavedBrief(brief: BriefRecord): BriefRecord[] {
  const existing = loadSavedBriefs();
  const timestamp = new Date().toISOString();
  const updatedRecord: BriefRecord = {
    ...brief,
    isSampleData: false,
    savedAt: timestamp,
    updatedAt: `Saved ${new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
  };

  const index = existing.findIndex((item) => item.id === brief.id);
  const next =
    index >= 0
      ? existing.map((item, idx) => (idx === index ? updatedRecord : item))
      : [updatedRecord, ...existing];

  persistSavedBriefs(next);
  return next;
}

export function deleteSavedBrief(briefId: string): BriefRecord[] {
  const existing = loadSavedBriefs();
  const next = existing.filter((item) => item.id !== briefId);
  persistSavedBriefs(next);
  return next;
}
