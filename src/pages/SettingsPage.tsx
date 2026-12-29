import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  Lock,
  Server,
  Upload,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { triggerBlobDownload } from '@/lib/final-brief/exporters/download';
import {
  exportBriefsBackupJson,
  importBriefsBackupJson,
} from '@/lib/storage/briefStorage';
import type { BriefRecord } from '@/types/brief';

interface SettingsPageProps {
  showSampleData: boolean;
  onToggleSampleData: () => void;
  savedBriefs: BriefRecord[];
  onBriefsRestored: (briefs: BriefRecord[]) => void;
}

export function SettingsPage({
  showSampleData,
  onToggleSampleData,
  savedBriefs,
  onBriefsRestored,
}: SettingsPageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupNotice, setBackupNotice] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const handleExportBackup = () => {
    const json = exportBriefsBackupJson(savedBriefs);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const dateTag = new Date().toISOString().slice(0, 10);
    const result = triggerBlobDownload(blob, `briefready-backup-${dateTag}.json`);
    setBackupNotice(
      result.ok
        ? { ok: true, message: `Exported ${savedBriefs.length} saved brief(s) to ${result.filename}.` }
        : { ok: false, message: result.error ?? 'Failed to export backup file.' }
    );
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const result = importBriefsBackupJson(text);
      if (!result.ok) {
        setBackupNotice({ ok: false, message: result.error ?? 'Invalid backup file.' });
        return;
      }
      onBriefsRestored(result.briefs);
      setBackupNotice({
        ok: true,
        message: `Restored ${result.importedCount} brief(s)${result.skippedCount > 0 ? ` (${result.skippedCount} duplicate(s) skipped)` : ''}.`,
      });
    } catch {
      setBackupNotice({ ok: false, message: 'Could not read the selected backup file.' });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage local workspace preferences, JSON backups, and server-side configuration notes. No account or backend database is used."
      />

      <div className="max-w-3xl space-y-4">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600">
                <Database className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Sample Workspace Briefs
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Toggle clearly labelled sample briefs on Overview and My Briefs to compare
                  populated and empty workspace states alongside your locally saved briefs.
                </p>
              </div>
            </div>

            <PrimaryButton variant="secondary" size="sm" onClick={onToggleSampleData}>
              {showSampleData ? 'Hide Sample Data' : 'Show Sample Data'}
            </PrimaryButton>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600">
                <Download className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Backup &amp; Restore (JSON)
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Export all {savedBriefs.length} locally saved brief(s), including replies,
                  clarification questions, and version history, or restore from a previous JSON
                  backup without overwriting existing records.
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <PrimaryButton
                variant="secondary"
                size="sm"
                leftIcon={<Download className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={handleExportBackup}
              >
                Export JSON
              </PrimaryButton>
              <PrimaryButton
                variant="secondary"
                size="sm"
                leftIcon={<Upload className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => fileInputRef.current?.click()}
              >
                Import JSON
              </PrimaryButton>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => void handleImportFile(e)}
              />
            </div>
          </div>

          {backupNotice ? (
            <div
              role={backupNotice.ok ? 'status' : 'alert'}
              className={`mt-3 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                backupNotice.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-800'
              }`}
            >
              {backupNotice.ok ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{backupNotice.message}</span>
            </div>
          ) : null}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600">
              <Server className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900">Gemini API Integration</h2>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                  Server-Side Only
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                No API key is entered or stored in the browser or localStorage. Configure{' '}
                <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-slate-700">
                  GEMINI_API_KEY
                </code>{' '}
                and{' '}
                <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-slate-700">
                  GEMINI_MODEL
                </code>{' '}
                as server-side environment variables for Vercel serverless endpoints (
                <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-slate-700">
                  /api/analyse
                </code>{' '}
                and{' '}
                <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-slate-700">
                  /api/analyse-reply
                </code>
                ).
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600">
              <Lock className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Privacy &amp; Persistence</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Briefs, clarification questions, client replies, and update history persist locally
                in your browser&apos;s <code className="font-mono text-slate-700">localStorage</code>.
                Before sending requests or replies to Gemini, BriefReady displays a privacy notice
                and automatically masks detected email addresses and phone numbers.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
