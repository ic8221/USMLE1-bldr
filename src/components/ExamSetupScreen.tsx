import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Coffee,
  Layers,
  Moon,
  Play,
  ShieldAlert,
  Sun,
} from 'lucide-react';
import { ExamConfig, ExamMode, LoadedExam, TimerMode } from '../types/exam';
import {
  calculateAutoBlockTimeSeconds,
  calculateMaxBlocks,
  createDefaultExamConfig,
  DEFAULT_BREAK_POOL_SECONDS,
  DEFAULT_QUESTIONS_PER_BLOCK,
  formatTime,
  getQuestionsForScope,
} from '../utils/examEngine';

interface ExamSetupScreenProps {
  exam: LoadedExam;
  hasExistingSession: boolean;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onBack: () => void;
  onStartExam: (config: ExamConfig) => void;
}

export const ExamSetupScreen: React.FC<ExamSetupScreenProps> = ({
  exam,
  hasExistingSession,
  darkMode,
  onToggleDarkMode,
  onBack,
  onStartExam,
}) => {
  const initialConfig = useMemo(
    () => createDefaultExamConfig(exam.questions, 'all'),
    [exam.questions]
  );

  const [selectedSection, setSelectedSection] = useState<number | 'all'>(
    initialConfig.selectedSection
  );
  const [questionsPerBlock, setQuestionsPerBlock] = useState<number>(
    initialConfig.questionsPerBlock
  );
  const [totalBlocks, setTotalBlocks] = useState<number>(
    initialConfig.totalBlocks
  );
  const [timeMinutes, setTimeMinutes] = useState<number>(
    Math.floor(initialConfig.timePerBlockSeconds / 60)
  );
  const [timeSeconds, setTimeSeconds] = useState<number>(
    initialConfig.timePerBlockSeconds % 60
  );
  const [examMode, setExamMode] = useState<ExamMode>(initialConfig.examMode);
  const [timerMode, setTimerMode] = useState<TimerMode>(initialConfig.timerMode);
  const [breakPoolMinutes, setBreakPoolMinutes] = useState<number>(
    Math.round(DEFAULT_BREAK_POOL_SECONDS / 60)
  );

  const scopedQuestions = useMemo(
    () => getQuestionsForScope(exam.questions, selectedSection),
    [exam.questions, selectedSection]
  );

  const maxBlocksAvailable = useMemo(
    () => calculateMaxBlocks(scopedQuestions.length, questionsPerBlock),
    [scopedQuestions.length, questionsPerBlock]
  );

  const clampedTotalBlocks = Math.max(
    1,
    Math.min(totalBlocks, Math.max(1, maxBlocksAvailable))
  );

  const totalSelectedQuestions = Math.min(
    scopedQuestions.length,
    clampedTotalBlocks * Math.max(1, questionsPerBlock)
  );

  const syncAutoTime = (qPerBlock: number, scopedCount: number) => {
    const effective = Math.min(Math.max(1, qPerBlock), Math.max(1, scopedCount));
    const autoSec = calculateAutoBlockTimeSeconds(effective);
    setTimeMinutes(Math.floor(autoSec / 60));
    setTimeSeconds(autoSec % 60);
  };

  const handleScopeChange = (nextScope: number | 'all') => {
    setSelectedSection(nextScope);
    const nextScoped = getQuestionsForScope(exam.questions, nextScope);
    const nextQPerBlock =
      nextScoped.length >= DEFAULT_QUESTIONS_PER_BLOCK
        ? DEFAULT_QUESTIONS_PER_BLOCK
        : Math.max(1, nextScoped.length);
    const nextMax = calculateMaxBlocks(nextScoped.length, nextQPerBlock);
    setQuestionsPerBlock(nextQPerBlock);
    setTotalBlocks(nextMax > 8 ? 8 : Math.max(1, nextMax));
    syncAutoTime(nextQPerBlock, nextScoped.length);
  };

  const handleQuestionsPerBlockChange = (rawVal: number) => {
    const safeVal = Math.max(1, Math.min(scopedQuestions.length, rawVal || 1));
    setQuestionsPerBlock(safeVal);
    const nextMax = calculateMaxBlocks(scopedQuestions.length, safeVal);
    setTotalBlocks((prev) => Math.min(Math.max(1, prev), nextMax));
    syncAutoTime(safeVal, scopedQuestions.length);
  };

  const handleApplyPreset = (qPerBlock: number, blocksToTake: number) => {
    const safeQ = Math.max(1, Math.min(scopedQuestions.length, qPerBlock));
    const nextMax = calculateMaxBlocks(scopedQuestions.length, safeQ);
    setQuestionsPerBlock(safeQ);
    setTotalBlocks(Math.max(1, Math.min(blocksToTake, nextMax)));
    syncAutoTime(safeQ, scopedQuestions.length);
  };

  const computedBlockSeconds = Math.max(
    30,
    Math.max(0, Math.floor(timeMinutes)) * 60 +
      Math.max(0, Math.min(59, Math.floor(timeSeconds)))
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStartExam({
      selectedSection,
      questionsPerBlock: Math.max(1, questionsPerBlock),
      totalBlocks: clampedTotalBlocks,
      timePerBlockSeconds: computedBlockSeconds,
      examMode,
      timerMode,
      totalBreakPoolSeconds: Math.max(0, Math.round(breakPoolMinutes) * 60),
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0c1420] text-slate-900 dark:text-slate-100">
      {/* Top Bar */}
      <header className="bg-[#00466e] dark:bg-[#102442] text-white border-b border-[#122644]">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-white/25 text-xs font-medium text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Back to Exams
            </button>
            <span className="text-sm font-semibold truncate">{exam.title}</span>
          </div>

          <button
            type="button"
            onClick={onToggleDarkMode}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-white/25 text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-9">
        <div className="mb-8 space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Exam Session Setup
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Configure block structure, timing behavior, and your shared inter-block break pool
            before starting <span className="font-medium text-slate-900 dark:text-white">{exam.title}</span>.
          </p>
          {hasExistingSession && (
            <p className="text-xs text-amber-700 dark:text-amber-300 pt-1">
              Starting a new session here will replace your previously saved progress for this exam.
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="grid lg:grid-cols-3 gap-8 items-start">
          {/* Left 2 Columns: Configuration Controls */}
          <div className="lg:col-span-2 space-y-6">
            {/* 1. Question Scope & Block Structure */}
            <section className="p-6 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30] space-y-5">
              <div className="flex items-center gap-2 text-slate-900 dark:text-white">
                <Layers className="w-4 h-4 text-[#00466e] dark:text-sky-400" aria-hidden="true" />
                <h2 className="text-base font-semibold">Block Structure</h2>
              </div>

              {/* Section Filter */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Question Scope
                </label>
                <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-md w-fit">
                  <button
                    type="button"
                    onClick={() => handleScopeChange('all')}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      selectedSection === 'all'
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    All Sections ({exam.questions.length})
                  </button>
                  {exam.sections.map((sec) => {
                    const count = exam.questions.filter((q) => q.section_number === sec).length;
                    return (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => handleScopeChange(sec)}
                        className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                          selectedSection === sec
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        Section {sec} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Questions Per Block & Total Blocks */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="questions-per-block"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Questions per Block (default: 20)
                  </label>
                  <input
                    id="questions-per-block"
                    type="number"
                    min={1}
                    max={scopedQuestions.length}
                    value={questionsPerBlock}
                    onChange={(e) =>
                      handleQuestionsPerBlockChange(parseInt(e.target.value, 10))
                    }
                    className="w-full px-3 py-2 text-sm tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00466e] dark:focus:ring-sky-500"
                  />
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Slices {scopedQuestions.length} items into up to {maxBlocksAvailable}{' '}
                    {maxBlocksAvailable === 1 ? 'block' : 'blocks'}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="total-blocks"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Total Blocks to Take (max: {maxBlocksAvailable})
                  </label>
                  <input
                    id="total-blocks"
                    type="number"
                    min={1}
                    max={Math.max(1, maxBlocksAvailable)}
                    value={clampedTotalBlocks}
                    onChange={(e) =>
                      setTotalBlocks(
                        Math.max(
                          1,
                          Math.min(maxBlocksAvailable, parseInt(e.target.value, 10) || 1)
                        )
                      )
                    }
                    className="w-full px-3 py-2 text-sm tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00466e] dark:focus:ring-sky-500"
                  />
                  <div className="flex items-center gap-3 text-xs">
                    {maxBlocksAvailable > 1 && (
                      <button
                        type="button"
                        onClick={() => setTotalBlocks(maxBlocksAvailable)}
                        className="text-[#00466e] dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        Use all {maxBlocksAvailable} blocks
                      </button>
                    )}
                    {scopedQuestions.length === 3 && (
                      <button
                        type="button"
                        onClick={() => handleApplyPreset(2, 2)}
                        className="text-[#00466e] dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        Test 2-block split (2 + 1)
                      </button>
                    )}
                    {scopedQuestions.length >= 50 && (
                      <button
                        type="button"
                        onClick={() =>
                          handleApplyPreset(
                            50,
                            calculateMaxBlocks(scopedQuestions.length, 50)
                          )
                        }
                        className="text-[#00466e] dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        Classic 50-item sections
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* 2. Exam Mode & Timer Mode */}
            <section className="p-6 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30] space-y-5">
              <div className="flex items-center gap-2 text-slate-900 dark:text-white">
                <Clock className="w-4 h-4 text-[#00466e] dark:text-sky-400" aria-hidden="true" />
                <h2 className="text-base font-semibold">Exam &amp; Timer Mode</h2>
              </div>

              {/* Exam Mode */}
              <div className="grid sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setExamMode('timed')}
                  className={`p-4 text-left rounded-md border transition-colors cursor-pointer ${
                    examMode === 'timed'
                      ? 'border-[#00466e] dark:border-sky-400 bg-slate-50 dark:bg-slate-800/70'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Timed Mode
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Simulates official testing conditions. Hides answers and explanations until
                    block completion.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setExamMode('tutor')}
                  className={`p-4 text-left rounded-md border transition-colors cursor-pointer ${
                    examMode === 'tutor'
                      ? 'border-[#00466e] dark:border-sky-400 bg-slate-50 dark:bg-slate-800/70'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Untimed / Tutor Mode
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Tracks elapsed time and adds a Check Answer button on every question for
                    immediate explanations.
                  </p>
                </button>
              </div>

              {/* Timed-Mode Settings: Time Per Block + Strict vs Overrun Toggle */}
              {examMode === 'timed' && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-4">
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Time Per Block (1.5 min/question default)
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          syncAutoTime(questionsPerBlock, scopedQuestions.length)
                        }
                        className="text-xs text-[#00466e] dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        Reset to 1.5 min/Q (
                        {formatTime(
                          calculateAutoBlockTimeSeconds(
                            Math.min(questionsPerBlock, scopedQuestions.length)
                          )
                        )}
                        )
                      </button>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1.5">
                        <input
                          id="block-time-minutes"
                          type="number"
                          min={0}
                          max={240}
                          value={timeMinutes}
                          onChange={(e) =>
                            setTimeMinutes(Math.max(0, parseInt(e.target.value, 10) || 0))
                          }
                          aria-label="Block time minutes"
                          className="w-24 px-3 py-2 text-sm font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00466e]"
                        />
                        <span className="text-xs text-slate-500 dark:text-slate-400">min</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          id="block-time-seconds"
                          type="number"
                          min={0}
                          max={59}
                          value={timeSeconds}
                          onChange={(e) =>
                            setTimeSeconds(
                              Math.max(0, Math.min(59, parseInt(e.target.value, 10) || 0))
                            )
                          }
                          aria-label="Block time seconds"
                          className="w-20 px-3 py-2 text-sm font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00466e]"
                        />
                        <span className="text-xs text-slate-500 dark:text-slate-400">sec</span>
                      </div>
                    </div>
                  </div>

                  {/* Timer Mode Toggle: Strict vs Overrun */}
                  <div className="space-y-2">
                    <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      When Block Timer Reaches 00:00
                    </span>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setTimerMode('strict')}
                        className={`p-3.5 text-left rounded-md border transition-colors cursor-pointer ${
                          timerMode === 'strict'
                            ? 'border-[#00466e] dark:border-sky-400 bg-slate-50 dark:bg-slate-800/70'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">
                          Strict Mode (Real Exam)
                        </div>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          Automatically locks and submits the block at 00:00, advancing to the
                          Break or Summary screen.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setTimerMode('overrun')}
                        className={`p-3.5 text-left rounded-md border transition-colors cursor-pointer ${
                          timerMode === 'overrun'
                            ? 'border-amber-600 dark:border-amber-400 bg-amber-50/50 dark:bg-amber-950/20'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">
                          Overrun / Flexible Mode
                        </div>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          Does not lock at 00:00. Timer turns amber/red and counts UP (+00:01) as
                          Overtime, recorded in your summary.
                        </p>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* 3. Total Break Time Pool */}
            <section className="p-6 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30] space-y-4">
              <div className="flex items-center gap-2 text-slate-900 dark:text-white">
                <Coffee className="w-4 h-4 text-[#00466e] dark:text-sky-400" aria-hidden="true" />
                <h2 className="text-base font-semibold">Shared Inter-Block Break Pool</h2>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md leading-relaxed">
                  Shared break bank drawn from between blocks across the entire exam session
                  (standard USMLE pool is 45 minutes).
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <label htmlFor="break-pool-minutes" className="sr-only">
                    Total Break Time Pool in minutes
                  </label>
                  <input
                    id="break-pool-minutes"
                    type="number"
                    min={0}
                    max={180}
                    value={breakPoolMinutes}
                    onChange={(e) =>
                      setBreakPoolMinutes(Math.max(0, parseInt(e.target.value, 10) || 0))
                    }
                    className="w-24 px-3 py-2 text-sm font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00466e]"
                  />
                  <span className="text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    minutes
                  </span>
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: Session Summary & Start CTA */}
          <aside className="p-6 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30] space-y-5 lg:sticky lg:top-6">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white pb-3 border-b border-slate-200 dark:border-slate-800">
              Session Overview
            </h2>

            <dl className="space-y-3 text-sm tabular-nums">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Scope</dt>
                <dd className="font-medium text-slate-900 dark:text-white text-right">
                  {selectedSection === 'all' ? 'All Sections' : `Section ${selectedSection}`}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Block Plan</dt>
                <dd className="font-medium text-slate-900 dark:text-white text-right">
                  {clampedTotalBlocks} {clampedTotalBlocks === 1 ? 'block' : 'blocks'} ×{' '}
                  {questionsPerBlock} Qs
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Total Items</dt>
                <dd className="font-medium text-slate-900 dark:text-white text-right">
                  {totalSelectedQuestions} items
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Mode</dt>
                <dd className="font-medium text-slate-900 dark:text-white text-right">
                  {examMode === 'timed'
                    ? timerMode === 'strict'
                      ? 'Timed · Strict'
                      : 'Timed · Overrun'
                    : 'Untimed · Tutor'}
                </dd>
              </div>
              {examMode === 'timed' && (
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500 dark:text-slate-400">Time / Block</dt>
                  <dd className="font-mono font-medium text-slate-900 dark:text-white text-right">
                    {formatTime(computedBlockSeconds)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Break Pool</dt>
                <dd className="font-mono font-medium text-slate-900 dark:text-white text-right">
                  {formatTime(breakPoolMinutes * 60)}
                </dd>
              </div>
            </dl>

            {examMode === 'timed' && timerMode === 'strict' && (
              <div className="flex items-start gap-2 p-3 rounded bg-slate-100 dark:bg-slate-800/70 text-xs text-slate-600 dark:text-slate-300">
                <ShieldAlert className="w-4 h-4 shrink-0 text-[#00466e] dark:text-sky-400 mt-0.5" aria-hidden="true" />
                <span>
                  Blocks lock automatically when the timer reaches 00:00.
                </span>
              </div>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-[#00466e] hover:bg-[#254676] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              Begin Exam
            </button>
          </aside>
        </form>
      </main>
    </div>
  );
};
