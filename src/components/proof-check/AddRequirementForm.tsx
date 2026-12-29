import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import type {
  RequirementDraftInput,
  RequirementUpdateOutcome,
} from '@/lib/brief-generator/generateBrief';
import {
  REQUIREMENT_CATEGORY_LABELS,
  REQUIREMENT_CATEGORY_OPTIONS,
  type RequirementCategory,
  type RequirementClassification,
} from '@/types/brief';

interface AddRequirementFormProps {
  onAdd: (draft: RequirementDraftInput) => RequirementUpdateOutcome;
  onCancel: () => void;
}

export function AddRequirementForm({ onAdd, onCancel }: AddRequirementFormProps) {
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<RequirementCategory>('feature');
  const [classification, setClassification] = useState<RequirementClassification>('unclear');
  const [sourceQuote, setSourceQuote] = useState('');
  const [userNote, setUserNote] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!description.trim()) {
      setFeedback('Enter a requirement description before adding.');
      return;
    }

    const outcome = onAdd({
      description,
      category,
      classification,
      sourceQuote: classification === 'missing' ? null : sourceQuote || null,
      userNote,
    });

    if (outcome.blockedConfirmation) {
      setFeedback(
        outcome.feedback ??
          'Saved as Unclear — manual requirements cannot automatically start as Confirmed.'
      );
      return;
    }

    onCancel();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold text-slate-900">Add Requirement Manually</h3>
          <p className="text-[11px] text-slate-500">
            Manually added items are labelled “Manual” and start as Unclear until verified.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close add requirement form"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-white hover:text-slate-900"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-slate-700">Description</label>
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={2}
          placeholder="Describe the requirement clearly..."
          className="mt-1 block w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-[11px] font-semibold text-slate-700">Category</label>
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
            Initial Classification
          </label>
          <select
            value={classification}
            onChange={(event) =>
              setClassification(event.target.value as RequirementClassification)
            }
            className="mt-1 block w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          >
            <option value="unclear">Unclear (recommended)</option>
            <option value="missing">Missing</option>
          </select>
        </div>
      </div>

      {classification !== 'missing' ? (
        <div>
          <label className="block text-[11px] font-semibold text-slate-700">
            Supporting Quotation (optional)
          </label>
          <input
            type="text"
            value={sourceQuote}
            onChange={(event) => setSourceQuote(event.target.value)}
            placeholder="Exact phrase from the original request, if available..."
            className="mt-1 block w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          />
        </div>
      ) : null}

      <div>
        <label className="block text-[11px] font-semibold text-slate-700">Note (optional)</label>
        <input
          type="text"
          value={userNote}
          onChange={(event) => setUserNote(event.target.value)}
          placeholder="Context or follow-up reminder..."
          className="mt-1 block w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        />
      </div>

      {feedback ? (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
          {feedback}
        </div>
      ) : null}

      <div className="flex items-center justify-end gap-2">
        <PrimaryButton variant="secondary" size="sm" onClick={onCancel}>
          Cancel
        </PrimaryButton>
        <PrimaryButton
          type="submit"
          variant="primary"
          size="sm"
          leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Add Requirement
        </PrimaryButton>
      </div>
    </form>
  );
}
