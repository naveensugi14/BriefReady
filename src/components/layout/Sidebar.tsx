import {
  BookOpen,
  FolderKanban,
  LayoutDashboard,
  PlusCircle,
  Settings,
  X,
} from 'lucide-react';
import type { AppPage } from '@/types/brief';

interface SidebarProps {
  currentPage: AppPage;
  savedCount: number;
  onNavigate: (page: AppPage) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  id: AppPage;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'new-brief', label: 'New Brief', icon: PlusCircle },
  { id: 'my-briefs', label: 'My Briefs', icon: FolderKanban },
  { id: 'how-it-works', label: 'How It Works', icon: BookOpen },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  currentPage,
  savedCount,
  onNavigate,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const activeNavId: AppPage =
    currentPage === 'analysis-review' || currentPage === 'brief-preview'
      ? 'my-briefs'
      : currentPage;

  const handleSelect = (page: AppPage) => {
    onNavigate(page);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200/80 px-5">
        <button
          type="button"
          onClick={() => handleSelect('overview')}
          className="group flex items-center gap-2.5 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg shadow-xs transition-transform duration-150 group-hover:scale-[1.03]">
            <svg
              viewBox="0 0 32 32"
              fill="none"
              className="h-8 w-8"
              aria-hidden="true"
            >
              <rect width="32" height="32" rx="8.5" fill="#0F172A" />
              <path
                d="M9.5 8.5h6.75a3.75 3.75 0 0 1 0 7.5H9.5V8.5Z"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d="M9.5 16h7.5a4 4 0 0 1 0 8H9.5V16Z"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <circle
                cx="22.5"
                cy="9.5"
                r="4.25"
                fill="#38BDF8"
                stroke="#0F172A"
                strokeWidth="1.75"
              />
              <path
                d="M20.75 9.5l1.2 1.25 2.4-2.5"
                stroke="#0F172A"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="flex flex-col">
            <span className="text-[14px] font-semibold leading-none tracking-[-0.02em] text-slate-900">
              BriefReady
            </span>
            <span className="mt-1 text-[11px] font-medium leading-none text-slate-500">
              Evidence-backed briefs
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:hidden"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-4">
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
          Workspace
        </p>
        <ul className="space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeNavId === item.id;
            const showSavedPill = item.id === 'my-briefs' && savedCount > 0;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100/90 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-sky-300' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </span>
                  {showSavedPill ? (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none ${
                        isActive
                          ? 'bg-white/15 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {savedCount}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-slate-200/80 bg-white lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block">
        {navContent}
      </aside>

      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <button
            type="button"
            aria-label="Close navigation overlay"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]"
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-xl">
            {navContent}
          </aside>
        </div>
      ) : null}
    </>
  );
}
