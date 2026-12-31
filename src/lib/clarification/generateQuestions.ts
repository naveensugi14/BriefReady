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
    question:
      'What exact launch date are you aiming for? (e.g., February 15, 2027 — plus any key dates like a soft launch or event)',
    whyItMatters: 'Sets a realistic schedule and prevents rushed or missed launch dates.',
  },
  project_objective: {
    score: 94,
    priorityLevel: 'critical',
    category: 'objective',
    question:
      'What is the main goal for this project? (e.g., take more online orders, book appointments, or showcase your services)',
    whyItMatters: 'Keeps layout, copy, and feature choices focused on what matters most to your business.',
  },
  pages_screens: {
    score: 90,
    priorityLevel: 'critical',
    category: 'pages_screens',
    question:
      'Which exact pages or screens do you need in the first version? (e.g., Home, About, Services, Menu, Contact)',
    whyItMatters: 'Defines the exact list of pages to design, build, and review before launch.',
  },
  features: {
    score: 92,
    priorityLevel: 'critical',
    category: 'feature',
    question:
      'Which must-have features or tools should be included at launch? (e.g., online order form, WhatsApp notifications, booking calendar, or payments)',
    whyItMatters: 'Prevents missing must-have functionality or surprise add-ons later.',
  },
  content: {
    score: 86,
    priorityLevel: 'critical',
    category: 'content',
    question:
      'Who will send the final text, photos, logo, and pricing — and by what date? (e.g., all files in one Google Drive folder by January 25, 2027)',
    whyItMatters: 'Waiting on text or photos is one of the most common causes of launch delays.',
  },
  definition_of_done: {
    score: 88,
    priorityLevel: 'critical',
    category: 'completion_criteria',
    question:
      'How will you confirm the site is ready to go live? (e.g., works on mobile and desktop, order form sends test alerts, and you approve the staging link)',
    whyItMatters: 'Gives both sides a clear finish line before final sign-off and launch.',
  },
  budget: {
    score: 78,
    priorityLevel: 'high',
    category: 'budget',
    question:
      'What budget range have you set aside for this project? (e.g., ₹40,000–₹50,000 or $2,000 fixed)',
    whyItMatters: 'Helps match the right approach and features to your budget from day one.',
  },
  responsibilities: {
    score: 74,
    priorityLevel: 'high',
    category: 'responsibility',
    question:
      'Who will handle the domain, hosting, and content vs. design, build, and go-live? (e.g., your team buys domain/hosting; we handle design, build, and launch)',
    whyItMatters: 'Avoids confusion about accounts, renewals, and launch-day tasks.',
  },
  target_users: {
    score: 72,
    priorityLevel: 'high',
    category: 'target_users',
    question:
      'Who are your main customers, and how will they mostly visit? (e.g., local customers aged 18–45 browsing on mobile phones)',
    whyItMatters: 'Guides mobile layout, navigation simplicity, and reading comfort.',
  },
  design_expectations: {
    score: 64,
    priorityLevel: 'medium',
    category: 'design',
    question:
      'What colors, fonts, layout style, or example sites do you like? (e.g., cream #FFF8F0 & brown #6F4E37, clean layout, 2–3 reference links)',
    whyItMatters: 'Turns general style words into clear visual choices before design begins.',
  },
};

function normalizeKey(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function buildSpecificQuestionForUnclear(req: RequirementItem): string {
  const shortDesc = req.description.replace(/\.$/, '');
  switch (req.category) {
    case 'timeline':
      return `What exact calendar date works best for "${shortDesc}"? (e.g., February 15, 2027)`;
    case 'budget':
      return `What specific budget range should we plan for "${shortDesc}"? (e.g., ₹40,000–₹50,000 or $2,000 fixed)`;
    case 'content':
      return `Who will share the final text and photos for "${shortDesc}" — and by when? (e.g., Google Drive folder by January 25, 2027)`;
    case 'design':
      return `What colors, fonts, layout, or example sites best show what you want for "${shortDesc}"? (e.g., #FFF8F0 cream, sans-serif, 2–3 links)`;
    case 'completion_criteria':
      return `What quick checks should we pass to confirm "${shortDesc}" is ready for your approval? (e.g., tested on mobile & desktop, form works)`;
    case 'responsibility':
      return `Who should take care of "${shortDesc}" — your team or ours?`;
    case 'feature':
    case 'deliverable':
    case 'pages_screens':
      return `Could you briefly describe how "${shortDesc}" should work for visitors? (e.g., key fields, actions, or connected apps)`;
    default:
      return `Could you share a bit more detail on "${shortDesc}" so we get it right on the first try?`;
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

  // Preserve custom questions when regenerating
  const preservedQuestions = existingQuestions.filter((q) => q.isCustom);
  const seenKeys = new Set(preservedQuestions.map((q) => normalizeKey(q.question)));

  const coveredChecklistIds = new Set(
    checklist.filter((c) => c.coverage === 'covered').map((c) => c.id)
  );
  const missingChecklistIds = new Set(
    checklist.filter((c) => c.coverage === 'missing').map((c) => c.id)
  );

  // 1. Invalid evidence claims
  for (const req of requirements) {
    if (req.evidenceStatus === 'invalid') {
      const q = `Just to double-check — should we include "${req.description.replace(/\.$/, '')}"? (Reply "Yes" with any details, or "No" to skip it.)`;
      candidates.push({
        score: 96,
        priorityLevel: 'critical',
        question: q,
        whyItMatters: 'Needs explicit client confirmation before adding to the draft brief.',
        relatedCategory: req.category,
        relatedRequirementId: req.id,
        dedupeKey: `invalid:${req.category}:${normalizeKey(req.description).slice(0, 32)}`,
      });
    }
  }

  // 3. Missing checklist items (skip generic design question when specific vague design words will be asked below)
  const hasUnresolvedDesignVague =
    !coveredChecklistIds.has('design_expectations') &&
    vagueTerms.some((f) => {
      const t = f.term.trim().toLowerCase();
      return (
        t.length > 0 &&
        !['asap', 'quick', 'quickly', 'soon', 'urgent', 'fast', 'immediately'].includes(t)
      );
    });

  for (const entry of checklist) {
    if (entry.coverage === 'missing') {
      if (entry.id === 'design_expectations' && hasUnresolvedDesignVague) continue;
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

  // 3b. Missing "deliverable" sub-category inside a partially covered "features" gate
  // (Gap Check keeps "features" partial until deliverables are confirmed or removed.)
  const hasMissingDeliverableSubcategory =
    !missingChecklistIds.has('features') &&
    requirements.some((r) => r.category === 'deliverable' && r.classification === 'missing') &&
    !requirements.some((r) => r.category === 'deliverable' && r.classification !== 'missing');
  if (hasMissingDeliverableSubcategory) {
    candidates.push({
      score: 89,
      priorityLevel: 'critical',
      question:
        'What exact handoff items do you expect at launch? (e.g., live website on your domain, admin login, design files, or a short setup guide)',
      whyItMatters: 'Confirms exactly what gets handed over at project completion.',
      relatedCategory: 'deliverable',
      dedupeKey: 'missing:deliverable',
    });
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
        ? `Just to confirm this note: "${req.enclosingSentence ?? req.sourceQuote ?? req.description}" — should we leave this out? (Yes / No)`
        : buildSpecificQuestionForUnclear(req);

      candidates.push({
        score: req.containsNegation ? 84 : isScopeOrTimeline ? 82 : 70,
        priorityLevel: req.containsNegation || isScopeOrTimeline ? 'high' : 'medium',
        question,
        whyItMatters: req.containsNegation
          ? 'Prevents accidentally building something the client asked to leave out.'
          : req.reason || 'Clarifies expectations before work starts.',
        relatedCategory: req.category,
        relatedRequirementId: req.id,
        dedupeKey: `unclear:${req.category}:${normalizeKey(req.description).slice(0, 32)}`,
      });
    }
  }

  // 5. Vague expressions — group design words & timeline words so clients get ONE clear question each
  // Skip terms already covered by a specific unclear requirement question queued above.
  const unclearDesignText = candidates
    .filter((c) => c.dedupeKey.startsWith('unclear:design:'))
    .map((c) => c.question.toLowerCase())
    .join(' ');
  const unclearTimelineText = candidates
    .filter(
      (c) =>
        c.dedupeKey.startsWith('unclear:') &&
        (c.relatedCategory === 'timeline' ||
          /\b(?:asap|urgent|soon|immediately|quickly)\b/i.test(c.question))
    )
    .map((c) => c.question.toLowerCase())
    .join(' ');

  const hasWordBoundary = (haystack: string, term: string): boolean => {
    if (!haystack) return false;
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(haystack);
  };

  const timelineVagueTerms: string[] = [];
  const designVagueTerms: string[] = [];
  const seenVague = new Set<string>();

  for (const finding of vagueTerms) {
    const termLower = finding.term.trim().toLowerCase();
    if (!termLower || seenVague.has(termLower)) continue;
    seenVague.add(termLower);

    const isTimelineVague = ['asap', 'quick', 'quickly', 'soon', 'urgent', 'fast', 'immediately'].includes(
      termLower
    );
    if (isTimelineVague) {
      if (
        !missingChecklistIds.has('deadline') &&
        !coveredChecklistIds.has('deadline') &&
        !hasWordBoundary(unclearTimelineText, termLower)
      ) {
        timelineVagueTerms.push(finding.term.trim());
      }
    } else if (
      !coveredChecklistIds.has('design_expectations') &&
      !hasWordBoundary(unclearDesignText, termLower)
    ) {
      designVagueTerms.push(finding.term.trim());
    }
  }

  if (timelineVagueTerms.length > 0) {
    const quoted = timelineVagueTerms.map((t) => `"${t}"`).join(', ');
    candidates.push({
      score: 85,
      priorityLevel: 'high',
      question: `When you mention ${quoted}, what exact target date do you need it live by? (e.g., February 15, 2027)`,
      whyItMatters: 'Replaces vague urgency words with a concrete date everyone can plan around.',
      relatedCategory: 'timeline',
      dedupeKey: 'vague:timeline-group',
    });
  }

  if (designVagueTerms.length > 0) {
    const quoted = designVagueTerms.map((t) => `"${t}"`).join(', ');
    candidates.push({
      score: 62,
      priorityLevel: 'medium',
      question: `When you describe the look as ${quoted}, what exact style should we aim for? (e.g., colors like #FFF8F0 & #6F4E37, font style, layout, or 2–3 example links)`,
      whyItMatters: 'Translates subjective style words into clear visual choices before design begins.',
      relatedCategory: 'design',
      dedupeKey: 'vague:design-group',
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
  const numbered = questions
    .map((q, idx) => `${idx + 1}. ${q.question}`)
    .join('\n\n');

  return [
    'Hi! Thanks for sharing your project details. Could you reply with quick answers to these items so we can confirm everything and get started?',
    numbered,
    "Thanks! Once you reply, I'll update the project brief and share the revised draft for your review.",
  ].join('\n\n');
}
