import { FileText, Menu, ShieldCheck } from 'lucide-react';
import type { AppPage } from '@/types/brief';

interface HeaderProps {
  title: string;
  description: string;
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  onOpenMobileMenu: () => void;
}

export function Header({
  title,
  description,
  currentPage,
  onNavigate,
  onOpenMobileMenu,
}: HeaderProps) {
  const inBriefWorkspace =
    currentPage === 'analysis-review' || currentPage === 'brief-preview';

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 lg:hidden"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold tracking-[-0.01em] text-slate-900">
            {title}
          </p>
          <p className="hidden truncate text-[11px] text-slate-500 sm:block">{description}</p>
        </div>
      </div>

      {inBriefWorkspace ? (
        <div className="flex shrink-0 items-center">
          <div
            role="tablist"
            aria-label="Switch brief view"
            className="hidden items-center rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 sm:inline-flex"
          >
            <button
              type="button"
              role="tab"
              aria-selected={currentPage === 'analysis-review'}
              onClick={() => onNavigate('analysis-review')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
                currentPage === 'analysis-review'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Analysis
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={currentPage === 'brief-preview'}
              onClick={() => onNavigate('brief-preview')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
                currentPage === 'brief-preview'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Draft Brief
            </button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
