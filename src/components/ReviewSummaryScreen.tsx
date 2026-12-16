import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Circle,
  Clock,
  Flag,
  Home,
  Moon,
  Play,
  RotateCcw,
  Sun,
  XCircle,
} from 'lucide-react';
import { ExamSessionState, LoadedExam, Question } from '../types/exam';
import {
  computeExamSummary,
  formatOvertime,
  formatTime,
} from '../utils/examEngine';
import { ScoreReport } from './ScoreReport';

type ReviewFilter = 'all' | 'unanswered' | 'marked' | 'incorrect';

interface ReviewSummaryScreenProps {
  exam: LoadedExam;
  session: ExamSessionState;
  questionMap: Map<string, Question>;
  mode: 'in_block_review' | 'final_summary' | 'interim';
  activeTab?: 'report' | 'items';
  onChangeTab?: (tab: 'report' | 'items') => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onSelectQuestion: (blockIndex: number, itemIndex: number) => void;
  onReturnToActiveBlock?: () => void;
  onSubmitActiveBlock?: () => void;
  onOpenAnalytics?: () => void;
  /** interim mode: leave the mid-exam review and continue the exam */
  onResumeExam?: () => void;
  onReturnHome: () => void;
  onResetAndRestart: () => void;
}

export const ReviewSummaryScreen: React.FC<ReviewSummaryScreenProps> = ({
  exam,
  session,
  questionMap,
  mode,
  activeTab,
  onChangeTab,
  darkMode,
  onToggleDarkMode,
  onSelectQuestion,
  onReturnToActiveBlock,
  onSubmitActiveBlock,
  onOpenAnalytics,
  onResumeExam,
  onReturnHome,
  onResetAndRestart,
}) => {
  const isInterim = mode === 'interim';
  const [localView, setLocalView] = useState<'report' | 'items'>('report');
  const view = activeTab ?? localView;
  const setView = (next: 'report' | 'items') => {
    setLocalView(next);
    onChangeTab?.(next);
  };
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [selectedBlockFilter, setSelectedBlockFilter] = useState<number | 'all'>(
    mode === 'in_block_review' ? session.currentBlockIndex : 'all'
  );

  const summary = useMemo(
    () => computeExamSummary(session, questionMap),
    [session, questionMap]
  );

  const flattenedItems = useMemo(() => {
    const list: {
      blockIndex: number;
      itemIndex: number;
      question: Question;
      userAnswer?: string;
      isCorrect: boolean;
      isMarked: boolean;
      isAnswered: boolean;
    }[] = [];

    session.blocks.forEach((blk, bIdx) => {
      if (mode === 'in_block_review' && bIdx !== session.currentBlockIndex) {
        return;
      }
      if (isInterim && blk.status !== 'completed') {
        return;
      }
      if (
        mode === 'final_summary' &&
        blk.status === 'not_started' &&
        !blk.questionIds.some((id) => Boolean(session.answers[id]))
      ) {
        return;
      }
      if (
        mode !== 'in_block_review' &&
        selectedBlockFilter !== 'all' &&
        bIdx !== selectedBlockFilter
      ) {
        return;
      }

      blk.questionIds.forEach((qid, iIdx) => {
        const q = questionMap.get(qid);
        if (!q) return;
        const userAnswer = session.answers[qid];
        const isAnswered = Boolean(userAnswer);
        const isCorrect =
          isAnswered &&
          userAnswer.toUpperCase() === q.correct_answer.toUpperCase();
        const isMarked = Boolean(session.marked[qid]);

        list.push({
          blockIndex: bIdx,
          itemIndex: iIdx,
          question: q,
          userAnswer,
          isCorrect,
          isMarked,
          isAnswered,
        });
      });
    });

    return list;
  }, [session, questionMap, mode, selectedBlockFilter, isInterim]);

  const filteredItems = useMemo(() => {
    return flattenedItems.filter((entry) => {
      if (filter === 'unanswered') return !entry.isAnswered;
      if (filter === 'marked') return entry.isMarked;
      if (filter === 'incorrect') return !entry.isCorrect;
      return true;
    });
  }, [flattenedItems, filter]);

  const isFinal = mode === 'final_summary';
  const revealsResults = isFinal || isInterim;
  const showCorrectness =
    revealsResults || session.config.examMode === 'tutor';
  const completedBlocks = session.blocks.filter((b) => b.status === 'completed');
  const resumeLabel =
    session.midReview?.resumePhase === 'exam'
      ? `Resume Block ${session.midReview.blockIndex + 1}`
      : `Continue to Block ${Math.min(session.blocks.length, (session.midReview?.blockIndex ?? 0) + 2)}`;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0c1420] text-slate-900 dark:text-slate-100">
      {/* Top USMLE Navy Bar (#00466e) */}
      <header className="bg-[#00466e] dark:bg-[#082c45] text-white border-b border-[#003452]">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {isInterim && onResumeExam ? (
              <button
                type="button"
                onClick={onResumeExam}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-white text-[#00466e] text-xs font-bold hover:bg-sky-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                {resumeLabel}
              </button>
            ) : mode === 'in_block_review' && onReturnToActiveBlock ? (
              <button
                type="button"
                onClick={onReturnToActiveBlock}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] border border-white/25 text-xs font-medium hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Return to Exam
              </button>
            ) : (
              <button
                type="button"
                onClick={onReturnHome}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] border border-white/25 text-xs font-medium hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" aria-hidden="true" />
                Home
              </button>
            )}
            <span className="text-sm font-semibold truncate">
              {isFinal
                ? `${exam.title} — Score Summary & Review`
                : isInterim
                ? `${exam.title} — Mid-Exam Review (${completedBlocks.length} of ${session.blocks.length} blocks done)`
                : `Item Review — Block ${session.currentBlockIndex + 1} of ${session.blocks.length}`}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isFinal && onOpenAnalytics && (
              <button
                type="button"
                onClick={onOpenAnalytics}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[2px] bg-white/15 hover:bg-white/25 border border-white/30 text-white transition-colors whitespace-nowrap cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                Performance Analytics
              </button>
            )}
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-[2px] border border-white/25 hover:bg-white/10 transition-colors cursor-pointer"
              aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {darkMode ? (
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {darkMode ? 'Light' : 'Dark'}
            </button>
            {mode === 'in_block_review' && onSubmitActiveBlock && (
              <button
                type="button"
                onClick={onSubmitActiveBlock}
                className="px-3.5 py-1.5 rounded-[2px] bg-[#b06800] hover:bg-[#935700] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                End Block
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 space-y-8">
        {isInterim && (
          <div className="p-4 rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 text-sm text-amber-900 dark:text-amber-100">
            Your exam is paused. You are reviewing the {completedBlocks.length} block
            {completedBlocks.length === 1 ? '' : 's'} you already submitted; no timer runs here.
            Blocks you have not finished stay hidden. Press <strong>{resumeLabel}</strong> when you are ready.
          </div>
        )}

        {revealsResults && (
          <div role="tablist" className="flex gap-1 p-1 w-fit bg-slate-200/70 dark:bg-slate-800 rounded-md">
            {(
              [
                ['report', 'Score report'],
                ['items', 'Review items'],
              ] as ['report' | 'items', string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={view === id}
                onClick={() => setView(id)}
                className={`px-4 py-1.5 text-sm font-medium rounded cursor-pointer ${
                  view === id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {revealsResults && view === 'report' && (
          <ScoreReport
            exam={exam}
            session={session}
            scope={isFinal ? 'final' : 'interim'}
            onOpenQuestion={onSelectQuestion}
          />
        )}
        {/* Final Score Summary Metrics */}
        {isFinal && view === 'items' && (
          <>
            <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30]">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Overall Score
                </div>
                <div className="mt-1 text-3xl font-bold font-mono tabular-nums text-[#1b365d] dark:text-sky-300">
                  {summary.percent}%
                </div>
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                  {summary.correct} of {summary.totalQuestions} correct
                </div>
              </div>

              <div className="p-5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30]">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Item Breakdown
                </div>
                <div className="mt-2 space-y-1 text-xs tabular-nums">
                  <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
                    <span>Correct</span>
                    <span className="font-mono font-semibold">{summary.correct}</span>
                  </div>
                  <div className="flex items-center justify-between text-red-700 dark:text-red-400">
                    <span>Incorrect</span>
                    <span className="font-mono font-semibold">{summary.incorrect}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span>Unanswered</span>
                    <span className="font-mono font-semibold">{summary.unanswered}</span>
                  </div>
                </div>
              </div>

              <div className="p-5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30]">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Total Exam Time
                </div>
                <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {formatTime(summary.totalElapsedSeconds)}
                </div>
                <div className="mt-1 text-xs tabular-nums">
                  {summary.totalOvertimeSeconds > 0 ? (
                    <span className="text-amber-700 dark:text-amber-400 font-medium">
                      Total Overtime: {formatOvertime(summary.totalOvertimeSeconds)}
                    </span>
                  ) : (
                    <span className="text-slate-500 dark:text-slate-400">
                      No block overtime recorded
                    </span>
                  )}
                </div>
              </div>

              <div className="p-5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30] flex flex-col justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Break Pool Remaining
                  </div>
                  <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    {formatTime(session.remainingBreakSeconds)}
                  </div>
                  {session.breakOvertimeSeconds > 0 && (
                    <div className="text-xs text-red-600 dark:text-red-400 font-mono">
                      Break Overtime: {formatOvertime(session.breakOvertimeSeconds)}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onResetAndRestart}
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1b365d] dark:text-sky-400 hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Configure New Attempt
                </button>
              </div>
            </section>

            {/* Per-Block Performance & Overtime Table */}
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Block Performance &amp; Timing
              </h2>
              <div className="overflow-x-auto rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30]">
                <table className="w-full text-left border-collapse text-sm tabular-nums">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <th className="px-4 py-3">Block</th>
                      <th className="px-4 py-3">Score</th>
                      <th className="px-4 py-3">Correct / Total</th>
                      <th className="px-4 py-3">Time Used</th>
                      <th className="px-4 py-3">Overtime</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {summary.blockStats.map((blk) => (
                      <tr key={blk.blockIndex}>
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                          Block {blk.blockIndex + 1}
                        </td>
                        <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white">
                          {blk.status === 'not_started' && blk.answered === 0
                            ? '—'
                            : `${blk.percent}%`}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-700 dark:text-slate-300">
                          {blk.status === 'not_started' && blk.answered === 0
                            ? `— / ${blk.totalQuestions}`
                            : `${blk.correct} / ${blk.totalQuestions}`}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-700 dark:text-slate-300">
                          {formatTime(blk.elapsedSeconds)}
                        </td>
                        <td className="px-4 py-3 font-mono">
                          {blk.overtimeSeconds > 0 ? (
                            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-semibold">
                              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                              {formatOvertime(blk.overtimeSeconds)}
                            </span>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                          {blk.lockedByTimer
                            ? 'Time Expired'
                            : blk.status === 'completed'
                            ? 'Submitted'
                            : 'Not Started'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {/* Question Grid & Filter Bar */}
        {(!revealsResults || view === 'items') && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {revealsResults
                  ? 'Click any item to review explanation'
                  : 'Click any item to return to it'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Showing {filteredItems.length} of {flattenedItems.length} items
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Block filter (for multi-block final summary) */}
              {revealsResults && session.blocks.length > 1 && (
                <select
                  aria-label="Filter by block"
                  value={selectedBlockFilter}
                  onChange={(e) =>
                    setSelectedBlockFilter(
                      e.target.value === 'all' ? 'all' : Number(e.target.value)
                    )
                  }
                  className="px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                >
                  <option value="all">All Blocks</option>
                  {session.blocks
                    .filter((b) =>
                      isInterim
                        ? b.status === 'completed'
                        : b.status !== 'not_started' ||
                          b.questionIds.some((id) => Boolean(session.answers[id]))
                    )
                    .map((b) => (
                    <option key={b.blockIndex} value={b.blockIndex}>
                      Block {b.blockIndex + 1}
                    </option>
                  ))}
                </select>
              )}

              {/* Segmented Filter Controls */}
              <div
                role="tablist"
                aria-label="Filter questions"
                className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-md"
              >
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'unanswered', label: 'Unanswered' },
                    { id: 'marked', label: 'Marked' },
                    ...(showCorrectness
                      ? [{ id: 'incorrect' as const, label: 'Incorrect' }]
                      : []),
                  ] as { id: ReviewFilter; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={filter === tab.id}
                    onClick={() => setFilter(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      filter === tab.id
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <div className="p-10 text-center rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30] text-sm text-slate-500 dark:text-slate-400">
              No items match the selected filter.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
              {filteredItems.map((entry) => {
                const isTutorChecked = Boolean(
                  session.checkedQuestions[entry.question.id]
                );
                const revealResult = revealsResults || isTutorChecked;

                return (
                  <button
                    key={entry.question.id}
                    type="button"
                    onClick={() =>
                      onSelectQuestion(entry.blockIndex, entry.itemIndex)
                    }
                    className="p-3.5 text-left rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131f30] hover:border-[#1b365d] dark:hover:border-sky-400 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
                        {session.blocks.length > 1 && revealsResults
                          ? `B${entry.blockIndex + 1} · Q${entry.itemIndex + 1}`
                          : `Item ${entry.itemIndex + 1}`}
                      </span>
                      <div className="flex items-center gap-1">
                        {entry.isMarked && (
                          <Flag
                            className="w-3.5 h-3.5 text-amber-500 fill-amber-400"
                            aria-label="Marked"
                          />
                        )}
                        {revealResult ? (
                          entry.isCorrect ? (
                            <CheckCircle2
                              className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
                              aria-label="Correct"
                            />
                          ) : (
                            <XCircle
                              className="w-4 h-4 text-red-600 dark:text-red-400"
                              aria-label="Incorrect"
                            />
                          )
                        ) : entry.isAnswered ? (
                          <CheckCircle2
                            className="w-4 h-4 text-[#1b365d] dark:text-sky-400"
                            aria-label="Answered"
                          />
                        ) : (
                          <Circle
                            className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600"
                            aria-label="Unanswered"
                          />
                        )}
                      </div>
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      {revealResult ? (
                        <span>
                          Ans: <strong className="font-mono">{entry.userAnswer ?? '—'}</strong> · Key:{' '}
                          <strong className="font-mono">{entry.question.correct_answer}</strong>
                        </span>
                      ) : entry.isAnswered ? (
                        <span>
                          Selected: <strong className="font-mono">{entry.userAnswer}</strong>
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500">Unanswered</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
        )}
      </main>
    </div>
  );
};
