import React, { useMemo, useState } from 'react';
import { InlineText } from './MarkdownRenderer';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  Moon,
  Play,
  Sun,
  Target,
  Trash2,
  TrendingDown,
  XCircle,
} from 'lucide-react';
import {
  CompletedAttemptRecord,
  ExamSessionState,
  LoadedExam,
} from '../types/exam';
import {
  AnalyticsDimension,
  AnalyticsScope,
  computeAnalyticsDashboard,
} from '../utils/analyticsEngine';
import { formatOvertime, formatTime } from '../utils/examEngine';
import { buildAttemptSnapshot } from '../utils/analyticsEngine';
import { combinedReadiness, equatePercent } from '../utils/scoreModel';

interface AnalyticsDashboardProps {
  exams: LoadedExam[];
  activeSessions: ExamSessionState[];
  persistedHistory: CompletedAttemptRecord[];
  initialExamId?: string | 'all';
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onBackHome: () => void;
  onStartDemoExam: () => void;
  onReviewMissedItem: (examId: string, blockIndex: number, itemIndex: number) => void;
  onClearHistory: () => void;
}

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  exams,
  activeSessions,
  persistedHistory,
  initialExamId = 'all',
  darkMode,
  onToggleDarkMode,
  onBackHome,
  onStartDemoExam,
  onReviewMissedItem,
  onClearHistory,
}) => {
  const [selectedExamId, setSelectedExamId] = useState<string | 'all'>(initialExamId);
  const [dimension, setDimension] = useState<AnalyticsDimension>('discipline');
  const [scope, setScope] = useState<AnalyticsScope>('completed_blocks');
  const [focusedCategory, setFocusedCategory] = useState<string | null>(null);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);

  const data = useMemo(
    () =>
      computeAnalyticsDashboard(exams, activeSessions, persistedHistory, {
        examId: selectedExamId,
        dimension,
        scope,
      }),
    [exams, activeSessions, persistedHistory, selectedExamId, dimension, scope]
  );

  // Cross-form readiness: recency-weighted pass likelihood over recent attempts
  const readiness = useMemo(() => {
    const byId = new Map<string, CompletedAttemptRecord>();
    for (const r of persistedHistory) byId.set(r.attemptId, r);
    const examMap = new Map(exams.map((e) => [e.exam_id, e]));
    for (const sess of activeSessions) {
      const ex = examMap.get(sess.examId);
      if (ex) {
        const snap = buildAttemptSnapshot(ex, sess);
        byId.set(snap.attemptId, snap);
      }
    }
    const attempts = Array.from(byId.values())
      .filter((a) => a.examId !== 'nbme_demo')
      .map((a) => {
        const done = new Set(a.blocks.filter((b) => b.status === 'completed').map((b) => b.blockIndex));
        const items = a.items.filter((i) => done.has(i.blockIndex));
        return {
          title: a.examTitle,
          examId: a.examId,
          correct: items.filter((i) => i.isCorrect).length,
          items: items.length,
          timestamp: a.completedAt ?? a.updatedAt,
        };
      })
      .filter((a) => a.items >= 40);
    const result = combinedReadiness(attempts);
    return result ? { ...result, attempts: attempts.sort((x, y) => x.timestamp - y.timestamp).slice(-4) } : null;
  }, [persistedHistory, activeSessions, exams]);

  // If user switches exam or dimension and focusedCategory no longer exists, clear it smoothly
  const activeFocusedCategory = useMemo(() => {
    if (!focusedCategory) return null;
    const exists = data.categoryBreakdown.some((c) => c.name === focusedCategory);
    return exists ? focusedCategory : null;
  }, [focusedCategory, data.categoryBreakdown]);

  const displayedMissedItems = useMemo(() => {
    if (!activeFocusedCategory) return data.missedItems;
    return data.missedItems.filter((item) =>
      dimension === 'discipline'
        ? item.discipline === activeFocusedCategory
        : item.system === activeFocusedCategory
    );
  }, [data.missedItems, activeFocusedCategory, dimension]);

  const hasAnyData = data.kpis.totalEvaluated > 0;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0c1420] text-slate-900 dark:text-slate-100">
      {/* Institutional USMLE Header Bar (#1c4872) */}
      <header className="bg-[#1c4872] dark:bg-[#082c45] text-white border-b border-[#143a5e]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] border border-white/30 text-xs font-medium text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Back to Exams
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <BarChart3 className="w-4 h-4 text-sky-200 shrink-0" aria-hidden="true" />
              <span className="text-base font-semibold tracking-tight truncate">
                Performance Analytics
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {persistedHistory.length > 0 &&
              (confirmClearHistory ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClearHistory();
                      setConfirmClearHistory(false);
                    }}
                    className="px-2.5 py-1.5 rounded-[2px] bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirm Clear History
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearHistory(false)}
                    className="px-2.5 py-1.5 rounded-[2px] border border-white/30 text-xs hover:bg-white/10 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearHistory(true)}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-[2px] border border-white/25 text-white/90 hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Clear Past History
                </button>
              ))}

            <button
              type="button"
              onClick={onToggleDarkMode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-[2px] border border-white/30 text-white hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
              aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {darkMode ? (
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {darkMode ? 'Light' : 'Dark'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 space-y-8">
        {/* Title & Interactive Filter Controls */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Diagnostic Score &amp; Weak-Area Analysis
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Category accuracy across disciplines and organ systems, block-by-block score trends,
              and targeted weak-area diagnostics derived from your incorrect answers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {/* Exam Filter */}
            <div className="flex items-center gap-2">
              <label
                htmlFor="analytics-exam-filter"
                className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap"
              >
                Exam
              </label>
              <select
                id="analytics-exam-filter"
                value={selectedExamId}
                onChange={(e) => {
                  setSelectedExamId(e.target.value);
                  setFocusedCategory(null);
                }}
                className="px-3 py-1.5 text-xs font-medium rounded-[2px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131f30] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1c4872]"
              >
                <option value="all">All Examinations</option>
                {data.availableExams.map((ex) => (
                  <option key={ex.examId} value={ex.examId}>
                    {ex.examTitle}
                  </option>
                ))}
              </select>
            </div>

            {/* Category Dimension Switcher */}
            <div
              role="tablist"
              aria-label="Category Dimension"
              className="flex items-center gap-1 p-1 bg-slate-200/80 dark:bg-slate-800 rounded-[3px]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={dimension === 'discipline'}
                onClick={() => {
                  setDimension('discipline');
                  setFocusedCategory(null);
                }}
                className={`px-3 py-1 text-xs font-semibold rounded-[2px] transition-colors whitespace-nowrap cursor-pointer ${
                  dimension === 'discipline'
                    ? 'bg-white dark:bg-slate-700 text-[#1c4872] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Disciplines
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={dimension === 'system'}
                onClick={() => {
                  setDimension('system');
                  setFocusedCategory(null);
                }}
                className={`px-3 py-1 text-xs font-semibold rounded-[2px] transition-colors whitespace-nowrap cursor-pointer ${
                  dimension === 'system'
                    ? 'bg-white dark:bg-slate-700 text-[#1c4872] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Organ Systems
              </button>
            </div>

            {/* Scope Switcher */}
            <div
              role="tablist"
              aria-label="Block Scope"
              className="flex items-center gap-1 p-1 bg-slate-200/80 dark:bg-slate-800 rounded-[3px]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={scope === 'completed_blocks'}
                onClick={() => setScope('completed_blocks')}
                className={`px-3 py-1 text-xs font-semibold rounded-[2px] transition-colors whitespace-nowrap cursor-pointer ${
                  scope === 'completed_blocks'
                    ? 'bg-white dark:bg-slate-700 text-[#1c4872] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Completed Blocks
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={scope === 'all_answered'}
                onClick={() => setScope('all_answered')}
                className={`px-3 py-1 text-xs font-semibold rounded-[2px] transition-colors whitespace-nowrap cursor-pointer ${
                  scope === 'all_answered'
                    ? 'bg-white dark:bg-slate-700 text-[#1c4872] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Include In-Progress
              </button>
            </div>
          </div>
        </section>

        {!hasAnyData ? (
          /* Honest Empty State */
          <section className="p-12 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30] text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#e8f1f8] dark:bg-[#142d46] text-[#1c4872] dark:text-sky-300 flex items-center justify-center">
              <BarChart3 className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="max-w-md mx-auto space-y-1.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                No Completed Blocks Recorded Yet
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Complete at least one examination block (or switch to &ldquo;Include
                In-Progress&rdquo; if you have an active session) to unlock Physiology, Pathology,
                and Pharmacology charts and weak-area diagnostics.
              </p>
            </div>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={onStartDemoExam}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[2px] bg-[#1c4872] hover:bg-[#24598b] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                Launch Demo Exam
              </button>
              {scope === 'completed_blocks' && (
                <button
                  type="button"
                  onClick={() => setScope('all_answered')}
                  className="px-4 py-2.5 rounded-[2px] border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Check In-Progress Answers
                </button>
              )}
            </div>
          </section>
        ) : (
          <>
            {readiness && (
              <section
                aria-label="Step 1 readiness"
                data-testid="readiness-panel"
                className="p-5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30] grid md:grid-cols-[auto_1fr] gap-6 items-center"
              >
                <div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Step 1 pass likelihood (all forms)</div>
                  <div
                    className={`text-4xl font-bold font-mono tabular-nums ${
                      readiness.tier === 'very_likely' || readiness.tier === 'likely'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : readiness.tier === 'borderline'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {Math.round(readiness.passProbability)}%
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    {readiness.tierLabel} · 3-digit equivalent {readiness.predictedScore} ({readiness.scoreLow}–{readiness.scoreHigh})
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    {readiness.attempts.map((a, i) => (
                      <span
                        key={`${a.title}-${a.timestamp}`}
                        className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-200"
                      >
                        {i + 1}. {a.title.replace(/^NBME\s+/i, 'NBME ')}: {Math.round((a.correct / a.items) * 100)}% raw, {Math.round(equatePercent((a.correct / a.items) * 100, a.examId))}% equated
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Uses your last {readiness.attemptsUsed} form{readiness.attemptsUsed === 1 ? '' : 's'} (40+ scored items each), newer
                    forms weighted more.
                    {readiness.attemptsUsed >= 2 &&
                      ` Trend: ${readiness.trendPerAttempt >= 0 ? '+' : ''}${readiness.trendPerAttempt.toFixed(1)}% equated per form.`}{' '}
                    Each form is adjusted for its difficulty first, then read against NBME's published pass data (passing = 62%
                    equated). Same model as the exam score report.
                  </p>
                </div>
              </section>
            )}

            {/* 1. Top KPI Summary Row */}
            <section
              aria-label="Overall Performance Metrics"
              className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4"
            >
              <div className="p-5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30]">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Overall Accuracy
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-3xl font-bold font-mono tabular-nums text-[#1c4872] dark:text-sky-300">
                    {data.kpis.overallAccuracy}%
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Target 70%
                  </span>
                </div>
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                  {data.kpis.totalCorrect} correct of {data.kpis.totalEvaluated} items
                </div>
              </div>

              <div className="p-5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30]">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Incorrect / Missed Items
                </div>
                <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-red-700 dark:text-red-400">
                  {data.kpis.totalIncorrect}
                </div>
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                  {data.weakAreas.length}{' '}
                  {data.weakAreas.length === 1 ? 'category' : 'categories'} with misses
                  {data.kpis.totalUnanswered > 0
                    ? ` · ${data.kpis.totalUnanswered} unanswered`
                    : ''}
                </div>
              </div>

              <div className="p-5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30]">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Completed Blocks
                </div>
                <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {data.kpis.completedBlocksCount}
                </div>
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                  Across {data.kpis.examsEvaluatedCount}{' '}
                  {data.kpis.examsEvaluatedCount === 1 ? 'examination' : 'examinations'}
                </div>
              </div>

              <div className="p-5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30]">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Average Pacing
                </div>
                <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {data.kpis.avgSecondsPerItem}s
                  <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
                    /item
                  </span>
                </div>
                <div className="mt-1 text-xs tabular-nums">
                  {data.kpis.totalOvertimeSeconds > 0 ? (
                    <span className="text-amber-700 dark:text-amber-400 font-medium">
                      Overtime: {formatOvertime(data.kpis.totalOvertimeSeconds)}
                    </span>
                  ) : (
                    <span className="text-slate-500 dark:text-slate-400">
                      USMLE target: 90s/item
                    </span>
                  )}
                </div>
              </div>
            </section>

            {/* 2. Category Breakdown Chart + Block-by-Block Trend Chart */}
            <section className="grid lg:grid-cols-12 gap-6 items-start">
              {/* Category-Wise Breakdown Horizontal Bar Chart */}
              <div className="lg:col-span-7 p-6 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30] space-y-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      {dimension === 'discipline'
                        ? 'Performance by Medical Discipline'
                        : 'Performance by Organ System'}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Sorted lowest to highest accuracy · Click a category to filter missed items
                    </p>
                  </div>
                  {activeFocusedCategory && (
                    <button
                      type="button"
                      onClick={() => setFocusedCategory(null)}
                      className="text-xs font-semibold text-[#1c4872] dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      Clear filter ({activeFocusedCategory})
                    </button>
                  )}
                </div>

                {/* Horizontal Bar Chart with 70% Benchmark Line */}
                <div className="space-y-3.5 relative">
                  {data.categoryBreakdown.map((cat) => {
                    const isSelected = activeFocusedCategory === cat.name;
                    const barColor =
                      cat.status === 'strong'
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : cat.status === 'borderline'
                        ? 'bg-amber-500 dark:bg-amber-400'
                        : 'bg-red-600 dark:bg-red-500';
                    const statusLabel =
                      cat.status === 'strong'
                        ? 'Strong'
                        : cat.status === 'borderline'
                        ? 'Borderline'
                        : 'Needs Focus';
                    const statusTextColor =
                      cat.status === 'strong'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : cat.status === 'borderline'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-red-700 dark:text-red-400';

                    return (
                      <button
                        key={cat.name}
                        type="button"
                        onClick={() =>
                          setFocusedCategory((prev) =>
                            prev === cat.name ? null : cat.name
                          )
                        }
                        className={`w-full text-left p-2.5 -mx-2.5 rounded transition-colors cursor-pointer space-y-1.5 ${
                          isSelected
                            ? 'bg-[#edf4fa] dark:bg-[#173049] ring-1 ring-[#1c4872] dark:ring-sky-400'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-3 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-semibold text-slate-900 dark:text-white truncate">
                              {cat.name}
                            </span>
                            <span className={`font-medium shrink-0 ${statusTextColor}`}>
                              · {statusLabel}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 font-mono tabular-nums shrink-0">
                            <span className="text-slate-500 dark:text-slate-400">
                              {cat.correct}/{cat.evaluated}
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white w-9 text-right">
                              {cat.accuracy}%
                            </span>
                          </div>
                        </div>

                        {/* Bar Track with 70% Target Marker */}
                        <div className="relative h-3 w-full rounded-[2px] bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${barColor}`}
                            style={{ width: `${Math.max(cat.accuracy, cat.accuracy > 0 ? 3 : 0)}%` }}
                          />
                          {/* 70% NBME benchmark vertical tick */}
                          <div
                            title="70% Target Passing Benchmark"
                            style={{ left: '70%' }}
                            className="absolute inset-y-0 w-[1.5px] bg-slate-700/70 dark:bg-slate-200/70"
                          />
                        </div>
                      </button>
                    );
                  })}

                  {/* Scale Footer */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>0%</span>
                    <span>50%</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      70% Target
                    </span>
                    <span>100%</span>
                  </div>
                </div>
              </div>

              {/* Block-by-Block Performance SVG Column Chart */}
              <div className="lg:col-span-5 p-6 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30] space-y-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Block-by-Block Accuracy
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Score trajectory across individual blocks with 70% target line
                  </p>
                </div>

                {data.blockSeries.length === 0 ? (
                  <p className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                    No blocks to chart for the current filter.
                  </p>
                ) : (
                  <div className="space-y-4">
                    <div className="w-full overflow-x-auto">
                      <svg
                        viewBox={`0 0 ${Math.max(320, data.blockSeries.length * 68 + 44)} 210`}
                        className="w-full h-[210px]"
                        role="img"
                        aria-label="Block-by-block score accuracy chart"
                      >
                        {/* Horizontal grid lines: 0%, 50%, 70%, 100% */}
                        {[0, 50, 70, 100].map((pct) => {
                          const y = 170 - (pct / 100) * 140;
                          const isBenchmark = pct === 70;
                          return (
                            <g key={pct}>
                              <line
                                x1={34}
                                x2={Math.max(310, data.blockSeries.length * 68 + 34)}
                                y1={y}
                                y2={y}
                                stroke={
                                  isBenchmark
                                    ? darkMode
                                      ? '#38bdf8'
                                      : '#1c4872'
                                    : darkMode
                                    ? '#1e293b'
                                    : '#e2e8f0'
                                }
                                strokeWidth={isBenchmark ? 1.5 : 1}
                                strokeDasharray={isBenchmark ? '4 3' : undefined}
                              />
                              <text
                                x={28}
                                y={y + 3.5}
                                textAnchor="end"
                                className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                              >
                                {pct}%
                              </text>
                            </g>
                          );
                        })}

                        {/* Columns */}
                        {data.blockSeries.map((pt, idx) => {
                          const colWidth = 34;
                          const x = 50 + idx * 68;
                          const barH = Math.max(4, (pt.accuracy / 100) * 140);
                          const y = 170 - barH;
                          const fill =
                            pt.accuracy >= 75
                              ? '#059669'
                              : pt.accuracy >= 60
                              ? '#d97706'
                              : '#dc2626';

                          return (
                            <g key={`${pt.attemptId}-${pt.blockIndex}`}>
                              <rect
                                x={x}
                                y={y}
                                width={colWidth}
                                height={barH}
                                rx={2}
                                fill={fill}
                              />
                              <text
                                x={x + colWidth / 2}
                                y={y - 6}
                                textAnchor="middle"
                                className="fill-slate-800 dark:fill-slate-100 text-[10px] font-mono font-bold"
                              >
                                {pt.accuracy}%
                              </text>
                              <text
                                x={x + colWidth / 2}
                                y={188}
                                textAnchor="middle"
                                className="fill-slate-600 dark:fill-slate-300 text-[10px] font-mono"
                              >
                                B{pt.blockIndex + 1}
                              </text>
                              <text
                                x={x + colWidth / 2}
                                y={201}
                                textAnchor="middle"
                                className="fill-slate-400 dark:fill-slate-500 text-[9px] font-mono"
                              >
                                {pt.correct}/{pt.totalQuestions}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    </div>

                    {/* Compact Block Legend List */}
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800 pt-2 text-xs tabular-nums">
                      {data.blockSeries.slice(-5).map((pt) => (
                        <div
                          key={`leg-${pt.attemptId}-${pt.blockIndex}`}
                          className="py-1.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <span className="font-medium text-slate-800 dark:text-slate-200 truncate block">
                              {pt.label}
                            </span>
                            {pt.weakestCategory && (
                              <span className="text-[11px] text-red-700 dark:text-red-400">
                                Weakest: {pt.weakestCategory}
                              </span>
                            )}
                          </div>
                          <div className="text-right font-mono shrink-0">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {pt.accuracy}%
                            </span>
                            <span className="text-slate-400 mx-1">·</span>
                            <span className="text-slate-500 dark:text-slate-400">
                              {formatTime(pt.elapsedSeconds)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* 3. Weak Areas Diagnostic Panel (Across Individual Exams & Completed Blocks) */}
            <section
              aria-labelledby="weak-areas-heading"
              className="p-6 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30] space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <TrendingDown
                    className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0"
                    aria-hidden="true"
                  />
                  <div>
                    <h2
                      id="weak-areas-heading"
                      className="text-base font-bold text-slate-900 dark:text-white"
                    >
                      Identified Weak Areas
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Ranked by lowest accuracy and incorrect answer concentration across individual
                      exams and completed blocks
                    </p>
                  </div>
                </div>
              </div>

              {data.weakAreas.length === 0 ? (
                <div className="p-5 rounded border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/25 flex items-center gap-3 text-sm text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>
                    No weak areas detected for this selection — all evaluated items were answered
                    correctly.
                  </span>
                </div>
              ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {data.weakAreas.map((weak) => (
                    <div
                      key={weak.category}
                      className="p-4 rounded border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/50 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                            {weak.category}
                          </h3>
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold shrink-0 ${
                              weak.priority === 'high'
                                ? 'text-red-700 dark:text-red-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {weak.priority === 'high' ? (
                              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <Target className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            {weak.priority === 'high' ? 'High Priority' : 'Review Focus'}
                          </span>
                        </div>

                        <div className="flex items-baseline gap-3 font-mono tabular-nums">
                          <span className="text-2xl font-bold text-red-700 dark:text-red-400">
                            {weak.accuracy}%
                          </span>
                          <span className="text-xs text-slate-600 dark:text-slate-300">
                            {weak.incorrectCount} missed of {weak.evaluatedCount} items
                          </span>
                        </div>

                        {/* Breakdown across individual exams */}
                        <div className="space-y-1 pt-1 border-t border-slate-200 dark:border-slate-800 text-xs">
                          <div className="font-semibold text-slate-700 dark:text-slate-300">
                            Misses by Exam &amp; Block:
                          </div>
                          <ul className="space-y-1 text-slate-600 dark:text-slate-400 tabular-nums">
                            {weak.affectedBlocks.slice(0, 3).map((blk) => (
                              <li
                                key={`${blk.examId}-b${blk.blockIndex}`}
                                className="flex items-center justify-between gap-2"
                              >
                                <span className="truncate">
                                  {blk.examTitle} · Block {blk.blockIndex + 1}
                                </span>
                                <span className="font-mono font-semibold text-red-700 dark:text-red-400 shrink-0">
                                  {blk.misses}/{blk.total} missed
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setFocusedCategory(weak.category)}
                        className="w-full py-1.5 px-3 rounded-[2px] border border-[#1c4872] dark:border-sky-500 text-[#1c4872] dark:text-sky-300 hover:bg-[#1c4872] hover:text-white dark:hover:bg-sky-500 dark:hover:text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Inspect {weak.incorrectCount} Missed{' '}
                        {weak.incorrectCount === 1 ? 'Item' : 'Items'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 4. Individual Exam Performance Summary Table */}
            {data.examBreakdown.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Performance Across Individual Examinations
                </h2>
                <div className="overflow-x-auto rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30]">
                  <table className="w-full text-left border-collapse text-sm tabular-nums">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <th className="px-4 py-3">Examination</th>
                        <th className="px-4 py-3">Accuracy</th>
                        <th className="px-4 py-3">Correct / Incorrect</th>
                        <th className="px-4 py-3">Completed Blocks</th>
                        <th className="px-4 py-3">Overtime</th>
                        <th className="px-4 py-3">Primary Weak Area</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {data.examBreakdown.map((row) => (
                        <tr
                          key={row.examId}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedExamId(row.examId);
                                setFocusedCategory(null);
                              }}
                              className="hover:underline text-left text-[#1c4872] dark:text-sky-300 cursor-pointer"
                            >
                              {row.examTitle}
                            </button>
                          </td>
                          <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white">
                            {row.accuracy}%
                          </td>
                          <td className="px-4 py-3 font-mono text-xs">
                            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                              {row.correct}
                            </span>
                            <span className="text-slate-400 mx-1">/</span>
                            <span className="text-red-700 dark:text-red-400 font-semibold">
                              {row.incorrect}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-700 dark:text-slate-300">
                            {row.completedBlocks}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs">
                            {row.totalOvertimeSeconds > 0 ? (
                              <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-semibold">
                                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                                {formatOvertime(row.totalOvertimeSeconds)}
                              </span>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-500">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            {row.weakestCategory ? (
                              <span className="font-semibold text-red-700 dark:text-red-400">
                                {row.weakestCategory}
                              </span>
                            ) : (
                              <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                                None (100%)
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* 5. Missed Questions Drill-Down List */}
            <section
              aria-labelledby="missed-items-heading"
              className="space-y-3"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <h2
                    id="missed-items-heading"
                    className="text-base font-bold text-slate-900 dark:text-white"
                  >
                    Incorrect Items Drill-Down
                    {activeFocusedCategory ? ` — ${activeFocusedCategory}` : ''}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Showing {displayedMissedItems.length} missed{' '}
                    {displayedMissedItems.length === 1 ? 'item' : 'items'}
                  </p>
                </div>
                {activeFocusedCategory && (
                  <button
                    type="button"
                    onClick={() => setFocusedCategory(null)}
                    className="text-xs font-semibold text-[#1c4872] dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    Show All Missed Items
                  </button>
                )}
              </div>

              {displayedMissedItems.length === 0 ? (
                <div className="p-8 text-center rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30] text-sm text-slate-500 dark:text-slate-400">
                  No missed items in this category.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30]">
                  {displayedMissedItems.map((item, idx) => (
                    <div
                      key={`${item.attemptId}-${item.questionId}-${idx}`}
                      className="p-5 flex flex-col md:flex-row md:items-start justify-between gap-4"
                    >
                      <div className="space-y-2 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {item.examTitle}
                          </span>
                          <span className="text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono text-slate-600 dark:text-slate-300">
                            Block {item.blockIndex + 1}, Item {item.itemIndex + 1}
                          </span>
                          <span className="text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-semibold text-[#1c4872] dark:text-sky-300">
                            {item.discipline}
                          </span>
                          <span className="text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-600 dark:text-slate-300">
                            {item.system}
                          </span>
                        </div>

                        <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                          {item.stemPreview}
                        </p>

                        {item.educationalObjective && (
                          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              Educational Objective:{' '}
                            </span>
                            <InlineText text={item.educationalObjective} />
                          </p>
                        )}
                      </div>

                      <div className="flex md:flex-col items-center md:items-end justify-between gap-3 shrink-0">
                        <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
                          <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400 font-semibold">
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            You: {item.userAnswer ?? 'Blank'}
                          </span>
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Key: {item.correctAnswer}
                          </span>
                        </div>

                        {item.canReviewInPortal ? (
                          <button
                            type="button"
                            onClick={() =>
                              onReviewMissedItem(
                                item.examId,
                                item.blockIndex,
                                item.itemIndex
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-[#1c4872] hover:bg-[#24598b] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                            Review Item
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400 dark:text-slate-500">
                            Archived attempt
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
};
