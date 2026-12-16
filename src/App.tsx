import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { BreakScreen } from './components/BreakScreen';
import { ExamSetupScreen } from './components/ExamSetupScreen';
import { ExamWorkspace } from './components/ExamWorkspace';
import { HomeScreen } from './components/HomeScreen';
import { ReviewSummaryScreen } from './components/ReviewSummaryScreen';
import { DEMO_EXAM } from './data/demoExam';
import {
  ExamConfig,
  ExamMode,
  ExamProgressBadge,
  ExamSessionState,
  HighlightRange,
  LoadedExam,
  Question,
  TimerMode,
  UIPreferences,
} from './types/exam';
import { buildAttemptSnapshot } from './utils/analyticsEngine';
import {
  buildBackupArchive,
  mergeBackupWithLocal,
  parseAndValidateBackup,
} from './utils/backupEngine';
import {
  describeUpdate,
  diffExamVersions,
  hasChanges,
  reconcileSession,
  rescoreAttempt,
} from './utils/bankUpdate';
import {
  completeCurrentBlock,
  computeProgressBadge,
  createDefaultExamConfig,
  createExamSession,
  normalizeFolderPath,
  parseQuestionBankEntries,
  startNextBlock,
  tickBlockTimer,
  tickBreakTimer,
  VirtualBankFile,
} from './utils/examEngine';
import {
  loadVaultExamsForScope,
  removeExamFromLocalVault,
  saveExamToLocalVault,
} from './utils/localVault';
import {
  clearAnalyticsHistory,
  clearExamSession,
  loadAllExamNotes,
  loadAllExamSessions,
  loadAnalyticsHistory,
  loadExamNotes,
  loadExamSession,
  loadUIPreferences,
  replaceAnalyticsHistory,
  saveExamNotes,
  saveExamSession,
  saveUIPreferences,
  setActiveStorageScope,
  upsertAnalyticsAttempt,
} from './utils/storage';

type AppRoute =
  | { view: 'home' }
  | { view: 'analytics'; initialExamId?: string | 'all' }
  | { view: 'setup'; examId: string }
  | { view: 'session'; examId: string; subView?: 'in_block_review' };

const LOCAL_SCOPE = 'guest';

function collectExamImageBlobs(
  rawExam: LoadedExam,
  imageFileByLowerPath: Map<string, File>
): Map<string, Blob> {
  const blobs = new Map<string, Blob>();
  for (const q of rawExam.questions) {
    for (const img of q.images ?? []) {
      const clean = img.file.replace(/\\/g, '/').replace(/^\/+/, '');
      const matched = imageFileByLowerPath.get(clean.toLowerCase());
      if (matched) {
        blobs.set(clean, matched);
      }
    }
  }
  return blobs;
}

export default function App() {
  const [exams, setExams] = useState<LoadedExam[]>([DEMO_EXAM]);
  const [route, setRoute] = useState<AppRoute>({ view: 'home' });
  const [activeSession, setActiveSession] = useState<ExamSessionState | null>(
    null
  );
  const [activeNotes, setActiveNotes] = useState<string>('');
  const [isPaused, setIsPaused] = useState(false);

  const [prefs, setPrefs] = useState<UIPreferences>(() => loadUIPreferences());
  const [folderError, setFolderError] = useState<string | null>(null);
  const [folderNotice, setFolderNotice] = useState<string | null>(null);
  const [isLoadingFolder, setIsLoadingFolder] = useState(false);
  const [progressVersion, setProgressVersion] = useState(0);
  const [summaryTab, setSummaryTab] = useState<'report' | 'items'>('report');

  const objectUrlsRef = useRef<string[]>([]);
  const examsRef = useRef<LoadedExam[]>([]);
  examsRef.current = exams;
  const isInBlockReviewRef = useRef(false);
  isInBlockReviewRef.current =
    route.view === 'session' && route.subView === 'in_block_review';
  const lastAnalyticsSyncRef = useRef<string>('');

  const revokeManagedObjectUrls = useCallback(() => {
    for (const url of objectUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    objectUrlsRef.current = [];
  }, []);

  const refreshExamsFromVault = useCallback(async () => {
    try {
      const vault = await loadVaultExamsForScope(LOCAL_SCOPE);
      revokeManagedObjectUrls();
      objectUrlsRef.current = vault.createdUrls;
      setExams([DEMO_EXAM, ...vault.exams]);
      return vault;
    } catch {
      setExams([DEMO_EXAM]);
      return null;
    }
  }, [revokeManagedObjectUrls]);

  // Apply Tailwind dark class to <html> and persist UI preferences locally
  useEffect(() => {
    const root = document.documentElement;
    if (prefs.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveUIPreferences(prefs);
  }, [prefs]);

  // Cleanup Blob URLs on unmount
  useEffect(() => {
    return () => {
      revokeManagedObjectUrls();
    };
  }, [revokeManagedObjectUrls]);

  // Hydrate saved exams from IndexedDB local vault on startup
  useEffect(() => {
    let cancelled = false;
    setActiveStorageScope(LOCAL_SCOPE);

    const hydrateLocalVault = async () => {
      await refreshExamsFromVault();
      if (cancelled) return;
      setProgressVersion((v) => v + 1);
    };

    void hydrateLocalVault();
    return () => {
      cancelled = true;
    };
  }, [refreshExamsFromVault]);

  // Optional ?autostart=1 support for direct workspace launch
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const existing = loadExamSession(DEMO_EXAM.exam_id);
      const session =
        existing ??
        createExamSession(
          DEMO_EXAM,
          createDefaultExamConfig(DEMO_EXAM.questions, 'all')
        );
      saveExamSession(session);
      setActiveSession(session);
      setActiveNotes(loadExamNotes(DEMO_EXAM.exam_id));
      setRoute({ view: 'session', examId: DEMO_EXAM.exam_id });
    }
  }, []);

  const examMap = useMemo(() => {
    const map = new Map<string, LoadedExam>();
    for (const ex of exams) {
      map.set(ex.exam_id, ex);
    }
    return map;
  }, [exams]);

  const activeExam = useMemo(() => {
    if (route.view === 'home' || route.view === 'analytics') return null;
    return examMap.get(route.examId) ?? null;
  }, [route, examMap]);

  const activeQuestionMap = useMemo(() => {
    const map = new Map<string, Question>();
    if (activeExam) {
      for (const q of activeExam.questions) {
        map.set(q.id, q);
      }
    }
    return map;
  }, [activeExam]);

  // Saved progress badges for HomeScreen
  const progressByExam = useMemo(() => {
    void progressVersion;
    const record: Record<string, ExamProgressBadge | null> = {};
    for (const ex of exams) {
      const saved = loadExamSession(ex.exam_id, LOCAL_SCOPE);
      const qMap = new Map(ex.questions.map((q) => [q.id, q]));
      record[ex.exam_id] = computeProgressBadge(saved, qMap);
    }
    return record;
  }, [exams, progressVersion]);

  // Persist activeSession locally and sync analytics only on meaningful state transitions (not 1s ticks)
  useEffect(() => {
    if (!activeSession) return;
    saveExamSession(activeSession, LOCAL_SCOPE);

    const hasCompletedBlock =
      activeSession.phase === 'summary' ||
      activeSession.phase === 'review' ||
      activeSession.blocks.some((b) => b.status === 'completed');

    if (!hasCompletedBlock) return;

    const syncKey = [
      activeSession.examId,
      activeSession.startedAt,
      activeSession.phase,
      activeSession.completedAt ?? '',
      activeSession.blocks.map((b) => `${b.status}:${b.completedAt ?? ''}`).join(','),
      JSON.stringify(activeSession.answers),
      JSON.stringify(activeSession.marked),
    ].join('|');

    if (syncKey === lastAnalyticsSyncRef.current) return;

    const ex = examMap.get(activeSession.examId);
    if (ex) {
      lastAnalyticsSyncRef.current = syncKey;
      const attemptSnap = buildAttemptSnapshot(ex, activeSession);
      upsertAnalyticsAttempt(attemptSnap, LOCAL_SCOPE);
    }
  }, [activeSession, examMap]);

  // Active Block Timer Loop (ticks every 1s during active exam phase)
  useEffect(() => {
    if (
      route.view !== 'session' ||
      !activeSession ||
      activeSession.phase !== 'exam' ||
      isPaused
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveSession((prev) => {
        if (!prev || prev.phase !== 'exam') return prev;
        const currBlock = prev.blocks[prev.currentBlockIndex];
        if (!currBlock || currBlock.status === 'completed') return prev;

        const { block: nextBlock, autoSubmitted } = tickBlockTimer(
          currBlock,
          prev.config.examMode,
          prev.config.timerMode
        );

        const nextBlocks = prev.blocks.map((b, idx) =>
          idx === prev.currentBlockIndex ? nextBlock : b
        );

        const qid = !isInBlockReviewRef.current
          ? currBlock.questionIds[prev.currentItemIndex]
          : undefined;
        const updated: ExamSessionState = {
          ...prev,
          blocks: nextBlocks,
          questionSeconds: qid
            ? {
                ...(prev.questionSeconds ?? {}),
                [qid]: (prev.questionSeconds?.[qid] ?? 0) + 1,
              }
            : prev.questionSeconds,
          updatedAt: Date.now(),
        };

        if (autoSubmitted) {
          return completeCurrentBlock(updated, true);
        }

        return updated;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    route.view,
    activeSession?.phase,
    activeSession?.currentBlockIndex,
    isPaused,
  ]);

  // Shared Break Pool Timer Loop (ticks every 1s while breakRunning on break screen)
  useEffect(() => {
    if (
      route.view !== 'session' ||
      !activeSession ||
      activeSession.phase !== 'break' ||
      !activeSession.breakRunning
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveSession((prev) => {
        if (!prev || prev.phase !== 'break' || !prev.breakRunning) return prev;
        const tick = tickBreakTimer(
          prev.remainingBreakSeconds,
          prev.breakOvertimeSeconds,
          prev.config.timerMode
        );
        const shouldStop =
          tick.poolExhausted && prev.config.timerMode === 'strict';
        return {
          ...prev,
          remainingBreakSeconds: tick.remainingBreakSeconds,
          breakOvertimeSeconds: tick.breakOvertimeSeconds,
          breakRunning: shouldStop ? false : prev.breakRunning,
          updatedAt: Date.now(),
        };
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [route.view, activeSession?.phase, activeSession?.breakRunning]);

  // Local nbme_bank/ Folder Loader (saves full-resolution exams & images to IndexedDB)
  const handleLoadFolder = useCallback(
    async (fileList: FileList) => {
      setFolderError(null);
      setFolderNotice(null);
      setIsLoadingFolder(true);

      try {
        const files = Array.from(fileList);
        const virtualFiles: VirtualBankFile[] = [];
        const tempUrls: string[] = [];
        const imageFileByLowerPath = new Map<string, File>();

        for (const file of files) {
          const rawRel =
            (file as File & { webkitRelativePath?: string })
              .webkitRelativePath || file.name;
          const relativePath = normalizeFolderPath(rawRel);
          const lower = relativePath.toLowerCase();

          if (lower.endsWith('.json')) {
            const text = await file.text();
            virtualFiles.push({ relativePath, text });
          } else if (
            lower.endsWith('.png') ||
            lower.endsWith('.jpg') ||
            lower.endsWith('.jpeg') ||
            lower.endsWith('.webp') ||
            lower.endsWith('.gif') ||
            lower.endsWith('.svg')
          ) {
            const objectUrl = URL.createObjectURL(file);
            tempUrls.push(objectUrl);
            virtualFiles.push({ relativePath, objectUrl });
            imageFileByLowerPath.set(lower, file);
          }
        }

        const parsed = parseQuestionBankEntries(virtualFiles);
        // Temporary parse URLs are no longer needed once persisted to IndexedDB
        for (const u of tempUrls) {
          URL.revokeObjectURL(u);
        }

        for (const rawExam of parsed.rawExams) {
          const examBlobs = collectExamImageBlobs(rawExam, imageFileByLowerPath);
          await saveExamToLocalVault(LOCAL_SCOPE, rawExam, examBlobs);
        }

        // Updated bank: keep progress (sessions and history are keyed by
        // exam id + question id), repair what no longer fits, re-score keys.
        const updateLines: string[] = [];
        let history = loadAnalyticsHistory(LOCAL_SCOPE);
        let historyChanged = false;
        for (const newExam of parsed.exams) {
          const oldExam = examsRef.current.find((e) => e.exam_id === newExam.exam_id);
          const saved = loadExamSession(newExam.exam_id, LOCAL_SCOPE);
          const hasHistory = history.some((r) => r.examId === newExam.exam_id);
          if (!oldExam && !saved && !hasHistory) continue;

          const diff = oldExam ? diffExamVersions(oldExam, newExam) : null;
          let repair: { droppedQuestions: number; clearedAnswers: number } | undefined;
          if (saved) {
            const fixed = reconcileSession(saved, newExam);
            repair = fixed;
            if (fixed.session !== saved) {
              saveExamSession(fixed.session, LOCAL_SCOPE);
              setActiveSession((prev) =>
                prev && prev.examId === newExam.exam_id ? fixed.session : prev
              );
            }
          }
          let rescored = 0;
          if (hasHistory && (!diff || hasChanges(diff))) {
            history = history.map((r) => {
              if (r.examId !== newExam.exam_id) return r;
              rescored++;
              return rescoreAttempt(r, newExam);
            });
            historyChanged = true;
          }
          const repaired = Boolean(repair && (repair.droppedQuestions || repair.clearedAnswers));
          if (diff && (hasChanges(diff) || repaired)) {
            updateLines.push(describeUpdate(newExam.title, diff, repair, rescored));
          }
        }
        if (historyChanged) replaceAnalyticsHistory(history, LOCAL_SCOPE);

        await refreshExamsFromVault();
        setProgressVersion((v) => v + 1);

        const totalItems = parsed.rawExams.reduce(
          (sum, ex) => sum + ex.questions.length,
          0
        );
        const warningSuffix =
          parsed.warnings.length > 0
            ? ` (${parsed.warnings.length} warning${
                parsed.warnings.length > 1 ? 's' : ''
              }: ${parsed.warnings[0]})`
            : '';

        setFolderNotice(
          `Saved ${parsed.rawExams.length} exam${
            parsed.rawExams.length === 1 ? '' : 's'
          } (${totalItems} items, ${imageFileByLowerPath.size} clinical images) to your browser vault—they will stay loaded after closing the tab or restarting. Your saved progress was kept.${
            updateLines.length ? ` Updates: ${updateLines.join(' · ')}.` : ''
          }${warningSuffix}`
        );
      } catch (err) {
        setFolderError(
          err instanceof Error
            ? err.message
            : 'Failed to read the selected local folder.'
        );
      } finally {
        setIsLoadingFolder(false);
      }
    },
    [refreshExamsFromVault]
  );

  // Remove a saved local exam from IndexedDB
  const handleRemoveSavedExam = useCallback(
    async (examId: string) => {
      if (examId === DEMO_EXAM.exam_id) return;
      setFolderError(null);
      try {
        await removeExamFromLocalVault(LOCAL_SCOPE, examId);
        clearExamSession(examId, LOCAL_SCOPE);
        if (activeSession?.examId === examId) {
          setActiveSession(null);
        }
        await refreshExamsFromVault();
        setProgressVersion((v) => v + 1);
        setFolderNotice(`Removed saved examination "${examId}".`);
      } catch (err) {
        setFolderError(
          err instanceof Error
            ? `Unable to remove exam: ${err.message}`
            : 'Unable to remove saved examination.'
        );
      }
    },
    [activeSession, refreshExamsFromVault]
  );

  // Portable JSON Backup Export
  const handleExportBackup = useCallback(() => {
    setFolderError(null);
    const archive = buildBackupArchive({
      sessions: loadAllExamSessions(LOCAL_SCOPE),
      notes: loadAllExamNotes(LOCAL_SCOPE),
      analyticsHistory: loadAnalyticsHistory(LOCAL_SCOPE),
      preferences: prefs,
    });
    const blob = new Blob([JSON.stringify(archive, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nbme-portal-backup-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setFolderNotice(
      `Exported backup JSON (${archive.sessions.length} session${archive.sessions.length === 1 ? '' : 's'}, ${archive.analyticsHistory.length} analytics record${archive.analyticsHistory.length === 1 ? '' : 's'}).`
    );
  }, [prefs]);

  // Portable JSON Backup Import
  const handleImportBackup = useCallback(async (file: File) => {
    setFolderError(null);
    setFolderNotice(null);
    try {
      const rawText = await file.text();
      const incoming = parseAndValidateBackup(rawText);
      const merged = mergeBackupWithLocal(
        {
          sessions: loadAllExamSessions(LOCAL_SCOPE),
          notes: loadAllExamNotes(LOCAL_SCOPE),
          analyticsHistory: loadAnalyticsHistory(LOCAL_SCOPE),
        },
        incoming
      );

      for (const sess of merged.mergedSessions) {
        saveExamSession(sess, LOCAL_SCOPE, true);
      }
      for (const [exId, noteText] of Object.entries(merged.mergedNotes)) {
        saveExamNotes(exId, noteText, LOCAL_SCOPE);
      }
      replaceAnalyticsHistory(merged.mergedHistory, LOCAL_SCOPE);
      if (incoming.preferences) {
        setPrefs(incoming.preferences);
      }

      setProgressVersion((v) => v + 1);
      setFolderNotice(
        `Imported backup: ${merged.importedSessionsCount} session${merged.importedSessionsCount === 1 ? '' : 's'}, ${merged.importedNotesCount} note${merged.importedNotesCount === 1 ? '' : 's'}, and ${merged.importedAttemptsCount} analytics record${merged.importedAttemptsCount === 1 ? '' : 's'} merged.`
      );
    } catch (err) {
      setFolderError(
        err instanceof Error
          ? err.message
          : 'Unable to import backup file.'
      );
    }
  }, []);

  const handleSelectExamForSetup = (examId: string) => {
    setIsPaused(false);
    setRoute({ view: 'setup', examId });
  };

  const handleStartConfiguredExam = (exam: LoadedExam, config: ExamConfig) => {
    const newSession = createExamSession(exam, config);
    saveExamSession(newSession, LOCAL_SCOPE);
    setActiveSession(newSession);
    setActiveNotes(loadExamNotes(exam.exam_id, LOCAL_SCOPE));
    setIsPaused(false);
    setSummaryTab('report');
    setProgressVersion((v) => v + 1);
    setRoute({ view: 'session', examId: exam.exam_id });
  };

  const handleResumeExam = (examId: string) => {
    const saved = loadExamSession(examId, LOCAL_SCOPE);
    if (!saved) {
      handleSelectExamForSetup(examId);
      return;
    }
    const resumed = { ...saved, breakRunning: false };
    setActiveSession(resumed);
    setActiveNotes(loadExamNotes(examId, LOCAL_SCOPE));
    setIsPaused(false);
    setSummaryTab('report');
    setRoute({ view: 'session', examId });
  };

  const handleResetExam = (examId: string) => {
    clearExamSession(examId, LOCAL_SCOPE);
    if (activeSession?.examId === examId) {
      setActiveSession(null);
    }
    setSummaryTab('report');
    setProgressVersion((v) => v + 1);
  };

  const handleReturnHome = () => {
    setIsPaused(false);
    if (activeSession?.breakRunning) {
      setActiveSession((prev) =>
        prev ? { ...prev, breakRunning: false } : prev
      );
    }
    setProgressVersion((v) => v + 1);
    setRoute({ view: 'home' });
  };

  const handleOpenAnalytics = (initialExamId: string | 'all' = 'all') => {
    setIsPaused(false);
    setProgressVersion((v) => v + 1);
    setRoute({ view: 'analytics', initialExamId });
  };

  const handleReviewMissedItemFromAnalytics = (
    examId: string,
    blockIndex: number,
    itemIndex: number
  ) => {
    const saved = loadExamSession(examId, LOCAL_SCOPE);
    if (!saved || !examMap.has(examId)) return;
    const targetBlock = saved.blocks[blockIndex];
    const examFinished =
      saved.phase === 'summary' ||
      (saved.phase === 'review' && !saved.midReview);
    if (!targetBlock || (targetBlock.status !== 'completed' && !examFinished)) {
      return;
    }
    const unfinished = saved.phase === 'exam' || saved.phase === 'break';
    const nextSession: ExamSessionState = {
      ...saved,
      midReview: unfinished
        ? {
            resumePhase: saved.phase as 'exam' | 'break',
            blockIndex: saved.currentBlockIndex,
            itemIndex: saved.currentItemIndex,
          }
        : saved.midReview,
      phase: 'review',
      currentBlockIndex: blockIndex,
      currentItemIndex: itemIndex,
      breakRunning: false,
    };
    saveExamSession(nextSession, LOCAL_SCOPE);
    setActiveSession(nextSession);
    setActiveNotes(loadExamNotes(examId, LOCAL_SCOPE));
    setIsPaused(false);
    setRoute({ view: 'session', examId });
  };

  const handleChangeNotes = (next: string) => {
    setActiveNotes(next);
    if (activeExam) {
      saveExamNotes(activeExam.exam_id, next, LOCAL_SCOPE);
    }
  };

  // Interactive Question State Handlers
  const handleSelectAnswer = (questionId: string, letter: string) => {
    setActiveSession((prev) =>
      prev
        ? {
            ...prev,
            answers: { ...prev.answers, [questionId]: letter },
            firstAnswers: prev.firstAnswers?.[questionId]
              ? prev.firstAnswers
              : { ...(prev.firstAnswers ?? {}), [questionId]: letter },
          }
        : prev
    );
  };

  const handleToggleMark = (questionId: string) => {
    setActiveSession((prev) =>
      prev
        ? {
            ...prev,
            marked: { ...prev.marked, [questionId]: !prev.marked[questionId] },
          }
        : prev
    );
  };

  const handleToggleStrikethrough = (questionId: string, letter: string) => {
    setActiveSession((prev) => {
      if (!prev) return prev;
      const existing = prev.strikethroughs[questionId] ?? [];
      const nextList = existing.includes(letter)
        ? existing.filter((l) => l !== letter)
        : [...existing, letter];
      return {
        ...prev,
        strikethroughs: { ...prev.strikethroughs, [questionId]: nextList },
      };
    });
  };

  const handleChangeHighlights = (
    questionId: string,
    nextRanges: HighlightRange[]
  ) => {
    setActiveSession((prev) =>
      prev
        ? {
            ...prev,
            highlights: { ...prev.highlights, [questionId]: nextRanges },
          }
        : prev
    );
  };

  const handleChangeQuestionNote = (questionId: string, note: string) => {
    setActiveSession((prev) =>
      prev
        ? {
            ...prev,
            questionNotes: { ...(prev.questionNotes ?? {}), [questionId]: note },
          }
        : prev
    );
  };

  const handleCheckTutorAnswer = (questionId: string) => {
    setActiveSession((prev) =>
      prev
        ? {
            ...prev,
            checkedQuestions: { ...prev.checkedQuestions, [questionId]: true },
          }
        : prev
    );
  };

  const handleEndCurrentBlock = () => {
    setIsPaused(false);
    setSummaryTab('report');
    setActiveSession((prev) => (prev ? completeCurrentBlock(prev, false) : prev));
    if (route.view === 'session') {
      setRoute({ view: 'session', examId: route.examId });
    }
  };

  const handleBeginNextBlock = () => {
    setIsPaused(false);
    setActiveSession((prev) => (prev ? startNextBlock(prev) : prev));
  };

  // Mid-exam review: look at submitted blocks without finishing the exam
  const handleOpenMidReview = () => {
    setIsPaused(false);
    setSummaryTab('report');
    setActiveSession((prev) => {
      if (!prev || (prev.phase !== 'exam' && prev.phase !== 'break')) return prev;
      return {
        ...prev,
        midReview: {
          resumePhase: prev.phase,
          blockIndex: prev.currentBlockIndex,
          itemIndex: prev.currentItemIndex,
        },
        phase: 'interim',
        breakRunning: false,
        updatedAt: Date.now(),
      };
    });
    if (route.view === 'session') {
      setRoute({ view: 'session', examId: route.examId });
    }
  };

  const handleResumeFromMidReview = () => {
    setActiveSession((prev) => {
      if (!prev || !prev.midReview) return prev;
      const { resumePhase, blockIndex, itemIndex } = prev.midReview;
      return {
        ...prev,
        phase: resumePhase,
        currentBlockIndex: blockIndex,
        currentItemIndex: itemIndex,
        midReview: undefined,
        updatedAt: Date.now(),
      };
    });
  };

  const handleChangeExamMode = (examMode: ExamMode) => {
    setActiveSession((prev) =>
      prev ? { ...prev, config: { ...prev.config, examMode } } : prev
    );
  };

  const handleChangeTimerMode = (timerMode: TimerMode) => {
    setActiveSession((prev) =>
      prev ? { ...prev, config: { ...prev.config, timerMode } } : prev
    );
  };

  const handleEndExamEarly = () => {
    setIsPaused(false);
    setSummaryTab('report');
    const now = Date.now();
    setActiveSession((prev) =>
      prev
        ? {
            ...prev,
            phase: 'summary',
            midReview: undefined,
            breakRunning: false,
            completedAt: now,
            updatedAt: now,
          }
        : prev
    );
  };

  // RENDER ROUTING
  if (route.view === 'analytics') {
    void progressVersion;
    const allSavedSessions = loadAllExamSessions(LOCAL_SCOPE);
    const persistedHistory = loadAnalyticsHistory(LOCAL_SCOPE);
    return (
      <AnalyticsDashboard
        exams={exams}
        activeSessions={allSavedSessions}
        persistedHistory={persistedHistory}
        initialExamId={route.initialExamId ?? 'all'}
        darkMode={prefs.darkMode}
        onToggleDarkMode={() =>
          setPrefs((p) => ({ ...p, darkMode: !p.darkMode }))
        }
        onBackHome={handleReturnHome}
        onStartDemoExam={() => handleSelectExamForSetup(DEMO_EXAM.exam_id)}
        onReviewMissedItem={handleReviewMissedItemFromAnalytics}
        onClearHistory={() => {
          clearAnalyticsHistory(LOCAL_SCOPE);
          setProgressVersion((v) => v + 1);
        }}
      />
    );
  }

  if (route.view === 'home' || !activeExam) {
    return (
      <HomeScreen
        exams={exams}
        progressByExam={progressByExam}
        darkMode={prefs.darkMode}
        onToggleDarkMode={() =>
          setPrefs((p) => ({ ...p, darkMode: !p.darkMode }))
        }
        onLoadFolder={handleLoadFolder}
        onSelectExamForSetup={handleSelectExamForSetup}
        onResumeExam={handleResumeExam}
        onResetExam={handleResetExam}
        onRemoveSavedExam={handleRemoveSavedExam}
        onOpenAnalytics={() => handleOpenAnalytics('all')}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        folderError={folderError}
        folderNotice={folderNotice}
        isLoadingFolder={isLoadingFolder}
      />
    );
  }

  if (route.view === 'setup') {
    return (
      <ExamSetupScreen
        exam={activeExam}
        hasExistingSession={Boolean(progressByExam[activeExam.exam_id])}
        darkMode={prefs.darkMode}
        onToggleDarkMode={() =>
          setPrefs((p) => ({ ...p, darkMode: !p.darkMode }))
        }
        onBack={handleReturnHome}
        onStartExam={(config) => handleStartConfiguredExam(activeExam, config)}
      />
    );
  }

  // Session View
  if (!activeSession) {
    return null;
  }

  // Inter-Block Break Screen
  if (activeSession.phase === 'break') {
    return (
      <BreakScreen
        exam={activeExam}
        session={activeSession}
        darkMode={prefs.darkMode}
        onToggleDarkMode={() =>
          setPrefs((p) => ({ ...p, darkMode: !p.darkMode }))
        }
        onToggleBreakRunning={() =>
          setActiveSession((prev) =>
            prev ? { ...prev, breakRunning: !prev.breakRunning } : prev
          )
        }
        onBeginNextBlock={handleBeginNextBlock}
        onEndExamEarly={handleEndExamEarly}
        onReturnHome={handleReturnHome}
        onOpenMidReview={handleOpenMidReview}
        onChangeExamMode={handleChangeExamMode}
        onChangeTimerMode={handleChangeTimerMode}
      />
    );
  }

  // Mid-exam review grid + interim score report (completed blocks only)
  if (activeSession.phase === 'interim') {
    return (
      <ReviewSummaryScreen
        key="interim"
        exam={activeExam}
        session={activeSession}
        questionMap={activeQuestionMap}
        mode="interim"
        activeTab={summaryTab}
        onChangeTab={setSummaryTab}
        darkMode={prefs.darkMode}
        onToggleDarkMode={() =>
          setPrefs((p) => ({ ...p, darkMode: !p.darkMode }))
        }
        onSelectQuestion={(blockIdx, itemIdx) =>
          setActiveSession((prev) =>
            prev && prev.blocks[blockIdx]?.status === 'completed'
              ? {
                  ...prev,
                  phase: 'review',
                  currentBlockIndex: blockIdx,
                  currentItemIndex: itemIdx,
                }
              : prev
          )
        }
        onResumeExam={handleResumeFromMidReview}
        onReturnHome={handleReturnHome}
        onResetAndRestart={() => {
          handleResetExam(activeExam.exam_id);
          setRoute({ view: 'setup', examId: activeExam.exam_id });
        }}
      />
    );
  }

  // Final Score Summary Screen
  if (activeSession.phase === 'summary') {
    return (
      <ReviewSummaryScreen
        key="final_summary"
        exam={activeExam}
        session={activeSession}
        questionMap={activeQuestionMap}
        mode="final_summary"
        activeTab={summaryTab}
        onChangeTab={setSummaryTab}
        darkMode={prefs.darkMode}
        onToggleDarkMode={() =>
          setPrefs((p) => ({ ...p, darkMode: !p.darkMode }))
        }
        onSelectQuestion={(blockIdx, itemIdx) =>
          setActiveSession((prev) =>
            prev
              ? {
                  ...prev,
                  phase: 'review',
                  currentBlockIndex: blockIdx,
                  currentItemIndex: itemIdx,
                }
              : prev
          )
        }
        onOpenAnalytics={() => handleOpenAnalytics(activeExam.exam_id)}
        onReturnHome={handleReturnHome}
        onResetAndRestart={() => {
          handleResetExam(activeExam.exam_id);
          setRoute({ view: 'setup', examId: activeExam.exam_id });
        }}
      />
    );
  }

  // In-Block Review Grid Screen (triggered via Settings -> Review Block Grid or last-item CTA)
  if (activeSession.phase === 'exam' && route.subView === 'in_block_review') {
    return (
      <ReviewSummaryScreen
        key="in_block_review"
        exam={activeExam}
        session={activeSession}
        questionMap={activeQuestionMap}
        mode="in_block_review"
        darkMode={prefs.darkMode}
        onToggleDarkMode={() =>
          setPrefs((p) => ({ ...p, darkMode: !p.darkMode }))
        }
        onSelectQuestion={(_blockIdx, itemIdx) => {
          setActiveSession((prev) =>
            prev ? { ...prev, currentItemIndex: itemIdx } : prev
          );
          setRoute({ view: 'session', examId: activeExam.exam_id });
        }}
        onReturnToActiveBlock={() =>
          setRoute({ view: 'session', examId: activeExam.exam_id })
        }
        onSubmitActiveBlock={handleEndCurrentBlock}
        onReturnHome={handleReturnHome}
        onResetAndRestart={() => {
          handleResetExam(activeExam.exam_id);
          setRoute({ view: 'setup', examId: activeExam.exam_id });
        }}
      />
    );
  }

  // Active Exam Workspace OR Post-Exam Item Review Workspace
  return (
    <ExamWorkspace
      exam={activeExam}
      session={activeSession}
      questionMap={activeQuestionMap}
      isReviewMode={activeSession.phase === 'review'}
      darkMode={prefs.darkMode}
      textScale={prefs.textScale}
      showStrikeoutButton={prefs.showStrikeoutButton}
      notes={activeNotes}
      isPaused={isPaused}
      onToggleDarkMode={() =>
        setPrefs((p) => ({ ...p, darkMode: !p.darkMode }))
      }
      onChangeTextScale={(next) => setPrefs((p) => ({ ...p, textScale: next }))}
      onToggleShowStrikeoutButton={() =>
        setPrefs((p) => ({
          ...p,
          showStrikeoutButton: !p.showStrikeoutButton,
        }))
      }
      onSelectAnswer={handleSelectAnswer}
      onToggleMark={handleToggleMark}
      onToggleStrikethrough={handleToggleStrikethrough}
      onChangeHighlights={handleChangeHighlights}
      onChangeQuestionNote={handleChangeQuestionNote}
      onCheckTutorAnswer={handleCheckTutorAnswer}
      onNavigateItem={(nextIdx) =>
        setActiveSession((prev) =>
          prev ? { ...prev, currentItemIndex: nextIdx } : prev
        )
      }
      onOpenReviewScreen={() =>
        setRoute({
          view: 'session',
          examId: activeExam.exam_id,
          subView: 'in_block_review',
        })
      }
      onTogglePause={() => setIsPaused((p) => !p)}
      onEndBlock={handleEndCurrentBlock}
      onChangeNotes={handleChangeNotes}
      onReturnToSummary={() =>
        setActiveSession((prev) =>
          prev ? { ...prev, phase: prev.midReview ? 'interim' : 'summary' } : prev
        )
      }
      onChangeExamMode={handleChangeExamMode}
      onChangeTimerMode={handleChangeTimerMode}
      onOpenMidReview={handleOpenMidReview}
    />
  );
}
