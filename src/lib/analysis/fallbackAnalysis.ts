import { GAP_CHECKLIST_ITEMS } from '../../types/brief.js';
import type {
  AnalysisResult,
  GapChecklistCategoryId,
  GapChecklistEntry,
  RequirementCategory,
  RequirementItem,
  VagueTermFinding,
} from '../../types/brief.js';
import { maskPii } from '../privacy/maskPii.js';
import { detectNegation } from '../validation/validateAnalysis.js';

interface VagueTermRule {
  term: string;
  pattern: RegExp;
  clarificationNeeded: string;
}

const VAGUE_TERM_RULES: VagueTermRule[] = [
  {
    term: 'modern',
    pattern: /\bmodern\b/i,
    clarificationNeeded:
      'Ask for 2–3 reference sites or concrete visual style guidelines rather than assuming a layout aesthetic.',
  },
  {
    term: 'simple',
    pattern: /\bsimple\b/i,
    clarificationNeeded:
      'Clarify whether "simple" refers to minimal page count, fewer features, visual restraint, or a low budget.',
  },
  {
    term: 'user-friendly',
    pattern: /\buser[- ]friendly\b/i,
    clarificationNeeded:
      'Specify target user roles, devices, accessibility expectations, and key tasks that must be effortless.',
  },
  {
    term: 'professional',
    pattern: /\bprofessional\b/i,
    clarificationNeeded:
      'Confirm brand tone, typography/colour preferences, and industry benchmarks.',
  },
  {
    term: 'fast',
    pattern: /\bfast\b/i,
    clarificationNeeded:
      'Clarify whether this means quick delivery turnaround or measurable page-load performance targets.',
  },
  {
    term: 'secure',
    pattern: /\bsecure\b/i,
    clarificationNeeded:
      'Ask which specific security controls, authentication requirements, or compliance standards apply.',
  },
  {
    term: 'ASAP',
    pattern: /\basap\b/i,
    clarificationNeeded:
      'Replace "ASAP" with a concrete target launch date and any hard external milestones.',
  },
  {
    term: 'easy to use',
    pattern: /\beasy to use\b/i,
    clarificationNeeded:
      'Identify the core user workflows and acceptance checks that define ease of use.',
  },
  {
    term: 'clean',
    pattern: /\bclean\b/i,
    clarificationNeeded:
      'Confirm visual density, whitespace preferences, and examples of interfaces the client considers clean.',
  },
  {
    term: 'intuitive',
    pattern: /\bintuitive\b/i,
    clarificationNeeded:
      'Clarify key navigation paths and whether user testing or onboarding hints are expected.',
  },
  {
    term: 'quick',
    pattern: /\bquick\b/i,
    clarificationNeeded:
      'Clarify whether "quick" describes timeline urgency or fast runtime interaction.',
  },
  {
    term: 'flexible',
    pattern: /\bflexible\b/i,
    clarificationNeeded:
      'Specify exactly which parts need to change (scope, deadline, editing controls, or architecture).',
  },
];

interface CategorySignalRule {
  checklistId: GapChecklistCategoryId;
  category: RequirementCategory;
  label: string;
  pattern: RegExp;
  missingReason: string;
  partialReason: string;
}

const CATEGORY_SIGNAL_RULES: CategorySignalRule[] = [
  {
    checklistId: 'project_objective',
    category: 'objective',
    label: 'Project objective',
    pattern: /\b(need|build|create|redesign|launch|goal|so that|help|website|app|portal|platform|store)\b/i,
    missingReason: 'No clear project objective or business goal was detected.',
    partialReason: 'Goal wording was detected by keyword rules; confirm the exact outcome manually.',
  },
  {
    checklistId: 'target_users',
    category: 'target_users',
    label: 'Target users',
    pattern: /\b(users?|customers?|patients?|clients?|teams?|staff|cafes?|students?|members?|visitors?|audience)\b/i,
    missingReason: 'Target users or audience are not clearly identified.',
    partialReason: 'Audience reference found; verify exact user roles and needs.',
  },
  {
    checklistId: 'pages_screens',
    category: 'pages_screens',
    label: 'Pages/screens',
    pattern: /\b(pages?|screens?|views?|home|about|services?|team|contact|dashboard|login|checkout|pricing|landing)\b/i,
    missingReason: 'Required pages or screens are not specified.',
    partialReason: 'Page or screen reference found; confirm the complete sitemap.',
  },
  {
    checklistId: 'features',
    category: 'feature',
    label: 'Features',
    pattern: /\b(book(?:ing)?|form|search|filter|login|auth|import|export|email|alert|payment|cart|chat|cms|admin|analytics|integration|api)\b/i,
    missingReason: 'Specific features or functional workflows are not listed.',
    partialReason: 'Feature keyword matched; clarify detailed behaviour and edge cases.',
  },
  {
    checklistId: 'content',
    category: 'content',
    label: 'Content',
    pattern: /\b(copy|content|text|logo|photos?|images?|videos?|bios?|catalogue|catalog|sku|assets?)\b/i,
    missingReason: 'Content ownership (copy, images, assets) is not stated.',
    partialReason: 'Content mention found; confirm who supplies final assets and by when.',
  },
  {
    checklistId: 'design_expectations',
    category: 'design',
    label: 'Design expectations',
    pattern: /\b(modern|simple|clean|minimal|brand|colou?rs?|style|look|feel|theme|ui|ux|design|mobile|responsive|accessible)\b/i,
    missingReason: 'Design direction and brand expectations are not stated.',
    partialReason: 'Design wording matched; confirm concrete references and device priorities.',
  },
  {
    checklistId: 'deadline',
    category: 'timeline',
    label: 'Deadline',
    pattern:
      /\b(deadline|asap|launch|by\s+(?:end\s+of|next|this|tomorrow|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|q[1-4]|week|month|january|february|march|april|may|june|july|august|september|october|november|december|\d{1,2}\/\d{1,2}|timeline|urgent|soon)\b/i,
    missingReason: 'No deadline or target timeline was detected in the request.',
    partialReason: 'Timing phrase matched; confirm an exact calendar deadline.',
  },
  {
    checklistId: 'budget',
    category: 'budget',
    label: 'Budget',
    pattern: /(\$|£|€|₹|\busd\b|\bgbp\b|\beur\b|\binr\b|\bbudget\b|\bcost\b|\bprice\b|\bfee\b|\bquote\b)/i,
    missingReason: 'No budget range or commercial constraint was detected.',
    partialReason: 'Budget wording matched; confirm approved range and billing model.',
  },
  {
    checklistId: 'responsibilities',
    category: 'responsibility',
    label: 'Responsibilities',
    pattern: /\b(we(?:'ll| will| already have)|our side|provide|supply|client|hosting|domain|maintenance|manage|own)\b/i,
    missingReason: 'Responsibilities (hosting, domain, content supply, maintenance) are not assigned.',
    partialReason: 'Possible responsibility reference found; confirm owner for each task.',
  },
  {
    checklistId: 'definition_of_done',
    category: 'completion_criteria',
    label: 'Definition of done',
    pattern: /\b(done|complete|sign[- ]?off|accept(?:ance)?|uat|test(?:ed|ing)|criteria|deliverable|ready to launch)\b/i,
    missingReason: 'Definition of done and launch acceptance criteria are not stated.',
    partialReason: 'Possible completion criteria reference found; agree on explicit sign-off checks.',
  },
];

function splitIntoSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function findSentenceContaining(sentences: string[], pattern: RegExp): string | null {
  return sentences.find((sentence) => pattern.test(sentence)) ?? null;
}

export function detectVagueTermsRuleBased(text: string): VagueTermFinding[] {
  const sentences = splitIntoSentences(text);
  const findings: VagueTermFinding[] = [];

  for (const rule of VAGUE_TERM_RULES) {
    const match = findSentenceContaining(sentences, rule.pattern);
    if (match) {
      findings.push({
        term: rule.term,
        quote: match,
        clarificationNeeded: rule.clarificationNeeded,
      });
    }
  }

  return findings;
}

function detectBasicContradictions(text: string): string[] {
  const notes: string[] = [];
  if (/\bno login\b|\bwithout (?:any )?(?:login|accounts?)\b/i.test(text) && /\b(user accounts?|customer login|dashboard for each user|saved orders?)\b/i.test(text)) {
    notes.push('Request may contradict itself regarding user accounts or login requirements.');
  }
  if (/\bstatic (?:site|website|page)\b/i.test(text) && /\b(booking system|database|payments?|checkout|login|admin panel)\b/i.test(text)) {
    notes.push('Request mentions both a static site and dynamic functionality.');
  }
  if (/\basap\b|\burgent\b/i.test(text) && /\bno rush\b|\bflexible deadline\b|\bwhenever\b/i.test(text)) {
    notes.push('Request contains conflicting urgency/timeline phrases.');
  }
  if (/\bbudget\b/i.test(text) && /\bno budget\b|\bfree\b/i.test(text)) {
    notes.push('Request contains potentially conflicting budget statements.');
  }
  return notes;
}

export function buildRuleBasedFallbackAnalysis(
  originalRequest: string,
  failureReason?: string
): AnalysisResult {
  const { redactions } = maskPii(originalRequest);
  const sentences = splitIntoSentences(originalRequest);
  const vagueTerms = detectVagueTermsRuleBased(originalRequest);
  const contradictions = detectBasicContradictions(originalRequest);

  const requirements: RequirementItem[] = [];
  const checklist: GapChecklistEntry[] = [];
  let negationFlaggedCount = 0;

  for (const rule of CATEGORY_SIGNAL_RULES) {
    const matchedSentence = findSentenceContaining(sentences, rule.pattern);

    if (matchedSentence) {
      const hasNegation = detectNegation(matchedSentence);
      if (hasNegation) {
        negationFlaggedCount += 1;
      }

      // CRITICAL: Rule-based fallback NEVER marks requirements as Confirmed.
      requirements.push({
        id: `fb-${rule.checklistId}`,
        description: `Potential ${rule.label.toLowerCase()} detail detected (needs manual verification).`,
        classification: 'unclear',
        sourceQuote: matchedSentence,
        reason: `${rule.partialReason} (Rule-based keyword detection only — AI analysis unavailable.)`,
        category: rule.category,
        proofStatus: 'needs_review',
        containsNegation: hasNegation || undefined,
        validationNote: hasNegation
          ? 'Negation detected in matched sentence — review carefully.'
          : 'Generated by rule-based fallback. Confirm meaning manually before treating as agreed scope.',
      });

      checklist.push({
        id: rule.checklistId,
        label: rule.label,
        coverage: 'partial',
        summary: 'Related wording detected by keyword rules — confirm specifics manually.',
      });
    } else {
      requirements.push({
        id: `fb-${rule.checklistId}`,
        description: `${rule.label} is not clearly specified in the request.`,
        classification: 'missing',
        sourceQuote: null,
        reason: rule.missingReason,
        category: rule.category,
        proofStatus: 'not_applicable',
      });

      checklist.push({
        id: rule.checklistId,
        label: rule.label,
        coverage: 'missing',
        summary: 'No matching keywords found — verify whether this information is missing.',
      });
    }
  }

  // Ensure checklist order matches GAP_CHECKLIST_ITEMS
  const orderedChecklist = GAP_CHECKLIST_ITEMS.map(
    (def) =>
      checklist.find((entry) => entry.id === def.id) ?? {
        id: def.id,
        label: def.label,
        coverage: 'missing' as const,
        summary: 'Not detected.',
      }
  );

  const warnings: string[] = [
    'Rule-based fallback mode is active because Gemini AI analysis was unavailable.',
    'Fallback detections never mark requirements as Confirmed without human review.',
    ...contradictions,
  ];

  if (failureReason) {
    warnings.unshift(`AI service notice: ${failureReason}`);
  }

  if (negationFlaggedCount > 0) {
    warnings.push(
      `${negationFlaggedCount} matched sentence${negationFlaggedCount === 1 ? ' contains' : 's contain'} negation words — double-check exclusions.`
    );
  }

  const firstSentence = sentences[0] ?? 'Client Project Request';
  const shortTitle =
    firstSentence.length > 64 ? `${firstSentence.slice(0, 61).trimEnd()}…` : firstSentence;

  return {
    source: 'fallback',
    projectTitle: shortTitle,
    summary:
      'Generated using deterministic keyword rules while Gemini AI analysis was unavailable. No requirements have been marked Confirmed.',
    originalRequest,
    requirements,
    vagueTerms,
    checklist: orderedChecklist,
    warnings,
    meta: {
      redactions,
      rejectedQuotesCount: 0,
      negationFlaggedCount,
      contradictionCount: contradictions.length,
    },
    analysedAt: new Date().toISOString(),
  };
}
