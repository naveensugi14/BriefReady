import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileDown,
  FileSpreadsheet,
  FileText,
  History,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { WorkflowSteps } from '@/components/ui/WorkflowSteps';
import { copyTextToClipboard } from '@/lib/clipboard';
import {
  REQUIREMENT_CATEGORY_LABELS,
  type AppPage,
  type BriefRecord,
  type FinalBriefDocument,
  type FinalBriefSectionStatus,
} from '@/types/brief';

interface FinalBriefPageProps {
  brief: BriefRecord;
  finalBrief: FinalBriefDocument;
  versions: FinalBriefDocument[];
  versionNotice: string | null;
  onRegenerate: () => void;
  onBackToClarifications: () => void;
  onNavigate: (page: AppPage) => void;
}

const SECTION_STATUS_STYLES: Record<
  FinalBriefSectionStatus,
  { label: string; className: string }
> = {
  confirmed: {
    label: 'Confirmed',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  assumption: {
    label: 'Contains Assumptions',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  unresolved: {
    label: 'Unresolved',
    className: 'border-rose-200 bg-rose-50 text-rose-700',
  },
  not_specified: {
    label: 'Not specified',
    className: 'border-slate-200 bg-slate-100 text-slate-600',
  },
};

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function FinalBriefPage({
  brief,
  finalBrief,
  versions,
  versionNotice,
  onRegenerate,
  onBackToClarifications,
  onNavigate,
}: FinalBriefPageProps) {
  const [selectedVersion, setSelectedVersion] = useState<string>(finalBrief.version);
  const [exportingFormat, setExportingFormat] = useState<'pdf' | 'docx' | 'md' | null>(null);
  const [exportFeedback, setExportFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [copiedMd, setCopiedMd] = useState(false);

  // Sync displayed version cleanly whenever a new version is generated
  useEffect(() => {
    setSelectedVersion(finalBrief.version);
  }, [finalBrief.version]);

  const displayedDoc =
    versions.find((v) => v.version === selectedVersion) ?? finalBrief;
  const isHistoricalVersion = displayedDoc.version !== finalBrief.version;
  const isDraft = displayedDoc.status === 'draft';

  const handleExport = async (format: 'pdf' | 'docx' | 'md') => {
    if (exportingFormat !== null) return;
    setExportingFormat(format);
    setExportFeedback(null);

    try {
      // Dynamic imports keep jsPDF, docx, and html2canvas out of the initial JS bundle
      let result;
      if (format === 'pdf') {
        const mod = await import('@/lib/final-brief/exporters/exportPdf');
        result = mod.downloadFinalBriefPdf(displayedDoc);
      } else if (format === 'docx') {
        const mod = await import('@/lib/final-brief/exporters/exportDocx');
        result = await mod.downloadFinalBriefDocx(displayedDoc);
      } else {
        const mod = await import('@/lib/final-brief/exporters/exportMarkdown');
        result = mod.downloadFinalBriefMarkdown(displayedDoc);
      }

      if (result.ok) {
        setExportFeedback({
          ok: true,
          message: `Exported ${result.filename}`,
        });
      } else {
        setExportFeedback({
          ok: false,
          message: result.error ?? `Failed to export ${format.toUpperCase()}.`,
        });
      }
    } catch (err) {
      setExportFeedback({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : `Unexpected error exporting ${format.toUpperCase()}.`,
      });
    } finally {
      setExportingFormat(null);
    }
  };

  const handleCopyMarkdown = async () => {
    const mod = await import('@/lib/final-brief/exporters/exportMarkdown');
    const md = mod.buildFinalBriefMarkdown(displayedDoc);
    const ok = await copyTextToClipboard(md);
    setCopiedMd(ok);
    window.setTimeout(() => setCopiedMd(false), 2000);
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(`final-sec-${id}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-5">
      <WorkflowSteps currentPage="final-brief" onNavigate={onNavigate} />

      <PageHeader
        title="Final Brief & Export"
        description={`Client-ready 18-section specification for ${brief.title}`}
        badge={
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
              isDraft
                ? 'border-amber-200 bg-amber-50 text-amber-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
            }`}
          >
            {isDraft ? (
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            )}
            {isDraft ? `Draft · v${displayedDoc.version}` : `Final · v${displayedDoc.version}`}
          </span>
        }
        actions={
          <>
            <PrimaryButton
              variant="secondary"
              size="md"
              leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
              onClick={onBackToClarifications}
            >
              Back to Review
            </PrimaryButton>
            <PrimaryButton
              variant="secondary"
              size="md"
              leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
              onClick={() => {
                onRegenerate();
              }}
            >
              Regenerate Document
            </PrimaryButton>
          </>
        }
      />

      {/* Export & Version Toolbar */}
      <section className="no-print flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <PrimaryButton
            variant="primary"
            size="md"
            disabled={exportingFormat !== null}
            leftIcon={
              exportingFormat === 'pdf' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <FileDown className="h-4 w-4" aria-hidden="true" />
              )
            }
            onClick={() => void handleExport('pdf')}
          >
            {exportingFormat === 'pdf' ? 'Building PDF…' : 'Export PDF'}
          </PrimaryButton>
          <PrimaryButton
            variant="secondary"
            size="md"
            disabled={exportingFormat !== null}
            leftIcon={
              exportingFormat === 'docx' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <FileText className="h-4 w-4" aria-hidden="true" />
              )
            }
            onClick={() => void handleExport('docx')}
          >
            {exportingFormat === 'docx' ? 'Building DOCX…' : 'Export DOCX'}
          </PrimaryButton>
          <PrimaryButton
            variant="secondary"
            size="md"
            disabled={exportingFormat !== null}
            leftIcon={
              exportingFormat === 'md' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              )
            }
            onClick={() => void handleExport('md')}
          >
            Export Markdown
          </PrimaryButton>
          <PrimaryButton
            variant="ghost"
            size="md"
            leftIcon={
              copiedMd ? (
                <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )
            }
            onClick={() => void handleCopyMarkdown()}
          >
            {copiedMd ? 'Copied MD' : 'Copy MD'}
          </PrimaryButton>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <History className="h-4 w-4 text-slate-400" aria-hidden="true" />
          <label htmlFor="final-version-select" className="font-medium">
            Version:
          </label>
          <select
            id="final-version-select"
            value={displayedDoc.version}
            onChange={(e) => setSelectedVersion(e.target.value)}
            className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-slate-400 focus:outline-none"
          >
            {versions.map((v) => (
              <option key={v.version} value={v.version}>
                v{v.version} · {v.status.toUpperCase()} · {formatDateTime(v.generatedAt)}
              </option>
            ))}
          </select>
        </div>
      </section>

      {versionNotice ? (
        <div
          role="status"
          className="rounded-xl border border-sky-200 bg-sky-50/80 px-4 py-2.5 text-xs font-medium text-sky-900"
        >
          {versionNotice}
        </div>
      ) : null}

      {isHistoricalVersion ? (
        <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-950">
          <span>
            Viewing historical snapshot <strong>v{displayedDoc.version}</strong> (latest is{' '}
            <strong>v{finalBrief.version}</strong>).
          </span>
          <button
            type="button"
            onClick={() => setSelectedVersion(finalBrief.version)}
            className="font-semibold underline hover:text-amber-800"
          >
            Switch to latest
          </button>
        </div>
      ) : null}

      {exportFeedback ? (
        <div
          role={exportFeedback.ok ? 'status' : 'alert'}
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
            exportFeedback.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {exportFeedback.ok ? (
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{exportFeedback.message}</span>
        </div>
      ) : null}

      {/* Completion Validation Warnings */}
      {displayedDoc.completionReport.warnings.length > 0 ? (
        <section
          aria-label="Document completion validation"
          className="rounded-xl border border-amber-200 bg-amber-50/70 p-4"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-950">
            <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden="true" />
            Completion Validation — Generated as {displayedDoc.status.toUpperCase()}
          </div>
          <ul className="mt-2 space-y-1.5 text-xs text-amber-900">
            {displayedDoc.completionReport.warnings.map((w) => (
              <li key={w.id} className="flex items-start gap-2">
                <span
                  className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                    w.severity === 'critical' ? 'bg-rose-600' : 'bg-amber-600'
                  }`}
                  aria-hidden="true"
                />
                <span>
                  <strong className="font-semibold">{w.title}:</strong> {w.detail}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Main Layout: Sticky TOC + Full Document Preview */}
      <div className="grid gap-6 xl:grid-cols-[260px_1fr]">
        <aside className="no-print xl:sticky xl:top-20 xl:self-start">
          <nav
            aria-label="Document table of contents"
            className="max-h-[75vh] overflow-y-auto rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs"
          >
            <p className="mb-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
              Table of Contents
            </p>
            <ul className="space-y-0.5 text-xs">
              {displayedDoc.sections.map((section) => (
                <li key={section.id}>
                  <button
                    type="button"
                    onClick={() => scrollToSection(section.id)}
                    className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                  >
                    <span className="truncate">
                      <span className="mr-1.5 text-[10px] font-semibold text-slate-400 tabular-nums">
                        {section.number}.
                      </span>
                      {section.title}
                    </span>
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        section.statusLabel === 'confirmed'
                          ? 'bg-emerald-500'
                          : section.statusLabel === 'assumption'
                            ? 'bg-amber-400'
                            : section.statusLabel === 'unresolved'
                              ? 'bg-rose-500'
                              : 'bg-slate-300'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </li>
              ))}
              {displayedDoc.unresolvedContradictions.length > 0 ? (
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('unresolved-contradictions')}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left font-medium text-rose-700 hover:bg-rose-50"
                  >
                    Contradictions Review
                  </button>
                </li>
              ) : null}
            </ul>
          </nav>
        </aside>

        {/* Consulting-Grade Document Sheet */}
        <article className="print-sheet overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
          {/* Cover Page Band */}
          <div className="bg-slate-900 px-6 py-10 text-white sm:px-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-sky-300">
              BriefReady · Project Specification Document
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
              {displayedDoc.title}
            </h2>
            <p className="mt-2 text-sm text-slate-300">{displayedDoc.subtitle}</p>

            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-white/15 pt-5 text-xs sm:grid-cols-4">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-400">Status</p>
                <p className="mt-0.5 font-semibold text-white">
                  {isDraft ? 'Draft (Incomplete)' : 'Final Brief'}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-400">Version</p>
                <p className="mt-0.5 font-semibold text-white tabular-nums">
                  v{displayedDoc.version}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-400">Generated</p>
                <p className="mt-0.5 font-medium text-slate-200">
                  {formatDateTime(displayedDoc.generatedAt)}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-400">Sources</p>
                <p className="mt-0.5 font-medium text-slate-200">{displayedDoc.sourceSummary}</p>
              </div>
            </div>
          </div>

          <div className="h-1 bg-sky-600" aria-hidden="true" />

          {/* All 18 Sections */}
          <div className="divide-y divide-slate-100 px-6 sm:px-10">
            {displayedDoc.sections.map((section) => {
              const badge = SECTION_STATUS_STYLES[section.statusLabel];
              return (
                <section
                  key={section.id}
                  id={`final-sec-${section.id}`}
                  className="scroll-mt-24 py-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2.5 text-sm font-semibold text-slate-900">
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded bg-slate-100 px-1.5 text-[10px] font-bold text-slate-600 tabular-nums">
                        {section.number}
                      </span>
                      {section.title}
                    </h3>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  {section.note ? (
                    <p className="mt-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] italic text-slate-600">
                      {section.note}
                    </p>
                  ) : null}

                  {section.tableRows && section.tableRows.length > 0 ? (
                    <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                            <th className="px-3 py-2">Category</th>
                            <th className="px-3 py-2">Details</th>
                            <th className="px-3 py-2">Source</th>
                            <th className="px-3 py-2">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {section.tableRows.map((row, idx) => (
                            <tr key={`${row.label}-${idx}`} className="bg-white">
                              <td className="whitespace-nowrap px-3 py-2 font-medium text-slate-800">
                                {row.label}
                              </td>
                              <td className="px-3 py-2 text-slate-700">{row.value}</td>
                              <td className="whitespace-nowrap px-3 py-2 text-slate-500">
                                {row.source ?? '—'}
                              </td>
                              <td className="whitespace-nowrap px-3 py-2 text-slate-600">
                                {row.status ?? '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}

                  {section.bullets && section.bullets.length > 0 ? (
                    <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
                      {section.bullets.map((bullet, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span
                            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400"
                            aria-hidden="true"
                          />
                          <span className="leading-relaxed">{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {section.content ? (
                    <p
                      className={`mt-2.5 text-sm leading-relaxed ${
                        section.content === 'Not specified'
                          ? 'italic text-slate-400'
                          : 'text-slate-700'
                      }`}
                    >
                      {section.content}
                    </p>
                  ) : null}
                </section>
              );
            })}

            {/* Unresolved Contradictions Review */}
            {displayedDoc.unresolvedContradictions.length > 0 ? (
              <section
                id="final-sec-unresolved-contradictions"
                className="scroll-mt-24 py-6"
              >
                <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-rose-800">
                  <AlertTriangle className="h-4 w-4 text-rose-600" aria-hidden="true" />
                  Unresolved Contradictions Review
                </div>
                <p className="mb-3 text-xs text-slate-600">
                  Conflicting statements are intentionally preserved here and never silently
                  overwritten.
                </p>
                <div className="overflow-x-auto rounded-lg border border-rose-200">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-rose-200 bg-rose-50 text-[11px] font-semibold text-rose-900">
                        <th className="px-3 py-2">Category</th>
                        <th className="px-3 py-2">Previous Value</th>
                        <th className="px-3 py-2">Conflicting / New</th>
                        <th className="px-3 py-2">Source Quote</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rose-100">
                      {displayedDoc.unresolvedContradictions.map((c) => (
                        <tr key={c.id} className="bg-white">
                          <td className="whitespace-nowrap px-3 py-2 font-medium text-rose-900">
                            {REQUIREMENT_CATEGORY_LABELS[c.category]}
                          </td>
                          <td className="px-3 py-2 text-slate-600">
                            {c.previousValue ?? 'N/A'}
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-900">{c.newValue}</td>
                          <td className="px-3 py-2 text-slate-600">
                            {c.sourceQuote ? `“${c.sourceQuote}”` : '—'}{' '}
                            <span className="text-slate-400">({c.sourceLabel})</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-6 py-4 text-[11px] text-slate-500 sm:px-10">
            <span>
              BriefReady · {displayedDoc.title} · v{displayedDoc.version}
            </span>
            <span>Generated {formatDateTime(displayedDoc.generatedAt)}</span>
          </footer>
        </article>
      </div>
    </div>
  );
}
