import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { Sidebar } from '@/components/layout/Sidebar';
import { SAMPLE_BRIEFS } from '@/data/sampleData';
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
import { generateFinalBrief } from '@/lib/final-brief/generateFinalBrief';
import { recalculateReviewState } from '@/lib/gap-check/readiness';
import {
  acceptProposedUpdate,
  buildAllSources,
  buildRuleBasedReplyFallback,
  rejectProposedUpdate,
} from '@/lib/reply-loop/replyLoop';
import {
  deleteSavedBrief,
  loadSavedBriefs,
  upsertSavedBrief,
} from '@/lib/storage/briefStorage';
import { OverviewPage } from '@/pages/OverviewPage';
import { analyseClientRequest } from '@/services/analyseClient';
import { analyseClientReply } from '@/services/replyClient';
import type {
  AppPage,
  BriefDocumentSection,
  BriefRecord,
  ClarificationQuestion,
  ClientReplyRecord,
  ProposedBriefUpdate,
  QuestionPriorityLevel,
  RequirementCategory,
  UpdateHistoryEntry,
} from '@/types/brief';

// Route-level code splitting keeps the initial JS bundle lean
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
const FinalBriefPage = lazy(() =>
  import('@/pages/FinalBriefPage').then((m) => ({ default: m.FinalBriefPage }))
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
    description: 'The evidence-backed workflow behind BriefReady',
  },
  settings: {
    title: 'Settings',
    description: 'Workspace preferences, JSON backups, and configuration notes',
  },
  'analysis-review': {
    title: 'Analysis Review',
    description: 'Verify quotes, manage questions, and loop in client replies',
  },
  'brief-preview': {
    title: 'Brief Preview',
    description: 'Editable project specification ready to save and share',
  },
  'final-brief': {
    title: 'Final Brief & Export',
    description: 'Client-ready 18-section brief with PDF, DOCX, and Markdown export',
  },
};

export function App() {
  const [currentPage, setCurrentPage] = useState<AppPage>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showSampleData, setShowSampleData] = useState(true);
  const [savedBriefs, setSavedBriefs] = useState<BriefRecord[]>(() => loadSavedBriefs());
  const [activeBrief, setActiveBrief] = useState<BriefRecord>(
    () => loadSavedBriefs()[0] ?? SAMPLE_BRIEFS[0]
  );
  const [requestText, setRequestText] = useState('');
  const [replyText, setReplyText] = useState('');
  const [isAnalysing, setIsAnalysing] = useState(false);
  const [isAnalysingReply, setIsAnalysingReply] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [versionNotice, setVersionNotice] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState<{
    message: string;
    canUseFallback: boolean;
  } | null>(null);
  const [replyError, setReplyError] = useState<{
    message: string;
    canUseFallback: boolean;
  } | null>(null);

  // Synchronous in-flight refs prevent accidental duplicate API submissions
  const analyseInFlightRef = useRef(false);
  const replyInFlightRef = useRef(false);

  const visibleBriefs = showSampleData ? [...savedBriefs, ...SAMPLE_BRIEFS] : savedBriefs;

  const findBriefById = (id: string): BriefRecord => {
    return (
      savedBriefs.find((b) => b.id === id) ??
      SAMPLE_BRIEFS.find((b) => b.id === id) ??
      SAMPLE_BRIEFS[0]
    );
  };

  const commitBriefUpdate = (nextBrief: BriefRecord, persistImmediately = true) => {
    const normalized: BriefRecord = nextBrief.isSampleData
      ? {
          ...nextBrief,
          id: `saved-${Date.now()}`,
          isSampleData: false,
          clientLabel: `${nextBrief.clientLabel} (working copy)`,
        }
      : nextBrief;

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
    if (page === 'final-brief') {
      const outcome = generateFinalBrief(activeBrief);
      if (!activeBrief.finalBrief || outcome.versionIncremented) {
        commitBriefUpdate({
          ...activeBrief,
          finalBrief: outcome.document,
          finalBriefVersions: outcome.versions,
        });
      }
      setVersionNotice(
        outcome.versionIncremented
          ? `Generated new document version v${outcome.document.version} based on updated confirmed information.`
          : null
      );
    }
    setCurrentPage(page);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleOpenAnalysis = (briefId: string) => {
    setActiveBrief(findBriefById(briefId));
    setReplyError(null);
    handleNavigate('analysis-review');
  };

  const handleOpenPreview = (briefId: string) => {
    setActiveBrief(findBriefById(briefId));
    handleNavigate('brief-preview');
  };

  const handleOpenFinalBrief = () => {
    handleNavigate('final-brief');
  };

  const handleRegenerateFinalBrief = () => {
    const outcome = generateFinalBrief(activeBrief);
    commitBriefUpdate({
      ...activeBrief,
      finalBrief: outcome.document,
      finalBriefVersions: outcome.versions,
    });
    setVersionNotice(
      outcome.versionIncremented
        ? `Content changed — generated new version v${outcome.document.version}. Previous version preserved in history.`
        : `No meaningful changes detected — kept version v${outcome.document.version}.`
    );
  };

  const handleSaveCurrentBrief = () => {
    commitBriefUpdate(activeBrief, true);
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 2000);
  };

  const handleDeleteSavedBrief = (briefId: string) => {
    const next = deleteSavedBrief(briefId);
    setSavedBriefs(next);
    if (activeBrief.id === briefId) {
      setActiveBrief(next[0] ?? SAMPLE_BRIEFS[0]);
    }
  };

  const applyRequirementsChange = (nextRequirements: BriefRecord['requirements']) => {
    const sources = buildAllSources(activeBrief);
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
    const existing = activeBrief.requirements.find((r) => r.id === id) ?? null;
    const sources = buildAllSources(activeBrief);
    const outcome = applyRequirementUpdate(existing, draft, sources);
    const nextRequirements = activeBrief.requirements.map((r) =>
      r.id === id ? outcome.item : r
    );
    applyRequirementsChange(nextRequirements);
    return outcome;
  };

  const handleAddRequirement = (draft: RequirementDraftInput): RequirementUpdateOutcome => {
    const sources = buildAllSources(activeBrief);
    const outcome = applyRequirementUpdate(null, draft, sources, { isManualCreate: true });
    applyRequirementsChange([...activeBrief.requirements, outcome.item]);
    return outcome;
  };

  const handleDeleteRequirement = (id: string) => {
    applyRequirementsChange(activeBrief.requirements.filter((r) => r.id !== id));
  };

  const handleGenerateQuestions = () => {
    const sources = buildAllSources(activeBrief);
    const review = recalculateReviewState(activeBrief.requirements, sources);
    const generated = generateClarificationQuestions({
      requirements: review.proofCheck.requirements,
      checklist: review.gapCheck.items,
      vagueTerms: activeBrief.vagueTermFindings,
      existingQuestions: activeBrief.clarificationQuestions,
    });
    commitBriefUpdate({ ...activeBrief, clarificationQuestions: generated });
  };

  const handleAddCustomQuestion = (params: {
    question: string;
    whyItMatters: string;
    relatedCategory: RequirementCategory;
    priorityLevel: QuestionPriorityLevel;
  }) => {
    const custom = createCustomQuestion(params);
    const next = [custom, ...activeBrief.clarificationQuestions].map((q, idx) => ({
      ...q,
      priority: idx + 1,
    }));
    commitBriefUpdate({ ...activeBrief, clarificationQuestions: next });
  };

  const handleUpdateQuestion = (id: string, patch: Partial<ClarificationQuestion>) => {
    const next = activeBrief.clarificationQuestions.map((q) =>
      q.id === id ? { ...q, ...patch } : q
    );
    commitBriefUpdate({ ...activeBrief, clarificationQuestions: next });
  };

  const handleDeleteQuestion = (id: string) => {
    const next = activeBrief.clarificationQuestions
      .filter((q) => q.id !== id)
      .map((q, idx) => ({ ...q, priority: idx + 1 }));
    commitBriefUpdate({ ...activeBrief, clarificationQuestions: next });
  };

  const handleReorderQuestions = (fromIndex: number, toIndex: number) => {
    const next = reorderQuestions(activeBrief.clarificationQuestions, fromIndex, toIndex);
    commitBriefUpdate({ ...activeBrief, clarificationQuestions: next });
  };

  const appendReplyAnalysis = (
    replyRecord: ClientReplyRecord,
    newProposed: ProposedBriefUpdate[],
    answeredIds: string[] = []
  ) => {
    const historyEntry: UpdateHistoryEntry = {
      id: `hist-${Date.now()}`,
      timestamp: replyRecord.receivedAt,
      action: 'reply_analysed',
      replyLabel: replyRecord.label,
      summary: `Analysed ${replyRecord.label} (${replyRecord.analysisSource === 'gemini' ? 'Gemini AI' : 'rule-based fallback'}) — ${newProposed.length} proposed update${newProposed.length === 1 ? '' : 's'} found.`,
    };

    const nextQuestions =
      answeredIds.length > 0
        ? activeBrief.clarificationQuestions.map((q) =>
            answeredIds.includes(q.id)
              ? { ...q, status: 'answered' as const, answeredSourceLabel: replyRecord.label }
              : q
          )
        : activeBrief.clarificationQuestions;

    commitBriefUpdate({
      ...activeBrief,
      clarificationQuestions: nextQuestions,
      clientReplies: [replyRecord, ...(activeBrief.clientReplies ?? [])],
      proposedUpdates: [...newProposed, ...(activeBrief.proposedUpdates ?? [])],
      updateHistory: [historyEntry, ...(activeBrief.updateHistory ?? [])],
      updatedAt: `${replyRecord.label} received`,
    });
    setReplyText('');
    setReplyError(null);
  };

  const handleSubmitReply = async () => {
    if (replyInFlightRef.current) return;
    replyInFlightRef.current = true;
    setReplyError(null);
    setIsAnalysingReply(true);

    try {
      const nextNumber = (activeBrief.clientReplies?.length ?? 0) + 1;
      const replyId = `reply-${Date.now()}`;
      const replyLabel = `Client Reply #${nextNumber}`;

      const outcome = await analyseClientReply({
        replyText,
        replyId,
        replyLabel,
        originalRequest: activeBrief.originalRequest,
        existingRequirements: activeBrief.requirements,
        openQuestions: activeBrief.clarificationQuestions,
      });

      if (!outcome.ok) {
        setReplyError({
          message: outcome.message,
          canUseFallback: outcome.canUseFallback,
        });
        return;
      }

      appendReplyAnalysis(
        outcome.replyRecord,
        outcome.proposedUpdates,
        outcome.answeredQuestionIds
      );
    } finally {
      replyInFlightRef.current = false;
      setIsAnalysingReply(false);
    }
  };

  const handleRunReplyFallback = () => {
    if (!replyText.trim() || replyInFlightRef.current) return;
    const nextNumber = (activeBrief.clientReplies?.length ?? 0) + 1;
    const replyId = `reply-${Date.now()}`;
    const replyLabel = `Client Reply #${nextNumber}`;

    const { replyRecord, proposedUpdates } = buildRuleBasedReplyFallback({
      replyText,
      replyId,
      replyLabel,
      existingRequirements: activeBrief.requirements,
      openQuestions: activeBrief.clarificationQuestions,
      failureReason: replyError?.message,
    });

    appendReplyAnalysis(replyRecord, proposedUpdates);
  };

  const handleAcceptUpdate = (updateId: string) => {
    commitBriefUpdate(acceptProposedUpdate(activeBrief, updateId), true);
  };

  const handleRejectUpdate = (updateId: string) => {
    commitBriefUpdate(rejectProposedUpdate(activeBrief, updateId), true);
  };

  const handleUpdateDocument = (nextDocument: BriefDocumentSection) => {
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
      handleNavigate('analysis-review');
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
    handleNavigate('analysis-review');
  };

  const handleOpenSampleDemo = () => {
    setActiveBrief(SAMPLE_BRIEFS[0]);
    handleNavigate('analysis-review');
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
                briefs={visibleBriefs}
                showSampleData={showSampleData}
                onToggleSampleData={() => setShowSampleData((prev) => !prev)}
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
                onOpenSampleDemo={handleOpenSampleDemo}
                onNavigate={handleNavigate}
                isAnalysing={isAnalysing}
                errorMessage={analysisError?.message ?? null}
                canUseFallback={analysisError?.canUseFallback ?? false}
              />
            ) : null}

            {currentPage === 'my-briefs' ? (
              <MyBriefsPage
                briefs={visibleBriefs}
                showSampleData={showSampleData}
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
                showSampleData={showSampleData}
                onToggleSampleData={() => setShowSampleData((prev) => !prev)}
                savedBriefs={savedBriefs}
                onBriefsRestored={(restored) => {
                  setSavedBriefs(restored);
                  if (restored.length > 0 && activeBrief.isSampleData) {
                    setActiveBrief(restored[0]);
                  }
                }}
              />
            ) : null}

            {currentPage === 'analysis-review' ? (
              <AnalysisReviewPage
                brief={activeBrief}
                onBackToNewBrief={() => handleNavigate('new-brief')}
                onOpenPreview={handleOpenFinalBrief}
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
                replyText={replyText}
                onChangeReplyText={(value) => {
                  setReplyText(value);
                  if (replyError) {
                    setReplyError(null);
                  }
                }}
                onSubmitReply={() => {
                  void handleSubmitReply();
                }}
                onRunReplyFallback={handleRunReplyFallback}
                isAnalysingReply={isAnalysingReply}
                replyError={replyError}
                onAcceptUpdate={handleAcceptUpdate}
                onRejectUpdate={handleRejectUpdate}
              />
            ) : null}

            {currentPage === 'brief-preview' ? (
              <BriefPreviewPage
                brief={activeBrief}
                onBackToAnalysis={() => handleNavigate('analysis-review')}
                onNavigate={handleNavigate}
                onUpdateDocument={handleUpdateDocument}
                onResetDocument={handleResetDocument}
                onSaveBrief={handleSaveCurrentBrief}
                savedFeedback={savedFeedback}
              />
            ) : null}

            {currentPage === 'final-brief' ? (
              <FinalBriefPage
                brief={activeBrief}
                finalBrief={activeBrief.finalBrief ?? generateFinalBrief(activeBrief).document}
                versions={
                  activeBrief.finalBriefVersions ?? [
                    activeBrief.finalBrief ?? generateFinalBrief(activeBrief).document,
                  ]
                }
                versionNotice={versionNotice}
                onRegenerate={handleRegenerateFinalBrief}
                onBackToClarifications={() => handleNavigate('analysis-review')}
                onNavigate={handleNavigate}
              />
            ) : null}
          </Suspense>
        </main>
      </div>
    </div>
  );
}
