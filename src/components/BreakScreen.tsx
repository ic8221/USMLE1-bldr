import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Coffee,
  Flag,
  ListChecks,
  Moon,
  Pause,
  Play,
  Sun,
} from 'lucide-react';
import { ExamMode, ExamSessionState, LoadedExam, TimerMode } from '../types/exam';
import { formatOvertime, formatTime } from '../utils/examEngine';

interface BreakScreenProps {
  exam: LoadedExam;
  session: ExamSessionState;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onToggleBreakRunning: () => void;
  onBeginNextBlock: () => void;
  onEndExamEarly: () => void;
  onReturnHome: () => void;
  onOpenMidReview?: () => void;
  onChangeExamMode?: (mode: ExamMode) => void;
  onChangeTimerMode?: (mode: TimerMode) => void;
}

export const BreakScreen: React.FC<BreakScreenProps> = ({
  exam,
  session,
  darkMode,
  onToggleDarkMode,
  onToggleBreakRunning,
  onBeginNextBlock,
  onEndExamEarly,
  onReturnHome,
  onOpenMidReview,
  onChangeExamMode,
  onChangeTimerMode,
}) => {
  const completedCount = session.blocks.filter((b) => b.status === 'completed').length;
  const [confirmEndEarly, setConfirmEndEarly] = useState(false);

  const completedBlock = session.blocks[session.currentBlockIndex];
  const nextBlockIndex = session.currentBlockIndex + 1;
  const nextBlock = session.blocks[nextBlockIndex];
  const totalBlocks = session.blocks.length;

  const answeredInCompleted = completedBlock
    ? completedBlock.questionIds.filter((id) => Boolean(session.answers[id])).length
    : 0;

  const breakPoolExhausted = session.remainingBreakSeconds === 0;
  const hasBreakOvertime = session.breakOvertimeSeconds > 0;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0c1420] text-slate-900 dark:text-slate-100">
      {/* Top NBME Navy Bar */}
      <header className="bg-[#1b365d] dark:bg-[#102442] text-white border-b border-[#122644]">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
          <span className="text-sm font-semibold whitespace-nowrap">
            Authorized Break Screen
          </span>
          <span className="text-sm font-medium text-sky-100 truncate">
            {exam.title}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border border-white/25 hover:bg-white/10 transition-colors cursor-pointer"
              aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {darkMode ? (
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {darkMode ? 'Light' : 'Dark'}
            </button>
            <button
              type="button"
              onClick={onReturnHome}
              className="px-2.5 py-1 text-xs font-medium rounded border border-white/25 hover:bg-white/10 transition-colors cursor-pointer"
            >
              Exit to Home
            </button>
          </div>
        </div>
      </header>

      {/* Main Break Panel */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-12 flex flex-col justify-center">
        <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30] overflow-hidden">
          {/* Status Banner */}
          <div className="px-8 py-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 text-xs font-semibold mb-1.5">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>
                {completedBlock?.lockedByTimer
                  ? `Block ${session.currentBlockIndex + 1} Time Expired — Automatically Submitted`
                  : `Block ${session.currentBlockIndex + 1} Submitted`}
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Block {session.currentBlockIndex + 1} Complete — Up Next: Block {nextBlockIndex + 1}{' '}
              of {totalBlocks}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 tabular-nums">
              {answeredInCompleted} of {completedBlock?.questionIds.length ?? 0} items answered
              {' · '}Time used: {formatTime(completedBlock?.elapsedSeconds ?? 0)}
              {completedBlock && completedBlock.overtimeSeconds > 0 && (
                <span className="text-amber-700 dark:text-amber-400 font-medium">
                  {' · '}Overtime: {formatOvertime(completedBlock.overtimeSeconds)}
                </span>
              )}
            </p>
          </div>

          {/* Break Pool Exhausted Alert */}
          {breakPoolExhausted && (
            <div
              role="alert"
              className="mx-8 mt-6 flex items-start gap-3 p-4 rounded-md border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200 text-sm"
            >
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold">Total Break Time Pool Exhausted (00:00)</p>
                <p className="mt-0.5 text-xs opacity-90">
                  {session.config.timerMode === 'overrun'
                    ? 'Your scheduled break bank has reached 00:00. Additional rest time is now being tracked as Break Overtime.'
                    : 'Your scheduled break bank has reached 00:00. Please begin the next block now.'}
                </p>
              </div>
            </div>
          )}

          {/* Shared Break Timer Display */}
          <div className="px-8 py-8 flex flex-col items-center text-center space-y-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <Coffee className="w-4 h-4" aria-hidden="true" />
              <span>Remaining Total Break Time</span>
            </div>

            <div
              className={`font-mono text-5xl font-semibold tabular-nums tracking-tight ${
                breakPoolExhausted
                  ? 'text-red-600 dark:text-red-400'
                  : session.breakRunning
                  ? 'text-[#1b365d] dark:text-sky-300'
                  : 'text-slate-900 dark:text-white'
              }`}
              aria-live="off"
            >
              {hasBreakOvertime
                ? formatOvertime(session.breakOvertimeSeconds)
                : formatTime(session.remainingBreakSeconds)}
            </div>

            {hasBreakOvertime ? (
              <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                Break Overtime (Pool at 00:00)
              </p>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {session.breakRunning
                  ? 'Break timer is running — drawing from your shared exam break pool.'
                  : 'Break timer is paused. Click Take Break to start resting, or proceed straight to the next block.'}
              </p>
            )}

            {/* Controls */}
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3 w-full">
              <button
                type="button"
                onClick={onToggleBreakRunning}
                disabled={
                  breakPoolExhausted && session.config.timerMode === 'strict'
                }
                className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md border text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  session.breakRunning
                    ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/50'
                    : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {session.breakRunning ? (
                  <>
                    <Pause className="w-4 h-4" aria-hidden="true" />
                    Pause Break
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" aria-hidden="true" />
                    Take Break
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onBeginNextBlock}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-md bg-[#1b365d] hover:bg-[#254676] text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>
                  Begin Next Block (Block {nextBlockIndex + 1} ·{' '}
                  {nextBlock?.questionIds.length ?? 0}{' '}
                  {(nextBlock?.questionIds.length ?? 0) === 1 ? 'Item' : 'Items'})
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Mid-exam review + testing mode switch */}
          <div className="px-8 py-5 border-t border-slate-200 dark:border-slate-800 grid md:grid-cols-2 gap-5">
            {onOpenMidReview && (
              <div className="space-y-2">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">Review before you go on</div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  See your score so far, explanations, and a pass estimate for the {completedCount} finished block
                  {completedCount === 1 ? '' : 's'}. The break clock stops while you review; come back here to continue.
                </p>
                <button
                  type="button"
                  onClick={onOpenMidReview}
                  data-testid="open-mid-review"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[#1b365d] dark:border-sky-500 text-[#1b365d] dark:text-sky-300 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ListChecks className="w-4 h-4" aria-hidden="true" />
                  Review completed blocks ({completedCount})
                </button>
              </div>
            )}
            {onChangeExamMode && (
              <div className="space-y-2">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">Testing mode for the next block</div>
                <div className="flex flex-wrap gap-1.5">
                  {(['timed', 'tutor'] as ExamMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onChangeExamMode(m)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded border cursor-pointer ${
                        session.config.examMode === m
                          ? 'border-[#1b365d] bg-[#1b365d] text-white'
                          : 'border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {m === 'timed' ? 'Timed (exam)' : 'Tutor'}
                    </button>
                  ))}
                  {session.config.examMode === 'timed' &&
                    onChangeTimerMode &&
                    (['strict', 'overrun'] as TimerMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onChangeTimerMode(m)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded border cursor-pointer ${
                          session.config.timerMode === m
                            ? 'border-[#1b365d] bg-[#1b365d] text-white'
                            : 'border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {m === 'strict' ? 'Strict timer' : 'Allow overtime'}
                      </button>
                    ))}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tutor shows answers and explanations after each question.
                </p>
              </div>
            )}
          </div>

          {/* Footer Meta & Early End Option */}
          <div className="px-8 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400">
            <div className="tabular-nums">
              Next Block Allocation:{' '}
              <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                {session.config.examMode === 'timed'
                  ? formatTime(nextBlock?.allocatedSeconds ?? 0)
                  : 'Untimed / Tutor'}
              </span>
              {' · '}Shared Pool Initial:{' '}
              <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                {formatTime(session.config.totalBreakPoolSeconds)}
              </span>
            </div>

            <div>
              {confirmEndEarly ? (
                <div className="inline-flex items-center gap-2">
                  <span className="text-red-700 dark:text-red-400 font-medium">
                    End full exam now?
                  </span>
                  <button
                    type="button"
                    onClick={onEndExamEarly}
                    className="px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 text-white font-semibold cursor-pointer"
                  >
                    Yes, View Summary
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmEndEarly(false)}
                    className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmEndEarly(true)}
                  className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                  End Exam Early &amp; Score
                </button>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
