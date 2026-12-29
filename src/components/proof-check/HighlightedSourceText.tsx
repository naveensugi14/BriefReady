import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { QuoteOccurrence } from '@/types/brief';

interface HighlightedSourceTextProps {
  sourceText: string;
  occurrences: QuoteOccurrence[];
  activeOccurrenceIndex: number;
  activeQuoteLabel?: string | null;
  onSelectOccurrence: (index: number) => void;
  onClearHighlight: () => void;
}

export function HighlightedSourceText({
  sourceText,
  occurrences,
  activeOccurrenceIndex,
  activeQuoteLabel,
  onSelectOccurrence,
  onClearHighlight,
}: HighlightedSourceTextProps) {
  const activeMarkRef = useRef<HTMLElement | null>(null);
  const hasHighlight = occurrences.length > 0;
  const safeIndex =
    hasHighlight && activeOccurrenceIndex >= 0 && activeOccurrenceIndex < occurrences.length
      ? activeOccurrenceIndex
      : 0;

  useEffect(() => {
    if (hasHighlight && activeMarkRef.current) {
      activeMarkRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [hasHighlight, safeIndex, occurrences]);

  const segments: React.ReactNode[] = [];
  if (!hasHighlight) {
    segments.push(sourceText);
  } else {
    const sorted = [...occurrences].sort((a, b) => a.startOffset - b.startOffset);
    let cursor = 0;

    sorted.forEach((occ, idx) => {
      if (occ.startOffset > cursor) {
        segments.push(sourceText.slice(cursor, occ.startOffset));
      }
      const isCurrent = idx === safeIndex;
      const snippet = sourceText.slice(occ.startOffset, occ.endOffset);
      segments.push(
        <mark
          key={`${occ.startOffset}-${occ.endOffset}`}
          ref={isCurrent ? activeMarkRef : undefined}
          onClick={() => onSelectOccurrence(idx)}
          title={`Occurrence ${idx + 1} of ${sorted.length}`}
          className={`cursor-pointer rounded px-0.5 transition-colors ${
            isCurrent
              ? 'bg-amber-300/90 text-slate-950 ring-2 ring-amber-500/70'
              : 'bg-amber-100 text-slate-900 hover:bg-amber-200'
          }`}
        >
          {snippet}
        </mark>
      );
      cursor = occ.endOffset;
    });

    if (cursor < sourceText.length) {
      segments.push(sourceText.slice(cursor));
    }
  }

  return (
    <div className="space-y-2.5">
      {hasHighlight ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] text-amber-950">
          <div className="min-w-0 truncate">
            <span className="font-semibold">Highlighting match</span>
            {activeQuoteLabel ? (
              <span className="ml-1 text-amber-900">· {activeQuoteLabel}</span>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {occurrences.length > 1 ? (
              <>
                <span className="tabular-nums font-medium text-amber-900">
                  {safeIndex + 1} of {occurrences.length}
                </span>
                <button
                  type="button"
                  aria-label="Previous quotation occurrence"
                  onClick={() =>
                    onSelectOccurrence((safeIndex - 1 + occurrences.length) % occurrences.length)
                  }
                  className="inline-flex h-6 w-6 items-center justify-center rounded border border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Next quotation occurrence"
                  onClick={() => onSelectOccurrence((safeIndex + 1) % occurrences.length)}
                  className="inline-flex h-6 w-6 items-center justify-center rounded border border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
                >
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </>
            ) : (
              <span className="text-amber-800">1 match</span>
            )}
            <button
              type="button"
              aria-label="Clear highlight"
              onClick={onClearHighlight}
              className="inline-flex h-6 w-6 items-center justify-center rounded border border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      <div className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700">
        {segments}
      </div>
    </div>
  );
}
