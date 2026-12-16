import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Download,
  FolderOpen,
  HardDrive,
  Moon,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { ExamProgressBadge, LoadedExam } from '../types/exam';

interface HomeScreenProps {
  exams: LoadedExam[];
  progressByExam: Record<string, ExamProgressBadge | null>;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onLoadFolder: (files: FileList) => Promise<void>;
  onSelectExamForSetup: (examId: string) => void;
  onResumeExam: (examId: string) => void;
  onResetExam: (examId: string) => void;
  onRemoveSavedExam: (examId: string) => Promise<void>;
  onOpenAnalytics: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => Promise<void>;
  folderError: string | null;
  folderNotice: string | null;
  isLoadingFolder: boolean;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  exams,
  progressByExam,
  darkMode,
  onToggleDarkMode,
  onLoadFolder,
  onSelectExamForSetup,
  onResumeExam,
  onResetExam,
  onRemoveSavedExam,
  onOpenAnalytics,
  onExportBackup,
  onImportBackup,
  folderError,
  folderNotice,
  isLoadingFolder,
}) => {
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmResetId, setConfirmResetId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const handleFolderChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      await onLoadFolder(files);
    }
    e.target.value = '';
  };

  const handleBackupFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      await onImportBackup(file);
    }
    e.target.value = '';
  };


  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0c1420] text-slate-900 dark:text-slate-100">
      {/* Top Institutional USMLE Header Bar (#00466e) */}
      <header className="bg-[#00466e] dark:bg-[#082c45] text-white border-b border-[#003452]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <BookOpen
              className="w-5 h-5 text-sky-200 shrink-0"
              aria-hidden="true"
            />
            <span className="text-lg font-semibold tracking-tight whitespace-nowrap">
              NBME Clinical Exam Portal
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenAnalytics}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-[2px] bg-white/15 hover:bg-white/25 border border-white/30 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
              Performance Analytics
            </button>


            <button
              type="button"
              onClick={onToggleDarkMode}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-[2px] border border-white/25 text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label={
                darkMode
                  ? 'Switch to Light Mode'
                  : 'Switch to Dark High-Contrast Mode'
              }
            >
              {darkMode ? (
                <>
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  Light Mode
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  Dark Mode
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 space-y-8">
        {/* Hero / Folder Loader Header */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-2xl space-y-2">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              Self-Assessment Examination Launcher
            </h1>
            <p className="text-[15px] text-slate-600 dark:text-slate-300 leading-relaxed">
              Practice with an authentic USMLE interface, configurable blocks, and
              longitudinal performance analytics. Loaded exams, clinical figures,
              and progress save automatically in this browser—even after closing
              the tab or restarting your computer.
              Loading an updated folder later keeps your progress: answers carry
              over by question, and corrected answer keys re-score saved attempts.
            </p>
          </div>

          <div className="shrink-0">
            <input
              ref={folderInputRef}
              type="file"
              webkitdirectory=""
              multiple
              onChange={handleFolderChange}
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
            />
            <button
              type="button"
              disabled={isLoadingFolder}
              onClick={() => folderInputRef.current?.click()}
              className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-md bg-[#00466e] hover:bg-[#254676] disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-colors whitespace-nowrap cursor-pointer"
            >
              <FolderOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              {isLoadingFolder
                ? 'Saving Exam Bank...'
                : 'Load Local Question Bank Folder'}
            </button>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Select your local <span className="font-mono">nbme_bank/</span>{' '}
              folder containing <span className="font-mono">manifest.json</span>
            </p>
          </div>
        </section>


        {/* Folder & Backup Feedback Banners */}
        {folderError && (
          <div
            role="alert"
            className="flex items-start gap-3 p-4 rounded-md border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200 text-sm"
          >
            <AlertCircle
              className="w-5 h-5 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">Unable to complete action</p>
              <p className="mt-0.5 opacity-90">{folderError}</p>
            </div>
          </div>
        )}

        {folderNotice && (
          <div
            role="status"
            className="flex items-start gap-3 p-4 rounded-md border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 text-sm"
          >
            <CheckCircle2
              className="w-5 h-5 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p>{folderNotice}</p>
          </div>
        )}

        {/* Exam Catalog List */}
        <section
          aria-labelledby="available-exams-heading"
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-baseline gap-3">
              <h2
                id="available-exams-heading"
                className="text-lg font-semibold text-slate-900 dark:text-white"
              >
                Available Examinations
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {exams.length}{' '}
                {exams.length === 1 ? 'examination' : 'examinations'} ready
              </span>
            </div>

            {/* Portable Backup Controls */}
            <div className="flex items-center gap-2">
              <input
                ref={backupInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleBackupFileChange}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
              />
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131f30] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Export Backup
              </button>
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131f30] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Import Backup
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-[#131f30]">
            {exams.map((exam) => {
              const progress = progressByExam[exam.exam_id];
              const sectionSummary =
                exam.sections.length > 1
                  ? `Sections ${exam.sections[0]}–${exam.sections[exam.sections.length - 1]} (${exam.sections.length} sections)`
                  : `Section ${exam.sections[0] ?? 1}`;

              return (
                <div
                  key={exam.exam_id}
                  className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                        {exam.title}
                      </h3>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {exam.source === 'demo'
                          ? 'Built-in Preview'
                          : 'Saved Exam Bank'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      <span>{exam.questions.length} items</span>
                      <span aria-hidden="true">·</span>
                      <span>{sectionSummary}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-slate-500 dark:text-slate-400">
                        {exam.exam_id}
                      </span>
                      {exam.source === 'local' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                            <HardDrive
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                            Saved Locally
                          </span>
                        </>
                      )}
                    </div>

                    {/* Saved Progress Status Line (clean unboxed text + semantic icon) */}
                    {progress && (
                      <div className="pt-1 flex items-center gap-2 text-xs font-medium tabular-nums">
                        {progress.status === 'completed' ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                            Completed: {progress.scorePercent}% (
                            {progress.answeredCount}/{progress.totalCount}{' '}
                            answered)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-[#00466e] dark:text-sky-300">
                            <Play className="w-3.5 h-3.5" aria-hidden="true" />
                            In Progress: {progress.answeredCount}/
                            {progress.totalCount} answered ·{' '}
                            {progress.phase === 'break'
                              ? `Inter-Block Break (after Block ${progress.currentBlockIndex + 1} of ${progress.totalBlocks})`
                              : progress.phase === 'interim' || progress.phase === 'review'
                              ? `Mid-Exam Review (resumes at Block ${progress.currentBlockIndex + 1} of ${progress.totalBlocks})`
                              : `Block ${progress.currentBlockIndex + 1} of ${progress.totalBlocks}`}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Row Actions */}
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {progress ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onResumeExam(exam.exam_id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#00466e] hover:bg-[#254676] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" aria-hidden="true" />
                          {progress.status === 'completed'
                            ? 'Review Summary'
                            : 'Resume Session'}
                        </button>

                        {confirmResetId === exam.exam_id ? (
                          <div className="inline-flex items-center gap-1.5 pl-1">
                            <button
                              type="button"
                              onClick={() => {
                                onResetExam(exam.exam_id);
                                setConfirmResetId(null);
                              }}
                              className="px-3 py-2 rounded bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                            >
                              Confirm Reset
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmResetId(null)}
                              className="px-3 py-2 rounded border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => onSelectExamForSetup(exam.exam_id)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <SlidersHorizontal
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                              New Setup
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmRemoveId(null);
                                setConfirmResetId(exam.exam_id);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                              aria-label={`Reset saved progress for ${exam.title}`}
                            >
                              <RotateCcw
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                              Reset
                            </button>
                          </>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelectExamForSetup(exam.exam_id)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[#00466e] hover:bg-[#254676] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <SlidersHorizontal
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                        />
                        Configure &amp; Start
                      </button>
                    )}

                    {/* Remove Saved Local Exam Control */}
                    {exam.source === 'local' &&
                      (confirmRemoveId === exam.exam_id ? (
                        <div className="inline-flex items-center gap-1.5 pl-1">
                          <button
                            type="button"
                            disabled={removingId === exam.exam_id}
                            onClick={async () => {
                              setRemovingId(exam.exam_id);
                              try {
                                await onRemoveSavedExam(exam.exam_id);
                              } finally {
                                setRemovingId(null);
                                setConfirmRemoveId(null);
                              }
                            }}
                            className="px-3 py-2 rounded bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                          >
                            {removingId === exam.exam_id
                              ? 'Removing...'
                              : 'Confirm Remove'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveId(null)}
                            className="px-3 py-2 rounded border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmResetId(null);
                            setConfirmRemoveId(exam.exam_id);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                          aria-label={`Remove saved exam ${exam.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Remove
                        </button>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Persistence & Folder Reference (concise, clean) */}
        <section className="pt-4 border-t border-slate-200 dark:border-slate-800">
          <div className="grid md:grid-cols-2 gap-8 text-xs text-slate-600 dark:text-slate-400">
            <div className="space-y-1.5">
              <h3 className="font-semibold text-slate-800 dark:text-slate-200 text-sm">
                Local Browser Vault
              </h3>
              <p className="leading-relaxed">
                Selecting your <span className="font-mono">nbme_bank/</span>{' '}
                folder saves every question bank and full-resolution clinical
                figure directly into your browser&apos;s IndexedDB vault. All
                answers, timers, highlights, notes, and analytics remain private
                on this device with zero accounts required.
              </p>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-semibold text-slate-800 dark:text-slate-200 text-sm">
                Portable Backups &amp; Exam Tools
              </h3>
              <p className="leading-relaxed">
                Export your sessions, notes, and analytics history to a single
                JSON backup file anytime, or restore onto another browser.
                Includes stem highlighting, strikeout, zoomable radiology viewer
                with inversion, USMLE lab values, calculator, and analytics.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
