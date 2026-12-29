import { CHECKLIST_CATEGORY_MAP } from '../gap-check/gapCheck.js';
import type {
  ClarificationQuestion,
  GapChecklistCategoryId,
  GapChecklistEntry,
  QuestionPriorityLevel,
  RequirementCategory,
  RequirementItem,
  VagueTermFinding,
} from '../../types/brief.js';

interface ScoredQuestionCandidate {
  score: number;
  priorityLevel: QuestionPriorityLevel;
  question: string;
  whyItMatters: string;
  relatedCategory: RequirementCategory;
  relatedRequirementId?: string;
  dedupeKey: string;
}

const MISSING_ITEM_QUESTIONS: Record<
  GapChecklistCategoryId,
  {
    score: number;
    priorityLevel: QuestionPriorityLevel;
    category: RequirementCategory;
    question: string;
    whyItMatters: string;
  }
> = {
  deadline: {
    score: 95,
    priorityLevel: 'critical',
    category: 'timeline',
    question: 'What is your firm target launch date or delivery deadline, and are there any interim milestones?',
    whyItMatters: 'Blocks scheduling, resource planning, and realistic delivery commitments.',
  },
  project_objective: {
    score: 94,
    priorityLevel: 'critical',
    category: 'objective',
    question: 'What is the primary business goal this project must achieve after launch?',
    whyItMatters: 'Ensures scope, layout, and technical decisions align with the intended outcome.',
  },
  pages_screens: {
    score: 90,
    priorityLevel: 'critical',
    category: 'pages_screens',
    question: 'Which exact pages or screens must be included in the initial release?',
    whyItMatters: 'Directly determines design, frontend effort, and deliverable boundaries.',
  },
  features: {
    score: 92,
    priorityLevel: 'critical',
    category: 'feature',
    question: 'Which core user actions and integrations are mandatory for launch vs. out of scope for now?',
    whyItMatters: 'Prevents unexpected feature creep and major engineering rework.',
  },
  content: {
    score: 86,
    priorityLevel: 'critical',
    category: 'content',
    question: 'Who will provide final copy, images, branding assets, and data — and when will they be ready?',
    whyItMatters: 'Missing client content is one of the most frequent causes of schedule delays.',
  },
  definition_of_done: {
    score: 88,
    priorityLevel: 'critical',
    category: 'completion_criteria',
    question: 'What specific acceptance checks must pass for you to sign off on the project as complete?',
    whyItMatters: 'Establishes an objective finish line and prevents open-ended revision cycles.',
  },
  budget: {
    score: 78,
    priorityLevel: 'high',
    category: 'budget',
    question: 'What budget range or fee ceiling have you allocated for this project?',
    whyItMatters: 'Ensures proposed technical approach and scope match commercial expectations.',
  },
  responsibilities: {
    score: 74,
    priorityLevel: 'high',
    category: 'responsibility',
    question: 'Who will own domain access, hosting setup, third-party accounts, and post-launch maintenance?',
    whyItMatters: 'Avoids ownership confusion and launch-day blockers.',
  },
  target_users: {
    score: 72,
    priorityLevel: 'high',
    category: 'target_users',
    question: 'Who are the primary users, and which devices or accessibility requirements matter most to them?',
    whyItMatters: 'Shapes UX flows, mobile prioritisation, and copy clarity.',
  },
  design_expectations: {
    score: 64,
    priorityLevel: 'medium',
    category: 'design',
    question: 'Can you share 2–3 reference sites or brand guidelines that reflect the visual direction you want?',
    whyItMatters: 'Translates subjective style preferences into concrete design decisions.',
  },
};

function normalizeKey(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function buildSpecificQuestionForUnclear(req: RequirementItem): string {
  const shortDesc = req.description.replace(/\.$/, '');
  switch (req.category) {
    case 'timeline':
      return `Can you confirm a specific calendar date for "${shortDesc}"?`;
    case 'budget':
      return `Can you share a concrete budget range for "${shortDesc}"?`;
    case 'content':
      return `Who will supply and approve the final material for "${shortDesc}"?`;
    case 'design':
      return `What concrete visual references or brand rules define "${shortDesc}"?`;
    case 'completion_criteria':
      return `How will we verify sign-off for "${shortDesc}"?`;
    case 'responsibility':
      return `Which party is responsible for "${shortDesc}"?`;
    case 'feature':
    case 'deliverable':
    case 'pages_screens':
      return `What exact scope and behaviour should be included for "${shortDesc}"?`;
    default:
      return `Could you clarify what you expect regarding "${shortDesc}"?`;
  }
}

/**
 * Generates ranked, non-repetitive clarification questions derived from:
 * 1. Contradictory requirements (highest priority)
 * 2. Invalid / rejected evidence claims
 * 3. Missing fixed checklist categories
 * 4. Unclear requirements & negation ambiguities
 * 5. Flagged vague expressions
 */
export function generateClarificationQuestions(params: {
  requirements: RequirementItem[];
  checklist: GapChecklistEntry[];
  vagueTerms?: VagueTermFinding[];
  existingQuestions?: ClarificationQuestion[];
}): ClarificationQuestion[] {
  const { requirements, checklist, vagueTerms = [], existingQuestions = [] } = params;
  const candidates: ScoredQuestionCandidate[] = [];

  // Preserve custom or already-answered questions
  const preservedQuestions = existingQuestions.filter((q) => q.isCustom || q.status === 'answered');
  const seenKeys = new Set(preservedQuestions.map((q) => normalizeKey(q.question)));

  const coveredChecklistIds = new Set(
    checklist.filter((c) => c.coverage === 'covered').map((c) => c.id)
  );
  const missingChecklistIds = new Set(
    checklist.filter((c) => c.coverage === 'missing').map((c) => c.id)
  );

  // 1. Contradictions (highest risk of misunderstanding & rework)
  for (const req of requirements) {
    if (req.isContradictory) {
      const q = `We spotted a potential conflict involving "${req.description.replace(/\.$/, '')}". Which statement should take priority?`;
      candidates.push({
        score: 100,
        priorityLevel: 'critical',
        question: q,
        whyItMatters: 'Direct contradiction blocks scoping and guarantees rework if unresolved.',
        relatedCategory: req.category,
        relatedRequirementId: req.id,
        dedupeKey: `contradiction:${req.category}:${normalizeKey(req.description).slice(0, 32)}`,
      });
    }
  }

  // 2. Invalid evidence claims
  for (const req of requirements) {
    if (req.evidenceStatus === 'invalid') {
      const q = `Can you confirm in writing whether "${req.description.replace(/\.$/, '')}" is required?`;
      candidates.push({
        score: 96,
        priorityLevel: 'critical',
        question: q,
        whyItMatters: 'This requirement lacked verified source wording and cannot be treated as confirmed.',
        relatedCategory: req.category,
        relatedRequirementId: req.id,
        dedupeKey: `invalid:${req.category}:${normalizeKey(req.description).slice(0, 32)}`,
      });
    }
  }

  // 3. Missing checklist items
  for (const entry of checklist) {
    if (entry.coverage === 'missing') {
      const tpl = MISSING_ITEM_QUESTIONS[entry.id];
      if (!tpl) continue;
      candidates.push({
        score: tpl.score,
        priorityLevel: tpl.priorityLevel,
        question: tpl.question,
        whyItMatters: tpl.whyItMatters,
        relatedCategory: tpl.category,
        dedupeKey: `missing:${entry.id}`,
      });
    }
  }

  // 4. Unclear / negation-flagged requirements (avoid duplicating already-missing checklist questions)
  const missingCategorySet = new Set(
    Array.from(missingChecklistIds).flatMap((id) => CHECKLIST_CATEGORY_MAP[id])
  );

  for (const req of requirements) {
    if (req.isContradictory || req.evidenceStatus === 'invalid') continue;
    if (req.classification === 'unclear' || req.evidenceStatus === 'needs_review') {
      // Skip vague fallback placeholder rows when missing checklist already covers the category
      if (missingCategorySet.has(req.category) && !req.containsNegation) {
        continue;
      }
      const isScopeOrTimeline = ['objective', 'pages_screens', 'feature', 'deliverable', 'timeline'].includes(
        req.category
      );
      const question = req.containsNegation
        ? `Please double-check this exclusion/constraint: "${req.enclosingSentence ?? req.sourceQuote ?? req.description}". Is it definitely out of scope?`
        : buildSpecificQuestionForUnclear(req);

      candidates.push({
        score: req.containsNegation ? 84 : isScopeOrTimeline ? 82 : 70,
        priorityLevel: req.containsNegation || isScopeOrTimeline ? 'high' : 'medium',
        question,
        whyItMatters: req.containsNegation
          ? 'Misreading a negation can add unwanted work or drop essential requirements.'
          : req.reason || 'Removes ambiguity before committing scope, timeline, or estimate.',
        relatedCategory: req.category,
        relatedRequirementId: req.id,
        dedupeKey: `unclear:${req.category}:${normalizeKey(req.description).slice(0, 32)}`,
      });
    }
  }

  // 5. Vague expressions (specific terms not already redundant with covered design/timeline items)
  const coveredDesignAndTimeline =
    coveredChecklistIds.has('design_expectations') && coveredChecklistIds.has('deadline');

  for (const finding of vagueTerms) {
    const termLower = finding.term.toLowerCase();
    const isTimelineVague = ['asap', 'quick', 'soon'].includes(termLower);
    if (isTimelineVague && missingChecklistIds.has('deadline')) continue;
    if (!isTimelineVague && coveredDesignAndTimeline) continue;

    const question = `When you mention "${finding.term}", what specific expectation should we design or test against?`;
    candidates.push({
      score: isTimelineVague ? 85 : 62,
      priorityLevel: isTimelineVague ? 'high' : 'medium',
      question,
      whyItMatters: finding.clarificationNeeded,
      relatedCategory: isTimelineVague ? 'timeline' : 'design',
      dedupeKey: `vague:${termLower}`,
    });
  }

  // Deduplicate & sort descending by score
  const uniqueCandidates: ScoredQuestionCandidate[] = [];
  const seenDedupe = new Set<string>();

  for (const candidate of candidates.sort((a, b) => b.score - a.score)) {
    const qKey = normalizeKey(candidate.question);
    if (seenDedupe.has(candidate.dedupeKey) || seenKeys.has(qKey)) {
      continue;
    }
    seenDedupe.add(candidate.dedupeKey);
    seenKeys.add(qKey);
    uniqueCandidates.push(candidate);
  }

  const generated: ClarificationQuestion[] = uniqueCandidates.map((item, idx) => ({
    id: `q-gen-${Date.now()}-${idx + 1}`,
    priority: idx + 1,
    priorityLevel: item.priorityLevel,
    question: item.question,
    whyItMatters: item.whyItMatters,
    relatedCategory: item.relatedCategory,
    relatedRequirementId: item.relatedRequirementId,
    status: 'open',
    selected: idx < 5,
    isCustom: false,
  }));

  const combined = [...preservedQuestions, ...generated];
  return combined.map((q, idx) => ({ ...q, priority: idx + 1 }));
}

export function createCustomQuestion(params: {
  question: string;
  whyItMatters: string;
  relatedCategory: RequirementCategory;
  priorityLevel?: QuestionPriorityLevel;
}): ClarificationQuestion {
  return {
    id: `q-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    priority: 1,
    priorityLevel: params.priorityLevel ?? 'high',
    question: params.question.trim(),
    whyItMatters: params.whyItMatters.trim() || 'Custom clarification requested during review.',
    relatedCategory: params.relatedCategory,
    status: 'open',
    selected: true,
    isCustom: true,
  };
}

export function reorderQuestions(
  questions: ClarificationQuestion[],
  fromIndex: number,
  toIndex: number
): ClarificationQuestion[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= questions.length ||
    toIndex >= questions.length ||
    fromIndex === toIndex
  ) {
    return questions;
  }
  const next = [...questions];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next.map((q, idx) => ({ ...q, priority: idx + 1 }));
}

export function formatQuestionsForCopy(questions: ClarificationQuestion[]): string {
  return questions
    .map(
      (q, idx) =>
        `${idx + 1}. ${q.question}\n   Why it matters: ${q.whyItMatters}`
    )
    .join('\n\n');
}
