import { useState } from 'react';
import {
  AlertTriangle,
  LocateFixed,
  Pencil,
  Quote,
  ShieldAlert,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { RequirementDraftInput, RequirementUpdateOutcome } from '@/lib/brief-generator/generateBrief';
import {
  REQUIREMENT_CATEGORY_LABELS,
  REQUIREMENT_CATEGORY_OPTIONS,
  type EvidenceStatus,
  type RequirementCategory,
  type RequirementClassification,
  type RequirementItem,
} from '@/types/brief';

interface RequirementCardProps {
  requirement: RequirementItem;
  isHighlighted?: boolean;
  onLocateQuote?: (requirement: RequirementItem) => void;
  editable?: boolean;
  onSaveEdit?: (id: string, draft: RequirementDraftInput) => RequirementUpdateOutcome;
  onDelete?: (id: string) => void;
}

const BORDER_ACCENT: Record<RequirementItem['classification'], string> = {
  confirmed: 'border-l-emerald-500',
  unclear: 'border-l-amber-500',
  missing: 'border-l-rose-500',
};

function resolveEvidenceStatus(requirement: RequirementItem): EvidenceStatus {
  if (requirement.evidenceStatus) {
    return requirement.evidenceStatus;
  }
  if (requirement.proofStatus === 'verified') return 'verified';
  if (requirement.proofStatus === 'needs_review') return 'needs_review';
  if (requirement.proofStatus === 'unverified') return 'invalid';
  return 'missing_evidence';
}

export function RequirementCard({
  requirement,
  isHighlighted = false,
  onLocateQuote,
  editable = false,
  onSaveEdit,
  onDelete,
}: RequirementCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [description, setDescription] = useState(requirement.description);
  const [category, setCategory] = useState<RequirementCategory>(requirement.category);
  const [classification, setClassification] = useState<RequirementClassification>(
    requirement.classification
  );
  const [sourceQuote, setSourceQuote] = useState(requirement.sourceQuote ?? '');
  const [userNote, setUserNote] = useState(requirement.userNote ?? '');
  const [editFeedback, setEditFeedback] = useState<string | null>(null);

  const evidenceStatus = resolveEvidenceStatus(requirement);
  const occurrenceCount = requirement.occurrences?.length ?? 0;
  const canLocate = Boolean(onLocateQuote && occurrenceCount > 0);
  const originLabel =
    requirement.origin === 'manual'
      ? 'Manual'
      : requirement.origin === 'sample'
        ? 'Sample'
        : 'AI Extracted';

  const startEditing = () => {
    setDescription(requirement.description);
    setCategory(requirement.category);
    setClassification(requirement.classification);
    setSourceQuote(requirement.sourceQuote ?? '');
    setUserNote(requirement.userNote ?? '');
    setEditFeedback(null);
    setIsEditing(true);
    setConfirmDelete(false);
  };

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    if (!onSaveEdit || !description.trim()) {
      setEditFeedback('Requirement description cannot be empty.');
      return;
    }

    const outcome = onSaveEdit(requirement.id, {
      description,
      category,
      classification,
      sourceQuote: classification === 'missing' ? null : sourceQuote || null,
      userNote,
    });

    if (outcome.blockedConfirmation) {
      setClassification(outcome.item.classification);
      setEditFeedback(
        outcome.feedback ??
          'Unsupported evidence prevented marking this requirement as Confirmed.'
      );
      return;
    }

    setEditFeedback(null);
    setIsEditing(false);
  };

  return (
    <article
      className={`rounded-xl border border-l-[3px] bg-white p-4 shadow-xs transition-colors ${
        BORDER_ACCENT[requirement.classification]
      } ${isHighlighted ? 'border-amber-400 ring-2 ring-amber-200' : 'border-slate-200'}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={requirement.classification} />
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
            {REQUIREMENT_CATEGORY_LABELS[requirement.category]}
          </span>
          <span
            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${
              requirement.origin === 'manual'
                ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                : 'border-slate-200 bg-white text-slate-500'
            }`}
          >
            {originLabel}
          </span>
          {requirement.containsNegation ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
              <ShieldAlert className="h-3 w-3" aria-hidden="true" />
              Negation flagged
            </span>
          ) : null}
          {requirement.isContradictory ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              Contradiction
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <StatusBadge status={evidenceStatus} />
          {editable && !isEditing ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={startEditing}
                aria-label="Edit requirement"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              {confirmDelete ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onDelete?.(requirement.id)}
                    className="rounded-md bg-rose-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-rose-700"
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label="Delete requirement"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          ) : null}
        </div>
      </div>

      {isEditing ? (
        <form onSubmit={handleSave} className="mt-3 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700">
              Description
            </label>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={2}
              className="mt-1 block w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">
                Category
              </label>
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value as RequirementCategory)}
                className="mt-1 block w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              >
                {REQUIREMENT_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {REQUIREMENT_CATEGORY_LABELS[opt]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700">
                Classification
              </label>
              <select
                value={classification}
                onChange={(event) =>
                  setClassification(event.target.value as RequirementClassification)
                }
                className="mt-1 block w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              >
                <option value="confirmed">Confirmed (requires verified quote)</option>
                <option value="unclear">Unclear</option>
                <option value="missing">Missing</option>
              </select>
            </div>
          </div>

          {classification !== 'missing' ? (
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">
                Supporting Quotation (exact text from original request)
              </label>
              <textarea
                value={sourceQuote}
                onChange={(event) => setSourceQuote(event.target.value)}
                rows={2}
                placeholder="Paste the exact supporting quote from the original client request..."
                className="mt-1 block w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
          ) : null}

          <div>
            <label className="block text-[11px] font-semibold text-slate-700">
              Reviewer Note (optional)
            </label>
            <input
              type="text"
              value={userNote}
              onChange={(event) => setUserNote(event.target.value)}
              placeholder="Add clarification note or decision context..."
              className="mt-1 block w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>

          {editFeedback ? (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-900">
              {editFeedback}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setIsEditing(false);
                setEditFeedback(null);
              }}
              className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
            >
              Save &amp; Verify
            </button>
          </div>
        </form>
      ) : (
        <>
          <p className="mt-2.5 text-sm font-medium leading-snug text-slate-900">
            {requirement.description}
          </p>

          {requirement.classification === 'missing' ? (
            <p className="mt-3 rounded-lg border border-dashed border-rose-200 bg-rose-50/50 px-3 py-2 text-xs text-rose-700">
              Not stated in original request
            </p>
          ) : requirement.sourceQuote ? (
            <div className="mt-3 space-y-2">
              <div
                role={canLocate ? 'button' : undefined}
                tabIndex={canLocate ? 0 : undefined}
                onClick={canLocate ? () => onLocateQuote?.(requirement) : undefined}
                onKeyDown={
                  canLocate
                    ? (event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          onLocateQuote?.(requirement);
                        }
                      }
                    : undefined
                }
                className={`flex gap-2 rounded-lg border px-3 py-2.5 text-xs leading-relaxed ${
                  evidenceStatus === 'invalid'
                    ? 'border-rose-200 bg-rose-50/70 text-rose-900'
                    : canLocate
                      ? 'cursor-pointer border-slate-200 bg-slate-50 text-slate-700 hover:border-amber-300 hover:bg-amber-50/50'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                <Quote
                  className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                    evidenceStatus === 'invalid' ? 'text-rose-400' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">“{requirement.sourceQuote}”</span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-500">
                  Source:{' '}
                  <span className="font-medium text-slate-700">
                    {requirement.sourceLabel ?? 'Original Client Request'}
                  </span>
                  {occurrenceCount > 1 ? (
                    <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 tabular-nums">
                      {occurrenceCount} occurrences
                    </span>
                  ) : null}
                </span>

                {canLocate ? (
                  <button
                    type="button"
                    onClick={() => onLocateQuote?.(requirement)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 font-medium text-slate-700 transition-colors hover:border-amber-300 hover:bg-amber-50 hover:text-amber-900"
                  >
                    <LocateFixed className="h-3 w-3" aria-hidden="true" />
                    {isHighlighted ? 'Highlighted in source' : 'Locate in source'}
                  </button>
                ) : null}
              </div>
            </div>
          ) : (
            <p className="mt-3 rounded-lg border border-dashed border-amber-200 bg-amber-50/60 px-3 py-2 text-xs text-amber-800">
              No supporting quotation attached — manual review required.
            </p>
          )}

          {evidenceStatus === 'invalid' && requirement.invalidReason ? (
            <div className="mt-2.5 flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] leading-relaxed text-rose-900">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" aria-hidden="true" />
              <p>
                <span className="font-semibold">Verification failed (manual review required): </span>
                {requirement.invalidReason}
              </p>
            </div>
          ) : null}

          {requirement.negationWarning ? (
            <div className="mt-2.5 space-y-1 rounded-md border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] leading-relaxed text-amber-950">
              <p>
                <span className="font-semibold">Negation warning: </span>
                {requirement.negationWarning}
              </p>
              {requirement.enclosingSentence &&
              requirement.enclosingSentence !== requirement.sourceQuote ? (
                <p className="border-t border-amber-200/70 pt-1 text-amber-900">
                  <span className="font-medium">Full sentence: </span>“{requirement.enclosingSentence}”
                </p>
              ) : null}
            </div>
          ) : requirement.validationNote && evidenceStatus !== 'invalid' ? (
            <p className="mt-2.5 rounded-md border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] leading-relaxed text-amber-900">
              <span className="font-semibold">Note: </span>
              {requirement.validationNote}
            </p>
          ) : null}

          {requirement.userNote ? (
            <p className="mt-2.5 flex items-start gap-1.5 rounded-md border border-indigo-200 bg-indigo-50/60 px-3 py-2 text-[11px] leading-relaxed text-indigo-950">
              <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" aria-hidden="true" />
              <span>
                <span className="font-semibold">Reviewer note: </span>
                {requirement.userNote}
              </span>
            </p>
          ) : null}

          <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
            <span className="font-medium text-slate-700">Reason: </span>
            {requirement.reason}
          </p>
        </>
      )}
    </article>
  );
}
