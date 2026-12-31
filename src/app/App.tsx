import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { FilePlus2, FolderOpen, Loader2 } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { Sidebar } from '@/components/layout/Sidebar';
import { EmptyState } from '@/components/ui/EmptyState';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { buildBriefRecordFromAnalysis } from '@/lib/analysis/buildAnalysisArtifacts';
import { buildRuleBasedFallbackAnalysis } from '@/lib/analysis/fallbackAnalysis';
import {
  applyRequirementUpdate,
  generateProjectBrief,
  type RequirementDraftInput,
  type RequirementUpdateOutcome,
} from '@/lib/brief-generator/generateBrief';
import {
  createCustomQuestion,
  generateClarificationQuestions,
  reorderQuestions,
} from '@/lib/clarification/generateQuestions';
import { recalculateReviewState } from '@/lib/gap-check/readiness';
import { DEFAULT_SOURCE_ID, DEFAULT_SOURCE_LABEL } from '@/lib/proof-check/proofCheck';
import {
  deleteSavedBrief,
  loadSavedBriefs,
  upsertSavedBrief,
} from '@/lib/storage/briefStorage';
import { OverviewPage } from '@/pages/OverviewPage';
import { analyseClientRequest } from '@/services/analyseClient';
import type {
  AppPage,
  BriefDocumentSection,
  BriefRecord,
  ClarificationQuestion,
  QuestionPriorityLevel,
  RequirementCategory,
  SourceDocument,
} from '@/types/brief';

const NewBriefPage = lazy(() =>
  import('@/pages/NewBriefPage').then((m) => ({ default: m.NewBriefPage }))
);
const MyBriefsPage = lazy(() =>
  import('@/pages/MyBriefsPage').then((m) => ({ default: m.MyBriefsPage }))
);
const HowItWorksPage = lazy(() =>
  import('@/pages/HowItWorksPage').then((m) => ({ default: m.HowItWorksPage }))
);
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const AnalysisReviewPage = lazy(() =>
  import('@/pages/AnalysisReviewPage').then((m) => ({ default: m.AnalysisReviewPage }))
);
const BriefPreviewPage = lazy(() =>
  import('@/pages/BriefPreviewPage').then((m) => ({ default: m.BriefPreviewPage }))
);

function PageFallback() {
  return (
    <div className="flex min-h-[260px] items-center justify-center rounded-xl border border-slate-200 bg-white text-xs text-slate-500 shadow-xs">
      <Loader2 className="mr-2 h-4 w-4 animate-spin text-slate-400" aria-hidden="true" />
      Loading view…
    </div>
  );
}

const PAGE_META: Record<AppPage, { title: string; description: string }> = {
  overview: {
    title: 'Overview',
    description: 'Dashboard summary and recent project briefs',
  },
  'new-brief': {
    title: 'New Brief',
    description: 'Paste a client request for structured AI requirement extraction',
  },
  'my-briefs': {
    title: 'My Briefs',
    description: 'Browse, filter, open, and manage saved project briefs',
  },
  'how-it-works': {
    title: 'How It Works',
    description: 'The citation-backed workflow behind BriefReady',
  },
  settings: {
    title: 'Settings',
    description: 'JSON backups and server-side configuration notes',
  },
  'analysis-review': {
    title: 'Analysis Review',
    description: 'Review verbatim citations, vague phrases, checklist, and client questions',
  },
  'brief-preview': {
    title: 'Draft Brief & Export',
    description: 'Edit confirmed scope, copy the brief, or export clean Markdown',
  },
};

function getOriginalSources(brief: BriefRecord): SourceDocument[] {
  return [
    {
      id: DEFAULT_SOURCE_ID,
      label: DEFAULT_SOURCE_LABEL,
      text: brief.originalRequest,
    },
  ];
}

export function App() {
  const [currentPage, setCurrentPage] = useState<AppPage>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [savedBriefs, setSavedBriefs] = useState<BriefRecord[]>(() => loadSavedBriefs());
  const [activeBrief, setActiveBrief] = useState<BriefRecord | null>(
    () => loadSavedBriefs()[0] ?? null
  );
  const [requestText, setRequestText] = useState('');
  const [isAnalysing, setIsAnalysing] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [analysisError, setAnalysisError] = useState<{
    message: string;
    canUseFallback: boolean;
  } | null>(null);

  const analyseInFlightRef = useRef(false);

  const findBriefById = (id: string): BriefRecord | null => {
    return savedBriefs.find((b) => b.id === id) ?? savedBriefs[0] ?? null;
  };

  const commitBriefUpdate = (nextBrief: BriefRecord, persistImmediately = true) => {
    const normalized: BriefRecord = {
      ...nextBrief,
      isSampleData: false,
    };

    setActiveBrief(normalized);

    if (persistImmediately) {
      const updatedList = upsertSavedBrief(normalized);
      setSavedBriefs(updatedList);
      const savedVersion = updatedList.find((b) => b.id === normalized.id);
      if (savedVersion) {
        setActiveBrief(savedVersion);
      }
    }
  };

  const handleNavigate = (page: AppPage) => {
    setCurrentPage(page);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleOpenAnalysis = (briefId: string) => {
    setActiveBrief(findBriefById(briefId));
    handleNavigate('analysis-review');
  };

  const handleOpenPreview = (briefId: string) => {
    setActiveBrief(findBriefById(briefId));
    handleNavigate('brief-preview');
  };

  const handleSaveCurrentBrief = () => {
    if (!activeBrief) return;
    commitBriefUpdate(activeBrief, true);
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 2000);
  };

  const handleDeleteSavedBrief = (briefId: string) => {
    const next = deleteSavedBrief(briefId);
    setSavedBriefs(next);
    if (activeBrief?.id === briefId) {
      setActiveBrief(next[0] ?? null);
    }
  };

  const applyRequirementsChange = (nextRequirements: BriefRecord['requirements']) => {
    if (!activeBrief) return;
    const sources = getOriginalSources(activeBrief);
    const recalculated = recalculateReviewState(nextRequirements, sources);
    const checked = recalculated.proofCheck.requirements;
    const confirmedCount = checked.filter((r) => r.classification === 'confirmed').length;
    const unclearCount = checked.filter((r) => r.classification === 'unclear').length;
    const missingCount = checked.filter((r) => r.classification === 'missing').length;

    const nextDocument = activeBrief.hasManualEdits
      ? activeBrief.document
      : generateProjectBrief(activeBrief.title, checked, activeBrief.document.summary);

    commitBriefUpdate(
      {
        ...activeBrief,
        requirements: checked,
        checklist: recalculated.gapCheck.items,
        readinessStatus: recalculated.readiness.status,
        confirmedCount,
        unclearCount,
        missingCount,
        document: nextDocument,
        updatedAt: 'Edited just now',
      },
      true
    );
  };

  const handleUpdateRequirement = (
    id: string,
    draft: RequirementDraftInput
  ): RequirementUpdateOutcome => {
    if (!activeBrief) {
      throw new Error('No active brief selected.');
    }
    const existing = activeBrief.requirements.find((r) => r.id === id) ?? null;
    const outcome = applyRequirementUpdate(existing, draft, getOriginalSources(activeBrief));
    if (!outcome.blockedConfirmation) {
      const nextRequirements = activeBrief.requirements.map((r) =>
        r.id === id ? outcome.item : r
      );
      applyRequirementsChange(nextRequirements);
    }
    return outcome;
  };

  const handleAddRequirement = (draft: RequirementDraftInput): RequirementUpdateOutcome => {
    if (!activeBrief) {
      throw new Error('No active brief selected.');
    }
    const outcome = applyRequirementUpdate(null, draft, getOriginalSources(activeBrief), {
      isManualCreate: true,
    });
    applyRequirementsChange([...activeBrief.requirements, outcome.item]);
    return outcome;
  };

  const handleDeleteRequirement = (id: string) => {
    if (!activeBrief) return;
    applyRequirementsChange(activeBrief.requirements.filter((r) => r.id !== id));
  };

  const handleGenerateQuestions = () => {
    if (!activeBrief) return;
    const review = recalculateReviewState(
      activeBrief.requirements,
      getOriginalSources(activeBrief)
    );
    const generated = generateClarificationQuestions({
      requirements: review.proofCheck.requirements,
      checklist: review.gapCheck.items,
      vagueTerms: activeBrief.vagueTermFindings,
      existingQuestions: [],
    });
    commitBriefUpdate(
      {
        ...activeBrief,
        requirements: review.proofCheck.requirements,
        checklist: review.gapCheck.items,
        clarificationQuestions: generated,
        updatedAt: 'Questions regenerated',
      },
      true
    );
  };

  const handleAddCustomQuestion = (params: {
    question: string;
    whyItMatters: string;
    relatedCategory: RequirementCategory;
    priorityLevel: QuestionPriorityLevel;
  }) => {
    if (!activeBrief) return;
    const custom = createCustomQuestion(params);
    const next = [custom, ...activeBrief.clarificationQuestions].map((q, idx) => ({
      ...q,
      priority: idx + 1,
    }));
    commitBriefUpdate({ ...activeBrief, clarificationQuestions: next });
  };

  const handleUpdateQuestion = (id: string, patch: Partial<ClarificationQuestion>) => {
    if (!activeBrief) return;
    const next = activeBrief.clarificationQuestions.map((q) =>
      q.id === id ? { ...q, ...patch } : q
    );
    commitBriefUpdate({ ...activeBrief, clarificationQuestions: next });
  };

  const handleDeleteQuestion = (id: string) => {
    if (!activeBrief) return;
    const next = activeBrief.clarificationQuestions
      .filter((q) => q.id !== id)
      .map((q, idx) => ({ ...q, priority: idx + 1 }));
    commitBriefUpdate({ ...activeBrief, clarificationQuestions: next });
  };

  const handleReorderQuestions = (fromIndex: number, toIndex: number) => {
    if (!activeBrief) return;
    const next = reorderQuestions(activeBrief.clarificationQuestions, fromIndex, toIndex);
    commitBriefUpdate({ ...activeBrief, clarificationQuestions: next });
  };

  const handleUpdateDocument = (nextDocument: BriefDocumentSection) => {
    if (!activeBrief) return;
    commitBriefUpdate(
      {
        ...activeBrief,
        title: nextDocument.title || activeBrief.title,
        document: nextDocument,
        hasManualEdits: true,
        updatedAt: 'Edited just now',
      },
      true
    );
  };

  const handleResetDocument = () => {
    if (!activeBrief) return;
    const regenerated = generateProjectBrief(activeBrief.title, activeBrief.requirements);
    commitBriefUpdate(
      {
        ...activeBrief,
        document: regenerated,
        hasManualEdits: false,
        updatedAt: 'Reset just now',
      },
      true
    );
  };

  const handleAnalyseRequest = async () => {
    if (analyseInFlightRef.current) return;
    analyseInFlightRef.current = true;
    setAnalysisError(null);
    setIsAnalysing(true);

    try {
      const outcome = await analyseClientRequest(requestText);
      if (!outcome.ok) {
        setAnalysisError({
          message: outcome.message,
          canUseFallback: outcome.canUseFallback,
        });
        return;
      }

      const record = buildBriefRecordFromAnalysis(outcome.result);
      commitBriefUpdate(record, true);
      setCurrentPage('analysis-review');
      setMobileMenuOpen(false);
      window.scrollTo({ top: 0, behavior: 'auto' });
    } finally {
      analyseInFlightRef.current = false;
      setIsAnalysing(false);
    }
  };

  const handleRunFallback = () => {
    if (analyseInFlightRef.current) return;
    if (!requestText.trim()) {
      setAnalysisError({
        message: 'Please paste a client project request before running fallback analysis.',
        canUseFallback: false,
      });
      return;
    }

    const fallback = buildRuleBasedFallbackAnalysis(requestText, analysisError?.message);
    const record = buildBriefRecordFromAnalysis(fallback);
    commitBriefUpdate(record, true);
    setAnalysisError(null);
    setCurrentPage('analysis-review');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  useEffect(() => {
    if (!mobileMenuOpen) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const activeMeta = PAGE_META[currentPage];

  const renderNoBriefSelected = () => (
    <EmptyState
      icon={<FolderOpen className="h-5 w-5" />}
      title="No project brief selected yet"
      description="Create your first brief by pasting a real client project request on the New Brief page."
      action={
        <PrimaryButton
          variant="primary"
          leftIcon={<FilePlus2 className="h-4 w-4" aria-hidden="true" />}
          onClick={() => handleNavigate('new-brief')}
        >
          Create New Brief
        </PrimaryButton>
      }
    />
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        currentPage={currentPage}
        savedCount={savedBriefs.length}
        onNavigate={handleNavigate}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-h-screen flex-col lg:pl-64">
        <Header
          title={activeMeta.title}
          description={activeMeta.description}
          currentPage={currentPage}
          onNavigate={handleNavigate}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <Suspense fallback={<PageFallback />}>
            {currentPage === 'overview' ? (
              <OverviewPage
                briefs={savedBriefs}
                onCreateNewBrief={() => handleNavigate('new-brief')}
                onOpenAnalysis={handleOpenAnalysis}
                onOpenPreview={handleOpenPreview}
                onViewAllBriefs={() => handleNavigate('my-briefs')}
              />
            ) : null}

            {currentPage === 'new-brief' ? (
              <NewBriefPage
                requestText={requestText}
                onChangeRequestText={(value) => {
                  setRequestText(value);
                  if (analysisError) {
                    setAnalysisError(null);
                  }
                }}
                onAnalyseRequest={() => {
                  void handleAnalyseRequest();
                }}
                onRunFallback={handleRunFallback}
                onNavigate={handleNavigate}
                isAnalysing={isAnalysing}
                errorMessage={analysisError?.message ?? null}
                canUseFallback={analysisError?.canUseFallback ?? false}
              />
            ) : null}

            {currentPage === 'my-briefs' ? (
              <MyBriefsPage
                briefs={savedBriefs}
                onCreateNewBrief={() => handleNavigate('new-brief')}
                onOpenAnalysis={handleOpenAnalysis}
                onOpenPreview={handleOpenPreview}
                onDeleteBrief={handleDeleteSavedBrief}
              />
            ) : null}

            {currentPage === 'how-it-works' ? (
              <HowItWorksPage onCreateNewBrief={() => handleNavigate('new-brief')} />
            ) : null}

            {currentPage === 'settings' ? (
              <SettingsPage
                savedBriefs={savedBriefs}
                onBriefsRestored={(restored) => {
                  setSavedBriefs(restored);
                  if (restored.length > 0 && !activeBrief) {
                    setActiveBrief(restored[0]);
                  }
                }}
              />
            ) : null}

            {currentPage === 'analysis-review' ? (
              activeBrief ? (
                <AnalysisReviewPage
                  brief={activeBrief}
                  onBackToNewBrief={() => handleNavigate('new-brief')}
                  onOpenPreview={() => handleNavigate('brief-preview')}
                  onNavigate={handleNavigate}
                  onSaveBrief={handleSaveCurrentBrief}
                  savedFeedback={savedFeedback}
                  onUpdateRequirement={handleUpdateRequirement}
                  onAddRequirement={handleAddRequirement}
                  onDeleteRequirement={handleDeleteRequirement}
                  onGenerateQuestions={handleGenerateQuestions}
                  onAddCustomQuestion={handleAddCustomQuestion}
                  onUpdateQuestion={handleUpdateQuestion}
                  onDeleteQuestion={handleDeleteQuestion}
                  onReorderQuestions={handleReorderQuestions}
                />
              ) : (
                renderNoBriefSelected()
              )
            ) : null}

            {currentPage === 'brief-preview' ? (
              activeBrief ? (
                <BriefPreviewPage
                  brief={activeBrief}
                  onBackToAnalysis={() => handleNavigate('analysis-review')}
                  onNavigate={handleNavigate}
                  onUpdateDocument={handleUpdateDocument}
                  onResetDocument={handleResetDocument}
                  onSaveBrief={handleSaveCurrentBrief}
                  savedFeedback={savedFeedback}
                />
              ) : (
                renderNoBriefSelected()
              )
            ) : null}
          </Suspense>
        </main>
      </div>
    </div>
  );
}
