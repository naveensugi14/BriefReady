import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  HelpCircle,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { formatQuestionsForCopy } from '@/lib/clarification/generateQuestions';
import { copyTextToClipboard } from '@/lib/clipboard';
import {
  REQUIREMENT_CATEGORY_LABELS,
  REQUIREMENT_CATEGORY_OPTIONS,
  type ClarificationQuestion,
  type QuestionPriorityLevel,
  type RequirementCategory,
} from '@/types/brief';

interface ClarificationPanelProps {
  questions: ClarificationQuestion[];
  onGenerate: () => void;
  onAddCustom: (params: {
    question: string;
    whyItMatters: string;
    relatedCategory: RequirementCategory;
    priorityLevel: QuestionPriorityLevel;
  }) => void;
  onUpdate: (id: string, patch: Partial<ClarificationQuestion>) => void;
  onDelete: (id: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
}

const PRIORITY_STYLES: Record<QuestionPriorityLevel, string> = {
  critical: 'border-rose-200 bg-rose-50 text-rose-700',
  high: 'border-amber-200 bg-amber-50 text-amber-800',
  medium: 'border-slate-200 bg-slate-100 text-slate-600',
};

export function ClarificationPanel({
  questions,
  onGenerate,
  onAddCustom,
  onUpdate,
  onDelete,
  onReorder,
}: ClarificationPanelProps) {
  const [showAll, setShowAll] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editReason, setEditReason] = useState('');
  const [customText, setCustomText] = useState('');
  const [customReason, setCustomReason] = useState('');
  const [customCategory, setCustomCategory] = useState<RequirementCategory>('feature');
  const [customPriority, setCustomPriority] = useState<QuestionPriorityLevel>('high');
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  const visibleQuestions = showAll ? questions : questions.slice(0, 5);
  const selectedQuestions = questions.filter((q) => q.selected);

  const flashCopy = (label: string) => {
    setCopyFeedback(label);
    window.setTimeout(() => setCopyFeedback(null), 2000);
  };

  const handleCopyList = async (items: ClarificationQuestion[], label: string) => {
    if (items.length === 0) return;
    const ok = await copyTextToClipboard(formatQuestionsForCopy(items));
    flashCopy(ok ? label : 'Copy failed');
  };

  const handleAddSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!customText.trim()) return;
    onAddCustom({
      question: customText,
      whyItMatters: customReason,
      relatedCategory: customCategory,
      priorityLevel: customPriority,
    });
    setCustomText('');
    setCustomReason('');
    setShowAddForm(false);
  };

  const startEdit = (q: ClarificationQuestion) => {
    setEditingId(q.id);
    setEditText(q.question);
    setEditReason(q.whyItMatters);
  };

  const saveEdit = (id: string) => {
    if (!editText.trim()) return;
    onUpdate(id, { question: editText.trim(), whyItMatters: editReason.trim() });
    setEditingId(null);
  };

  return (
    <section
      aria-label="Clarification questions"
      className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <HelpCircle className="h-4 w-4 text-slate-500" aria-hidden="true" />
            Clarification Questions
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 tabular-nums">
              {questions.filter((q) => q.status !== 'answered').length} open
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Ranked by blocker impact, scope risk, and timeline risk. Showing top{' '}
            {Math.min(5, questions.length)} by default.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <PrimaryButton
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={onGenerate}
          >
            {questions.length > 0 ? 'Regenerate' : 'Generate Questions'}
          </PrimaryButton>
          <PrimaryButton
            variant="secondary"
            size="sm"
            leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={() => setShowAddForm((prev) => !prev)}
          >
            Add
          </PrimaryButton>
          {questions.length > 0 ? (
            <PrimaryButton
              variant="primary"
              size="sm"
              leftIcon={
                copyFeedback ? (
                  <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )
              }
              onClick={() =>
                void handleCopyList(
                  selectedQuestions.length > 0 ? selectedQuestions : questions.slice(0, 5),
                  selectedQuestions.length > 0
                    ? `Copied ${selectedQuestions.length}`
                    : 'Copied top 5'
                )
              }
            >
              {copyFeedback ??
                (selectedQuestions.length > 0
                  ? `Copy Selected (${selectedQuestions.length})`
                  : 'Copy Top 5')}
            </PrimaryButton>
          ) : null}
        </div>
      </div>

      {showAddForm ? (
        <form
          onSubmit={handleAddSubmit}
          className="mt-4 space-y-2.5 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3.5"
        >
          <p className="text-xs font-semibold text-slate-800">Add Custom Question</p>
          <textarea
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            rows={2}
            placeholder="Write a specific question for the client..."
            className="block w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          />
          <input
            type="text"
            value={customReason}
            onChange={(e) => setCustomReason(e.target.value)}
            placeholder="Why this question matters..."
            className="block w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value as RequirementCategory)}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800"
              >
                {REQUIREMENT_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {REQUIREMENT_CATEGORY_LABELS[opt]}
                  </option>
                ))}
              </select>
              <select
                value={customPriority}
                onChange={(e) => setCustomPriority(e.target.value as QuestionPriorityLevel)}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800"
              >
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
              </select>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800"
              >
                Save Question
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {questions.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-center">
          <p className="text-xs font-medium text-slate-700">No clarification questions yet</p>
          <p className="mt-1 text-[11px] text-slate-500">
            Click <strong>Generate Questions</strong> to rank specific questions from missing
            checklist items, unclear requirements, vague terms, and contradictions.
          </p>
        </div>
      ) : (
        <ol className="mt-4 space-y-2.5">
          {visibleQuestions.map((item, visibleIdx) => {
            const actualIndex = questions.findIndex((q) => q.id === item.id);
            const isAnswered = item.status === 'answered';
            const level = item.priorityLevel ?? 'high';
            const isEditing = editingId === item.id;

            return (
              <li
                key={item.id}
                className={`rounded-lg border p-3 transition-colors ${
                  isAnswered
                    ? 'border-emerald-200 bg-emerald-50/40'
                    : 'border-slate-200 bg-slate-50/60'
                }`}
              >
                {isEditing ? (
                  <div className="space-y-2">
                    <textarea
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      rows={2}
                      className="block w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                    />
                    <input
                      type="text"
                      value={editReason}
                      onChange={(e) => setEditReason(e.target.value)}
                      className="block w-full rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEdit(item.id)}
                        className="rounded bg-slate-900 px-2 py-1 text-[11px] font-medium text-white"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={Boolean(item.selected)}
                          onChange={(e) =>
                            onUpdate(item.id, { selected: e.target.checked })
                          }
                          aria-label={`Select question ${visibleIdx + 1}`}
                          className="mt-1 h-3.5 w-3.5 rounded border-slate-300 text-slate-900"
                        />
                        <div className="min-w-0">
                          <div className="mb-1 flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-slate-900 px-1 text-[10px] font-semibold text-white tabular-nums">
                              {actualIndex + 1}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold capitalize ${PRIORITY_STYLES[level]}`}
                            >
                              {level}
                            </span>
                            <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 border border-slate-200">
                              {REQUIREMENT_CATEGORY_LABELS[item.relatedCategory]}
                            </span>
                            {isAnswered ? (
                              <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                                <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
                                Answered
                              </span>
                            ) : null}
                            {item.isCustom ? (
                              <span className="rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700">
                                Custom
                              </span>
                            ) : null}
                          </div>
                          <p
                            className={`text-xs font-medium leading-snug ${
                              isAnswered ? 'text-slate-600 line-through' : 'text-slate-900'
                            }`}
                          >
                            {item.question}
                          </p>
                          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                            <span className="font-medium text-slate-600">Why it matters: </span>
                            {item.whyItMatters}
                          </p>
                          {item.answerSummary ? (
                            <p className="mt-1 rounded border border-emerald-200 bg-white px-2 py-1 text-[11px] text-emerald-900">
                              <span className="font-semibold">
                                Answer ({item.answeredSourceLabel ?? 'Manual'}):{' '}
                              </span>
                              {item.answerSummary}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-1 border-t border-slate-200/70 pt-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate(item.id, {
                            status: isAnswered ? 'open' : 'answered',
                          })
                        }
                        className="rounded px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-white hover:text-slate-900"
                      >
                        {isAnswered ? 'Reopen' : 'Mark Answered'}
                      </button>
                      <button
                        type="button"
                        disabled={actualIndex === 0}
                        aria-label="Move question up"
                        onClick={() => onReorder(actualIndex, actualIndex - 1)}
                        className="rounded p-1 text-slate-500 hover:bg-white hover:text-slate-900 disabled:opacity-30"
                      >
                        <ArrowUp className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={actualIndex === questions.length - 1}
                        aria-label="Move question down"
                        onClick={() => onReorder(actualIndex, actualIndex + 1)}
                        className="rounded p-1 text-slate-500 hover:bg-white hover:text-slate-900 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="Copy question"
                        onClick={() => void handleCopyList([item], 'Copied 1')}
                        className="rounded p-1 text-slate-500 hover:bg-white hover:text-slate-900"
                      >
                        <Copy className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="Edit question"
                        onClick={() => startEdit(item)}
                        className="rounded p-1 text-slate-500 hover:bg-white hover:text-slate-900"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete question"
                        onClick={() => onDelete(item.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {questions.length > 5 ? (
        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            {showAll ? 'Show top 5 only' : `Show all ${questions.length} questions`}
          </button>
        </div>
      ) : null}
    </section>
  );
}
