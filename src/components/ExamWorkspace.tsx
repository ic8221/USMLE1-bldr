import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Clipboard,
  Eraser,
  Flag,
  FlaskConical,
  Grid2x2,
  ImageOff,
  Menu,
  Pause,
  Pencil,
  Play,
  PlayCircle,
  Settings,
  SunMedium,
  TriangleAlert,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import {
  ExamSessionState,
  HighlightRange,
  LoadedExam,
  Question,
  QuestionImage,
} from '../types/exam';
import { formatOvertime, formatTime } from '../utils/examEngine';
import { buildIssueUrl, copyText, isSafeExternalUrl, ISSUE_KINDS } from '../utils/studyLinks';
import { ExamMode, TimerMode } from '../types/exam';
import { CalculatorModal } from './CalculatorModal';
import { ImageLightbox } from './ImageLightbox';
import { LabValuesDrawer } from './LabValuesDrawer';
import { InlineText, MarkdownRenderer } from './MarkdownRenderer';
import { choiceCells, toPlainText } from '../utils/markdown';
import { ExplanationPanel } from './ExplanationPanel';
import { NotesDrawer } from './NotesDrawer';

interface ExamWorkspaceProps {
  exam: LoadedExam;
  session: ExamSessionState;
  questionMap: Map<string, Question>;
  isReviewMode: boolean; // true when reviewing after final summary
  darkMode: boolean;
  textScale: number;
  showStrikeoutButton: boolean;
  notes: string;
  isPaused: boolean;
  onToggleDarkMode: () => void;
  onChangeTextScale: (next: number) => void;
  onToggleShowStrikeoutButton: () => void;
  onSelectAnswer: (questionId: string, letter: string) => void;
  onToggleMark: (questionId: string) => void;
  onToggleStrikethrough: (questionId: string, letter: string) => void;
  onChangeHighlights: (questionId: string, next: HighlightRange[]) => void;
  onChangeQuestionNote: (questionId: string, note: string) => void;
  onCheckTutorAnswer: (questionId: string) => void;
  onNavigateItem: (nextIndex: number) => void;
  onOpenReviewScreen: () => void;
  onTogglePause: () => void;
  onEndBlock: () => void;
  onChangeNotes: (next: string) => void;
  onReturnToSummary: () => void;
  /** Switch timed/tutor and strict/overrun while the exam is running. */
  onChangeExamMode?: (mode: ExamMode) => void;
  onChangeTimerMode?: (mode: TimerMode) => void;
  /** Pause and review already-submitted blocks before the exam ends. */
  onOpenMidReview?: () => void;
}

const TEXT_SCALE_OPTIONS = [100, 125, 150, 200] as const;

const ClinicalFigureCard: React.FC<{
  image: QuestionImage;
  onOpen: () => void;
}> = ({ image, onOpen }) => {
  const [failed, setFailed] = useState(false);
  const [inverted, setInverted] = useState(false);
  const [highContrast, setHighContrast] = useState(false);

  const filterClasses = [
    inverted ? 'invert' : '',
    highContrast ? 'contrast-150 brightness-105' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <figure className="w-fit max-w-full border border-[#c8c8c8] dark:border-slate-700 border-t-[5px] border-t-[#2a5d97] dark:border-t-sky-500 bg-white dark:bg-[#131f30] shadow-[0_1px_4px_rgba(0,0,0,0.25)] p-1.5 flex flex-col">
      <div className="flex items-center border border-[#d6d6d6] dark:border-slate-700 min-h-[180px]">
        {/* Official USMLE Left Vertical Image Toolbar: Invert / Contrast / Zoom */}
        <div className="w-[64px] shrink-0 bg-white dark:bg-[#131f30] flex flex-col items-center justify-center gap-2.5 py-2 px-1">
          <button
            type="button"
            onClick={() => setInverted((v) => !v)}
            aria-pressed={inverted}
            className={`w-full py-1.5 px-1 rounded-[2px] flex flex-col items-center gap-0.5 text-[13px] transition-colors cursor-pointer ${
              inverted
                ? 'bg-[#dcdcdc] text-black dark:bg-slate-700 dark:text-white'
                : 'text-black dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden="true">
              <rect x="2" y="2" width="20" height="20" rx="2" fill="currentColor" />
              <circle cx="12" cy="12" r="6.5" fill="none" stroke="white" strokeWidth="2" />
              <path d="M7 17 L17 7" stroke="white" strokeWidth="2" />
              <path d="M12 5.5 A6.5 6.5 0 0 0 7.4 16.6 L16.6 7.4 A6.5 6.5 0 0 0 12 5.5 Z" fill="white" />
            </svg>
            <span>Invert</span>
          </button>

          <button
            type="button"
            onClick={() => setHighContrast((v) => !v)}
            aria-pressed={highContrast}
            className={`w-full py-1.5 px-1 rounded-[2px] flex flex-col items-center gap-0.5 text-[13px] transition-colors cursor-pointer ${
              highContrast
                ? 'bg-[#dcdcdc] text-black dark:bg-slate-700 dark:text-white'
                : 'text-black dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <SunMedium className="w-6 h-6 stroke-[1.75]" aria-hidden="true" />
            <span>Contrast</span>
          </button>

          <button
            type="button"
            onClick={onOpen}
            className="w-full py-1.5 px-1 rounded-[2px] flex flex-col items-center gap-0.5 text-[13px] text-black dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label={`Open full-size zoom viewer for ${image.label}`}
          >
            <ZoomIn className="w-6 h-6 stroke-[1.75]" aria-hidden="true" />
            <span>Zoom</span>
          </button>
        </div>

        {/* Image Viewport */}
        {failed ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 p-4 text-slate-500 dark:text-slate-300 bg-slate-100 dark:bg-slate-900">
            <ImageOff className="w-7 h-7 text-slate-400" aria-hidden="true" />
            <span className="text-xs text-center">{image.label}</span>
            <span className="text-[11px] text-slate-400">Image file unavailable</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpen}
            className="flex-1 bg-white dark:bg-black flex items-center justify-center overflow-hidden cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1c4872]"
            aria-label={`Zoom image: ${image.label}`}
          >
            <img
              src={image.file}
              alt={image.label}
              referrerPolicy="no-referrer"
              onError={() => setFailed(true)}
              className={`max-w-full max-h-[340px] object-contain transition-all duration-150 ${filterClasses}`}
            />
          </button>
        )}
      </div>

      <figcaption className="sr-only">
        {image.label}
      </figcaption>
    </figure>
  );
};

export const ExamWorkspace: React.FC<ExamWorkspaceProps> = ({
  exam,
  session,
  questionMap,
  isReviewMode,
  darkMode,
  textScale,
  showStrikeoutButton,
  notes,
  isPaused,
  onToggleDarkMode,
  onChangeTextScale,
  onToggleShowStrikeoutButton,
  onSelectAnswer,
  onToggleMark,
  onToggleStrikethrough,
  onChangeHighlights,
  onChangeQuestionNote,
  onCheckTutorAnswer,
  onNavigateItem,
  onOpenReviewScreen,
  onTogglePause,
  onEndBlock,
  onChangeNotes,
  onReturnToSummary,
  onChangeExamMode,
  onChangeTimerMode,
  onOpenMidReview,
}) => {
  const [issueMenuOpen, setIssueMenuOpen] = useState(false);
  const [copiedSearch, setCopiedSearch] = useState(false);
  const [rightDrawer, setRightDrawer] = useState<'none' | 'labs' | 'notes'>('none');
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<QuestionImage | null>(null);
  const [confirmEndBlockOpen, setConfirmEndBlockOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const mainContentRef = useRef<HTMLElement | null>(null);
  const settingsRef = useRef<HTMLDivElement | null>(null);
  const issueMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    mainContentRef.current?.scrollTo({ top: 0 });
  }, [session.currentBlockIndex, session.currentItemIndex]);

  // Close Settings / Report Issue dropdowns on outside click
  useEffect(() => {
    if (!settingsOpen && !issueMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (settingsOpen && settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
      if (issueMenuOpen && issueMenuRef.current && !issueMenuRef.current.contains(e.target as Node)) {
        setIssueMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [settingsOpen, issueMenuOpen]);

  const currentBlock = session.blocks[session.currentBlockIndex];
  const currentQuestionId = currentBlock?.questionIds[session.currentItemIndex];
  const question = currentQuestionId ? questionMap.get(currentQuestionId) : undefined;

  // Column layout for table-style answer choices; null keeps the plain list.
  const choiceTable = question ? choiceCells(question) : null;

  const isTutorChecked = question ? Boolean(session.checkedQuestions[question.id]) : false;
  const isChoiceLocked = isReviewMode || isTutorChecked;

  useEffect(() => {
    setIssueMenuOpen(false);
    setCopiedSearch(false);
  }, [currentQuestionId]);

  // Authentic USMLE Keyboard Controls: A-F select choices, Esc closes dialogs/menus
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSettingsOpen(false);
        setOverviewOpen(false);
        setConfirmEndBlockOpen(false);
        setCalculatorOpen(false);
        setIssueMenuOpen(false);
        return;
      }

      if (
        !question ||
        isChoiceLocked ||
        isPaused ||
        confirmEndBlockOpen ||
        overviewOpen ||
        lightboxImage ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      ) {
        return;
      }

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const upper = e.key.toUpperCase();
      if (/^[A-J]$/.test(upper)) {
        const matchedChoice = question.choices.find(
          (c) => c.letter.toUpperCase() === upper
        );
        if (matchedChoice) {
          onSelectAnswer(question.id, matchedChoice.letter);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    question,
    isChoiceLocked,
    isPaused,
    confirmEndBlockOpen,
    overviewOpen,
    lightboxImage,
    onSelectAnswer,
  ]);

  // Day Time Remaining (official USMLE bottom-left metric: remaining current block + future blocks + break pool)
  const dayTimeRemainingSeconds = useMemo(() => {
    const remainingBlockSum = session.blocks.reduce((sum, blk, idx) => {
      if (idx < session.currentBlockIndex || blk.status === 'completed') {
        return sum;
      }
      return sum + blk.remainingSeconds;
    }, 0);
    return remainingBlockSum + session.remainingBreakSeconds;
  }, [session.blocks, session.currentBlockIndex, session.remainingBreakSeconds]);

  if (!currentBlock || !question) {
    return null;
  }

  const blockTotal = currentBlock.questionIds.length;
  const currentAnswer = session.answers[question.id];
  const isMarked = Boolean(session.marked[question.id]);
  const struckLetters = session.strikethroughs[question.id] ?? [];
  const questionHighlights = session.highlights[question.id] ?? [];
  const currentItemNote = session.questionNotes?.[question.id] ?? '';
  const showExplanation = isReviewMode || isTutorChecked;

  const isTimed = session.config.examMode === 'timed';
  const isOvertime =
    isTimed &&
    session.config.timerMode === 'overrun' &&
    currentBlock.remainingSeconds === 0 &&
    currentBlock.overtimeSeconds > 0;
  const lowTimeThreshold = Math.min(
    300,
    Math.max(15, Math.floor(currentBlock.allocatedSeconds * 0.25))
  );
  const isLowTime =
    isTimed &&
    !isOvertime &&
    currentBlock.remainingSeconds > 0 &&
    currentBlock.remainingSeconds <= lowTimeThreshold;

  const unansweredInBlock = currentBlock.questionIds.filter(
    (id) => !session.answers[id]
  ).length;
  const markedInBlock = currentBlock.questionIds.filter(
    (id) => session.marked[id]
  ).length;

  const hasPrevious = session.currentItemIndex > 0;
  const hasNext = session.currentItemIndex < blockTotal - 1;

  const completedBlockCount = session.blocks.filter((b) => b.status === 'completed').length;
  const isMidReview = isReviewMode && Boolean(session.midReview);
  const summaryLabel = isMidReview ? 'Mid-Exam Review' : 'Score Summary';
  const currentBlockAtZero = currentBlock.remainingSeconds === 0;
  const tags = question.tags;

  const isCorrectUserAnswer =
    Boolean(currentAnswer) &&
    currentAnswer.toUpperCase() === question.correct_answer.toUpperCase();

  return (
    <div className="nbme-exam h-screen flex overflow-hidden bg-white dark:bg-[#0d1520] text-slate-900 dark:text-slate-100">
      {/* OFFICIAL USMLE LEFT "QUESTION STATUS" SIDEBAR (full height on desktop) */}
      <nav
        aria-label="Question Status Navigation"
        className={`${
          mobileNavOpen
            ? 'fixed inset-y-0 left-0 z-40 flex shadow-2xl'
            : 'hidden md:flex'
        } w-[86px] shrink-0 flex-col border-r border-[#8d9aa7] dark:border-slate-700 bg-white dark:bg-[#111c2b] select-none`}
      >
        {/* Top "Question Status" Header Cell aligned with Top Navy Bar */}
        <div className="h-[60px] shrink-0 px-1.5 flex items-center justify-center text-center border-b border-[#8d9aa7] dark:border-slate-700 bg-white dark:bg-[#111c2b]">
          <span className="text-[14px] font-bold leading-tight text-slate-900 dark:text-slate-100">
            Question
            <br />
            Status
          </span>
        </div>

        {/* Scrollable Alternating Item List */}
        <div className="flex-1 overflow-y-auto nbme-scroll">
          {currentBlock.questionIds.map((qid, idx) => {
            const qObj = questionMap.get(qid);
            const isCurrent = idx === session.currentItemIndex;
            const userAns = session.answers[qid];
            const isItemMarked = Boolean(session.marked[qid]);
            const hasItemNote = Boolean(session.questionNotes?.[qid]?.trim());
            const isItemChecked =
              isReviewMode || Boolean(session.checkedQuestions[qid]);
            const isItemCorrect =
              Boolean(userAns) &&
              Boolean(qObj) &&
              userAns.toUpperCase() === qObj!.correct_answer.toUpperCase();

            return (
              <button
                key={qid}
                type="button"
                onClick={() => {
                  onNavigateItem(idx);
                  setMobileNavOpen(false);
                }}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={`Item ${idx + 1}${isItemMarked ? ', Marked' : ''}${
                  hasItemNote ? ', Has Note' : ''
                }${userAns ? `, Answered ${userAns}` : ', Unanswered'}`}
                className={`w-full h-[21px] px-1.5 grid grid-cols-[14px_1fr_24px] items-center text-[15px] tabular-nums dark:border-slate-800 transition-colors cursor-pointer ${
                  isCurrent
                    ? 'bg-[#1c4872] text-white'
                    : idx % 2 === 0
                    ? 'bg-white dark:bg-[#111c2b] text-slate-900 dark:text-slate-200 hover:bg-[#e3edf5] dark:hover:bg-slate-800'
                    : 'bg-[#d3d3d3] dark:bg-[#182538] text-slate-900 dark:text-slate-200 hover:bg-[#cddbe7] dark:hover:bg-slate-800'
                }`}
              >
                {/* Left slot: Unanswered black dot OR Review check/X */}
                <span className="flex items-center justify-center">
                  {isItemChecked ? (
                    isItemCorrect ? (
                      <CheckCircle2
                        className={`w-3.5 h-3.5 ${
                          isCurrent
                            ? 'text-emerald-300'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                        aria-hidden="true"
                      />
                    ) : (
                      <XCircle
                        className={`w-3.5 h-3.5 ${
                          isCurrent
                            ? 'text-red-300'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                        aria-hidden="true"
                      />
                    )
                  ) : !userAns ? (
                    <span
                      className={`w-[7px] h-[7px] rounded-full ${
                        isCurrent ? 'bg-white' : 'bg-slate-950 dark:bg-slate-200'
                      }`}
                      aria-hidden="true"
                    />
                  ) : null}
                </span>

                {/* Center slot: Item number */}
                <span className="text-center leading-none">{idx + 1}</span>

                {/* Right slot: USMLE Red Flag + Note Pencil */}
                <span className="flex items-center justify-end gap-0.5">
                  {isItemMarked && (
                    <Flag
                      className={`w-3 h-3 shrink-0 ${
                        isCurrent
                          ? 'text-red-300 fill-red-400'
                          : 'text-red-600 fill-red-600 dark:text-red-400 dark:fill-red-400'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  {hasItemNote && (
                    <Pencil
                      className={`w-2.5 h-2.5 shrink-0 ${
                        isCurrent
                          ? 'text-sky-200'
                          : 'text-slate-700 dark:text-sky-300'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile backdrop for sidebar */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 md:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* RIGHT SHELL: TOP BAR + MAIN WORKSPACE + BOTTOM BAR */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* TOP USMLE TEAL-NAVY BAR (#1c4872) */}
        <header className="h-[60px] shrink-0 bg-[#1c4872] dark:bg-[#082c45] text-white border-b border-[#143a5e] px-2.5 sm:px-3.5 flex items-center justify-between gap-2">
          {/* Left: Mobile Sidebar Toggle + Item/Block Info Box + Exam Title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((o) => !o)}
              aria-label="Toggle Question Status Sidebar"
              className="md:hidden p-1.5 rounded-[2px] border border-white/40 hover:bg-white/10 cursor-pointer"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>

            {/* Official USMLE White-Bordered Item/Block Info Panel */}
            <button
              type="button"
              onClick={() => setOverviewOpen(true)}
              title="Click to view Exam Overview"
              className="px-2.5 py-1 border border-white/75 hover:bg-white/10 transition-colors text-center leading-tight shrink-0 cursor-pointer tabular-nums"
            >
              <div className="text-[15px] whitespace-nowrap">
                Item: {session.currentItemIndex + 1} of {blockTotal}
              </div>
              <div className="text-[15px] whitespace-nowrap">
                Block: {session.currentBlockIndex + 1} of {session.blocks.length}
              </div>
            </button>

            <div className="hidden lg:flex flex-col justify-end self-end pb-0.5 min-w-0">
              <span className="text-[16px] text-white truncate max-w-[300px]">
                {exam.title}
                {isReviewMode ? ' (Review)' : ''}
              </span>
            </div>
          </div>

          {/* Center: Classic USMLE Previous | 1 / N | Next Navigation Cluster */}
          <div className="flex items-center gap-3 sm:gap-5 shrink-0">
            <button
              type="button"
              disabled={!hasPrevious}
              onClick={() => onNavigateItem(session.currentItemIndex - 1)}
              className="flex flex-col items-center gap-0.5 text-white hover:opacity-90 disabled:opacity-35 disabled:cursor-not-allowed transition-opacity cursor-pointer"
            >
              <span className="w-7 h-7 rounded-full bg-white text-[#1c4872] flex items-center justify-center shadow-xs">
                <ArrowLeft className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
              </span>
              <span className="text-[14px] leading-none">Previous</span>
            </button>

            <span className="text-[16px] tabular-nums text-white whitespace-nowrap">
              {session.currentItemIndex + 1} / {blockTotal}
            </span>

            <button
              type="button"
              disabled={!hasNext}
              onClick={() => onNavigateItem(session.currentItemIndex + 1)}
              className="flex flex-col items-center gap-0.5 text-white hover:opacity-90 disabled:opacity-35 disabled:cursor-not-allowed transition-opacity cursor-pointer"
            >
              <span className="w-7 h-7 rounded-full bg-white text-[#1c4872] flex items-center justify-center shadow-xs">
                <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
              </span>
              <span className="text-[14px] leading-none">Next</span>
            </button>
          </div>

          {/* Far Right: Classic USMLE White-Tile Tool Icons (Lab Values, Notes, Calculator, Settings) */}
          <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                setRightDrawer((d) => (d === 'labs' ? 'none' : 'labs'))
              }
              aria-pressed={rightDrawer === 'labs'}
              className="flex flex-col items-center gap-0.5 text-white hover:opacity-90 transition-opacity cursor-pointer"
            >
              <span
                className={`w-8 h-7 rounded-[3px] flex items-center justify-center transition-colors ${
                  rightDrawer === 'labs'
                    ? 'bg-[#f2ca52] text-[#143a5e]'
                    : 'bg-white text-black'
                }`}
              >
                <FlaskConical className="w-[18px] h-[18px] stroke-[2.25]" aria-hidden="true" />
              </span>
              <span className="text-[11px] sm:text-[14px] leading-none whitespace-nowrap">
                Lab Values
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setRightDrawer((d) => (d === 'notes' ? 'none' : 'notes'))
              }
              aria-pressed={rightDrawer === 'notes'}
              className="flex flex-col items-center gap-0.5 text-white hover:opacity-90 transition-opacity cursor-pointer"
            >
              <span
                className={`w-8 h-7 rounded-[3px] flex items-center justify-center transition-colors ${
                  rightDrawer === 'notes'
                    ? 'bg-[#f2ca52] text-[#143a5e]'
                    : 'bg-white text-black'
                }`}
              >
                <Pencil className="w-[18px] h-[18px] stroke-[2.25]" aria-hidden="true" />
              </span>
              <span className="text-[11px] sm:text-[14px] leading-none whitespace-nowrap">
                Notes
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCalculatorOpen((o) => !o)}
              aria-pressed={calculatorOpen}
              className="flex flex-col items-center gap-0.5 text-white hover:opacity-90 transition-opacity cursor-pointer"
            >
              <span
                className={`w-8 h-7 rounded-[3px] flex items-center justify-center transition-colors ${
                  calculatorOpen
                    ? 'bg-[#f2ca52] text-[#143a5e]'
                    : 'bg-white text-black'
                }`}
              >
                <Calculator className="w-[18px] h-[18px] stroke-[2.25]" aria-hidden="true" />
              </span>
              <span className="text-[11px] sm:text-[14px] leading-none whitespace-nowrap">
                Calculator
              </span>
            </button>

            {/* Settings Dropdown Menu (matching USMLE ITD screenshot) */}
            <div ref={settingsRef} className="relative">
              <button
                type="button"
                onClick={() => setSettingsOpen((o) => !o)}
                aria-expanded={settingsOpen}
                aria-haspopup="menu"
                className="flex flex-col items-center gap-0.5 text-white hover:opacity-90 transition-opacity cursor-pointer"
              >
                <span
                  className={`px-1.5 h-7 rounded-[3px] flex items-center gap-0.5 transition-colors ${
                    settingsOpen
                      ? 'bg-[#f2ca52] text-[#143a5e]'
                      : 'bg-white text-black'
                  }`}
                >
                  <Settings className="w-[18px] h-[18px] stroke-[2.25]" aria-hidden="true" />
                  <ChevronDown className="w-3 h-3" aria-hidden="true" />
                </span>
                <span className="text-[11px] sm:text-[14px] leading-none whitespace-nowrap">
                  Settings
                </span>
              </button>

              {settingsOpen && (
                <div
                  role="menu"
                  aria-label="Exam Settings"
                  className="absolute right-0 top-[54px] z-50 w-64 max-h-[calc(100vh-76px)] overflow-y-auto rounded-[3px] border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#131f30] text-slate-900 dark:text-slate-100 shadow-2xl divide-y divide-slate-200 dark:divide-slate-700"
                >
                  {/* Resize Text */}
                  <div className="p-3 space-y-2">
                    <div className="text-xs font-bold text-[#1c4872] dark:text-sky-300">
                      Resize Text
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {TEXT_SCALE_OPTIONS.map((scale) => (
                        <button
                          key={scale}
                          type="button"
                          onClick={() => onChangeTextScale(scale)}
                          className={`py-1.5 text-xs font-mono font-semibold rounded-[2px] border transition-colors cursor-pointer ${
                            textScale === scale
                              ? 'border-[#1c4872] bg-[#1c4872] text-white'
                              : 'border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {scale}%
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Color Theme */}
                  <div className="p-3 space-y-2">
                    <div className="text-xs font-bold text-[#1c4872] dark:text-sky-300">
                      Color Theme
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (darkMode) onToggleDarkMode();
                        }}
                        className={`py-1.5 px-2 text-xs font-semibold rounded-[2px] border transition-colors cursor-pointer ${
                          !darkMode
                            ? 'border-[#1c4872] bg-[#1c4872] text-white'
                            : 'border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        Default
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!darkMode) onToggleDarkMode();
                        }}
                        className={`py-1.5 px-2 text-xs font-semibold rounded-[2px] border transition-colors cursor-pointer ${
                          darkMode
                            ? 'border-sky-400 bg-[#1c4872] text-white'
                            : 'border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        Dark Theme
                      </button>
                    </div>
                  </div>

                  {/* Testing mode: switchable mid-exam */}
                  {!isReviewMode && (onChangeExamMode || onChangeTimerMode) && (
                    <div className="p-3 space-y-2" data-testid="testing-mode-settings">
                      <div className="text-xs font-bold text-[#1c4872] dark:text-sky-300">
                        Testing Mode
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['timed', 'tutor'] as ExamMode[]).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => onChangeExamMode?.(m)}
                            className={`py-1.5 px-2 text-xs font-semibold rounded-[2px] border transition-colors cursor-pointer ${
                              session.config.examMode === m
                                ? 'border-[#1c4872] bg-[#1c4872] text-white'
                                : 'border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {m === 'timed' ? 'Timed (exam)' : 'Tutor'}
                          </button>
                        ))}
                      </div>
                      {session.config.examMode === 'timed' && (
                        <div className="grid grid-cols-2 gap-1.5">
                          {(['strict', 'overrun'] as TimerMode[]).map((m) => {
                            const blocked = m === 'strict' && currentBlockAtZero && session.config.timerMode !== 'strict';
                            return (
                              <button
                                key={m}
                                type="button"
                                disabled={blocked}
                                title={blocked ? 'Block time is already used up; switching to strict would end the block' : undefined}
                                onClick={() => onChangeTimerMode?.(m)}
                                className={`py-1.5 px-2 text-xs font-semibold rounded-[2px] border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                  session.config.timerMode === m
                                    ? 'border-[#1c4872] bg-[#1c4872] text-white'
                                    : 'border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                              >
                                {m === 'strict' ? 'Strict timer' : 'Allow overtime'}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                        Tutor shows a Check Answer button and explanations as you go. Changes apply now and to later blocks.
                      </p>
                      {onOpenMidReview && (
                        <button
                          type="button"
                          disabled={completedBlockCount === 0}
                          onClick={() => {
                            setSettingsOpen(false);
                            onOpenMidReview();
                          }}
                          className="w-full mt-1 px-2.5 py-2 rounded-[2px] text-left text-xs font-semibold border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          title={completedBlockCount === 0 ? 'Submit at least one block first' : undefined}
                        >
                          Review completed blocks ({completedBlockCount})
                          <span className="block font-normal text-[10px] text-amber-800/80 dark:text-amber-300/80">
                            Pauses this block's timer; you can come back to it.
                          </span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Strikeout Button Visibility + Block Review */}
                  <div className="p-2 space-y-1">
                    <button
                      type="button"
                      onClick={onToggleShowStrikeoutButton}
                      className="w-full px-2.5 py-2 rounded-[2px] text-left text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                    >
                      <span>{showStrikeoutButton ? 'Hide Strikeout (ab)' : 'Show Strikeout (ab)'}</span>
                      <span className="font-mono text-[11px] text-[#1c4872] dark:text-sky-300">
                        {showStrikeoutButton ? 'Shown' : 'Hidden'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSettingsOpen(false);
                        if (isReviewMode) onReturnToSummary();
                        else onOpenReviewScreen();
                      }}
                      className="w-full px-2.5 py-2 rounded-[2px] text-left text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                    >
                      <span>{isReviewMode ? summaryLabel : 'Review Block Grid'}</span>
                      <Grid2x2 className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Keyboard Controls Legend */}
                  <div className="px-3 py-2.5 bg-slate-50 dark:bg-slate-900/70 text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                    <strong className="text-slate-800 dark:text-slate-200">Shortcuts:</strong>{' '}
                    Press <span className="font-mono">A–F</span> to select answer, right-click any
                    choice to strike out, drag-select stem text to highlight.
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* MIDDLE CONTENT + RIGHT SPLIT DRAWER */}
        <div className="flex-1 flex min-h-0 overflow-hidden relative">
          <main
            ref={mainContentRef}
            className="flex-1 overflow-y-auto nbme-scroll bg-white dark:bg-[#0d1520]"
          >
            <div
              className="max-w-[1400px] px-6 sm:px-9 py-5 space-y-5"
              style={{ fontSize: `${textScale}%` }}
            >
              {/* Top Row inside Content Area: Official USMLE "[ ] [Red Flag] Mark Question" */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-1 text-[16px] text-black dark:text-slate-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isMarked}
                    onChange={() => onToggleMark(question.id)}
                    className="w-3.5 h-3.5 accent-[#1c4872] cursor-pointer"
                  />
                  <Flag
                    className={`w-3.5 h-3.5 ${
                      isMarked
                        ? 'text-red-700 fill-red-600 dark:text-red-400 dark:fill-red-400'
                        : 'text-red-700 fill-red-600 dark:text-red-400 dark:fill-red-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span>Mark Question</span>
                </label>

                <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                  <div ref={issueMenuRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setIssueMenuOpen((o) => !o)}
                      className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 hover:text-amber-700 dark:hover:text-amber-300 cursor-pointer"
                      aria-expanded={issueMenuOpen}
                      title="Report a broken image, garbled text, wrong key or bad explanation"
                    >
                      <TriangleAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      Report issue
                    </button>
                    {issueMenuOpen && (
                      <div
                        role="menu"
                        className="absolute left-0 sm:left-auto sm:right-0 top-6 z-40 w-72 max-w-[calc(100vw-2rem)] rounded-[3px] border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#131f30] shadow-2xl p-1.5 text-xs"
                      >
                        <div className="px-2 py-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                          Opens a prefilled GitHub issue for <span className="font-mono">{question.id}</span>
                        </div>
                        {ISSUE_KINDS.map((kind) => (
                          <a
                            key={kind}
                            role="menuitem"
                            href={buildIssueUrl(exam, question, {
                              kind,
                              userAnswer: isReviewMode || isTutorChecked ? currentAnswer : undefined,
                              location: isReviewMode ? 'review' : 'exam',
                              includeKey: isReviewMode || isTutorChecked,
                            })}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() => setIssueMenuOpen(false)}
                            className="block px-2 py-1.5 rounded-[2px] text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            {kind}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                  {questionHighlights.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onChangeHighlights(question.id, [])}
                      className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
                      Clear highlights ({questionHighlights.length})
                    </button>
                  )}
                </div>
              </div>

              {/* Clinical Images Above Stem (with USMLE Left Invert / Contrast / Zoom Bar) */}
              {question.images && question.images.length > 0 && (
                <div
                  className={`grid gap-4 ${
                    question.images.length === 1
                      ? 'grid-cols-1 justify-items-center'
                      : 'grid-cols-1 sm:grid-cols-2'
                  }`}
                >
                  {question.images.map((img, idx) => (
                    <ClinicalFigureCard
                      key={`${question.id}-img-${idx}`}
                      image={img}
                      onOpen={() => setLightboxImage(img)}
                    />
                  ))}
                </div>
              )}

              {/* Question Stem (with Markdown Tables & Persistent Yellow Highlighting) */}
              <div data-testid="question-stem" className="leading-[1.3] text-black dark:text-slate-100">
                <MarkdownRenderer
                  content={question.stem}
                  enableHighlighting
                  highlights={questionHighlights}
                  onHighlightsChange={(next) => onChangeHighlights(question.id, next)}
                />
              </div>

              {/* Official USMLE Single Bordered Answer Choices Box */}
              <fieldset className="w-fit min-w-[260px] max-w-full border border-[#1c4872] border-b-[7px] border-b-[#1c4872] dark:border-sky-600 dark:border-b-sky-500 bg-white dark:bg-[#111c2b] pt-2 pb-3">
                <legend className="sr-only">Answer choices</legend>
                <div
                  data-testid="choices"
                  className={choiceTable ? 'grid' : undefined}
                  style={
                    choiceTable
                      ? {
                          gridTemplateColumns: `max-content repeat(${choiceTable.headers.length}, minmax(0, max-content)) auto`,
                        }
                      : undefined
                  }
                >
                  {choiceTable && (
                    <div
                      data-testid="choice-headers"
                      className="col-span-full grid grid-cols-subgrid items-end pl-1.5 pr-1 pb-1 font-bold text-black dark:text-slate-100"
                    >
                      <span />
                      {choiceTable.headers.map((header, idx) => (
                        <span key={idx} className="px-3 sm:px-4 max-w-[13em] text-center leading-tight">
                          <InlineText text={header} />
                        </span>
                      ))}
                      <span />
                    </div>
                  )}
                  {question.choices.map((choice, choiceIdx) => {
                    const isSelected = currentAnswer === choice.letter;
                    const isStruck = struckLetters.includes(choice.letter);
                    const isCorrectChoice =
                      choice.letter.toUpperCase() ===
                      question.correct_answer.toUpperCase();

                    let rowBg =
                      'dark:hover:bg-slate-800/50';
                    if (showExplanation) {
                      if (isCorrectChoice) {
                        rowBg = 'bg-emerald-50 dark:bg-emerald-950/40';
                      } else if (isSelected && !isCorrectChoice) {
                        rowBg = 'bg-red-50 dark:bg-red-950/40';
                      }
                    } else if (isSelected) {
                      rowBg = 'dark:bg-[#173049]';
                    }

                    const choiceTextClass =
                      isStruck && !showExplanation
                        ? 'line-through text-slate-400 dark:text-slate-500'
                        : 'text-slate-900 dark:text-slate-100';

                    return (
                      <div
                        key={choice.letter}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          onToggleStrikethrough(question.id, choice.letter);
                        }}
                        className={`group pl-1.5 pr-1 py-1.5 transition-colors ${
                          choiceTable
                            ? 'col-span-full grid grid-cols-subgrid items-start'
                            : 'flex items-start gap-6'
                        } ${rowBg}`}
                      >
                        <label
                          className={`cursor-pointer items-start ${
                            choiceTable ? 'grid grid-cols-subgrid' : 'flex-1 flex gap-1'
                          }`}
                          style={
                            choiceTable
                              ? { gridColumn: `1 / span ${choiceTable.headers.length + 1}` }
                              : undefined
                          }
                        >
                          <span className={choiceTable ? 'flex items-start gap-1' : 'contents'}>
                          <input
                            type="radio"
                            name={`q-${question.id}`}
                            value={choice.letter}
                            checked={isSelected}
                            disabled={isChoiceLocked}
                            onChange={() =>
                              onSelectAnswer(question.id, choice.letter)
                            }
                            className="mt-1 w-3.5 h-3.5 accent-[#1c4872] dark:accent-sky-400 shrink-0 cursor-pointer disabled:cursor-default"
                          />
                          {choiceTable && (
                            <span className={`leading-snug ${choiceTextClass}`}>{choice.letter}.</span>
                          )}
                          </span>
                          {choiceTable ? (
                            choiceTable.rows[choiceIdx].map((cell, idx) => (
                              <span
                                key={idx}
                                className={`px-3 sm:px-4 text-center leading-snug ${choiceTextClass}`}
                              >
                                <span className="sr-only">{toPlainText(choiceTable.headers[idx])}: </span>
                                <InlineText text={cell} />
                              </span>
                            ))
                          ) : (
                            <span className={`flex-1 leading-snug ${choiceTextClass}`}>
                              <span className="mr-1">{choice.letter}.</span>
                              <span>
                                <InlineText text={choice.text} />
                              </span>
                            </span>
                          )}
                        </label>

                        {/* Status Indicators in Review/Tutor Mode OR Classic USMLE "ab" Strikeout Button */}
                        <div className="flex items-center gap-2 shrink-0 pt-0.5">
                          {showExplanation && isCorrectChoice && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                              Correct
                            </span>
                          )}
                          {showExplanation && isSelected && !isCorrectChoice && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-400 whitespace-nowrap">
                              <XCircle className="w-4 h-4" aria-hidden="true" />
                              Your Answer
                            </span>
                          )}
                          {!showExplanation && showStrikeoutButton && (
                            <button
                              type="button"
                              onClick={() =>
                                onToggleStrikethrough(question.id, choice.letter)
                              }
                              aria-label={`${
                                isStruck ? 'Remove strikethrough from' : 'Cross out'
                              } choice ${choice.letter}`}
                              aria-pressed={isStruck}
                              title="Cross out choice (or right-click)"
                              className={`px-1 py-0.5 rounded-[2px] text-[14px] leading-none line-through transition-colors cursor-pointer ${
                                isStruck
                                  ? 'bg-[#1c4872] text-white'
                                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/80 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-700'
                              }`}
                            >
                              ab
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </fieldset>

              {/* Official USMLE Action Row: "Proceed to Next Item" + Tutor "Check Answer" */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {hasNext ? (
                  <button
                    type="button"
                    onClick={() => onNavigateItem(session.currentItemIndex + 1)}
                    className="nbme-proceed px-2 py-1 rounded-[4px] border-2 border-[#a7a7a7] bg-[#3375c1] hover:bg-[#2a64a8] text-white text-[14px] transition-colors cursor-pointer"
                  >
                    Proceed to Next Item
                  </button>
                ) : isReviewMode ? (
                  <button
                    type="button"
                    onClick={onReturnToSummary}
                    className="nbme-proceed px-2 py-1 rounded-[4px] border-2 border-[#a7a7a7] bg-[#3375c1] hover:bg-[#2a64a8] text-white text-[14px] transition-colors cursor-pointer"
                  >
                    Return to {summaryLabel}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenReviewScreen}
                    className="nbme-proceed px-2 py-1 rounded-[4px] border-2 border-[#a7a7a7] bg-[#3375c1] hover:bg-[#2a64a8] text-white text-[14px] transition-colors cursor-pointer"
                  >
                    Review Block Items
                  </button>
                )}

                {!isReviewMode &&
                  session.config.examMode === 'tutor' &&
                  !isTutorChecked && (
                    <button
                      type="button"
                      onClick={() => onCheckTutorAnswer(question.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[2px] bg-[#1c4872] hover:bg-[#24598b] text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <BookOpenCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      Check Answer
                    </button>
                  )}
              </div>

              {/* Review / Tutor Explanation Panel */}
              {showExplanation && (
                <section
                  key={question.id}
                  aria-label="Answer Explanation"
                  className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 space-y-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-[2px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70">
                    <div className="flex items-center gap-2.5 text-sm font-semibold">
                      <span className="text-slate-900 dark:text-white">
                        Correct Answer: {question.correct_answer}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      {!currentAnswer ? (
                        <span className="text-slate-600 dark:text-slate-400">
                          Not Answered
                        </span>
                      ) : isCorrectUserAnswer ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          You answered correctly ({currentAnswer})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400">
                          <XCircle className="w-4 h-4" aria-hidden="true" />
                          Your answer: {currentAnswer} (Incorrect)
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Study links: tags, AnKing, video */}
                  {tags && (
                    <div className="flex flex-wrap items-center gap-2 text-xs" data-testid="study-links">
                      {isSafeExternalUrl(tags.video?.url) && (
                        <a
                          href={tags.video!.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[3px] border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 font-semibold"
                        >
                          <PlayCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          {tags.video!.source ?? 'Video'}: {tags.video!.title}
                        </a>
                      )}
                      {tags.anking_search && (
                        <button
                          type="button"
                          onClick={async () => {
                            if (await copyText(tags.anking_search!)) {
                              setCopiedSearch(true);
                              window.setTimeout(() => setCopiedSearch(false), 1500);
                            }
                          }}
                          title={tags.anking_search}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[3px] border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold cursor-pointer"
                        >
                          {copiedSearch ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Clipboard className="w-3.5 h-3.5" />}
                          {copiedSearch ? 'Copied' : `Copy AnKing search (${tags.anking_note_ids?.length ?? 'cards'})`}
                        </button>
                      )}
                      <span className="text-slate-500 dark:text-slate-400">
                        {[tags.system, tags.discipline, tags.topic?.split('>').pop()?.trim()].filter(Boolean).join(' · ')}
                      </span>
                      {tags.tested_concept && (
                        <span className="basis-full text-slate-700 dark:text-slate-300">
                          <strong>Tested concept:</strong> {tags.tested_concept}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Layered explanation (falls back to the original text) */}
                  <ExplanationPanel question={question} currentAnswer={currentAnswer ?? undefined} />

                  {/* Distinct Shaded Educational Objective Box */}
                  {question.educational_objective && (
                    <div className="p-5 rounded-[2px] border border-[#1c4872]/25 dark:border-sky-500/30 bg-[#eef5fa] dark:bg-[#132338] space-y-1.5">
                      <h3 className="text-xs font-bold tracking-wide text-[#1c4872] dark:text-sky-300">
                        Educational Objective
                      </h3>
                      <p className="text-[0.95em] leading-relaxed text-slate-800 dark:text-slate-100">
                        <InlineText text={question.educational_objective} />
                      </p>
                    </div>
                  )}
                </section>
              )}
            </div>
          </main>

          {/* RIGHT DOCKED USMLE SPLIT DRAWERS */}
          <LabValuesDrawer
            isOpen={rightDrawer === 'labs'}
            onClose={() => setRightDrawer('none')}
          />
          <NotesDrawer
            isOpen={rightDrawer === 'notes'}
            examTitle={exam.title}
            currentItemNumber={session.currentItemIndex + 1}
            itemNote={currentItemNote}
            onChangeItemNote={(next) => onChangeQuestionNote(question.id, next)}
            notes={notes}
            onChangeNotes={onChangeNotes}
            onClose={() => setRightDrawer('none')}
          />
        </div>

        {/* BOTTOM USMLE TEAL-NAVY BAR (#1c4872) */}
        <footer className="h-[54px] shrink-0 bg-[#1c4872] dark:bg-[#082c45] text-white border-t border-[#143a5e] px-3 sm:px-4 flex items-center justify-between gap-3">
          {/* Left: Official USMLE White-Bordered Timer Info Panel */}
          {!isReviewMode ? (
            <div
              data-testid="exam-timer"
              className={`px-2.5 py-0.5 border text-[16px] leading-[1.25] tabular-nums shrink-0 ${
                isOvertime
                  ? 'border-red-300 bg-red-700/90 text-white'
                  : isLowTime
                  ? 'border-amber-300 bg-amber-600/35 text-amber-100'
                  : 'border-white/75 text-white'
              }`}
            >
              <div className="whitespace-nowrap">
                {isTimed ? (
                  isOvertime ? (
                    <>Block Overtime: {formatOvertime(currentBlock.overtimeSeconds)}</>
                  ) : (
                    <>Block Time Remaining: {formatTime(currentBlock.remainingSeconds)}</>
                  )
                ) : (
                  <>Block Time Elapsed: {formatTime(currentBlock.elapsedSeconds)}</>
                )}
              </div>
              <div className="whitespace-nowrap">
                Day Time Remaining: {formatTime(dayTimeRemainingSeconds)}
              </div>
            </div>
          ) : (
            <div className="px-2.5 py-1 border border-white/60 text-[11px] font-medium whitespace-nowrap">
              {isMidReview ? 'Mid-Exam Review' : 'Review Mode'} · Block {session.currentBlockIndex + 1} of {session.blocks.length}
            </div>
          )}

          {/* Center: Classic Circular Pause Button (or Review Grid link) */}
          <div className="flex items-center gap-4 shrink-0">
            {!isReviewMode && (
              <button
                type="button"
                onClick={onTogglePause}
                className="flex flex-col items-center gap-0.5 text-white hover:opacity-90 transition-opacity cursor-pointer"
              >
                <span className="w-6 h-6 rounded-full bg-white text-[#1c4872] flex items-center justify-center">
                  <Pause className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                </span>
                <span className="text-[14px] leading-none">Pause</span>
              </button>
            )}
          </div>

          {/* Right: Classic USMLE End Block Button (Red X when unanswered, White Square Play when complete) */}
          <div className="flex items-center gap-3 shrink-0">
            {isReviewMode ? (
              <button
                type="button"
                onClick={onReturnToSummary}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[2px] bg-white text-[#1c4872] hover:bg-sky-50 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Grid2x2 className="w-3.5 h-3.5" aria-hidden="true" />
                {summaryLabel}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmEndBlockOpen(true)}
                className="flex flex-col items-center gap-0.5 text-white hover:opacity-90 transition-opacity cursor-pointer"
              >
                {unansweredInBlock > 0 ? (
                  <span className="w-6 h-6 rounded-full bg-[#d32f2f] border border-white/80 text-white flex items-center justify-center">
                    <X className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                  </span>
                ) : (
                  <span className="w-6 h-6 rounded-[2px] border-2 border-white text-white flex items-center justify-center">
                    <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                  </span>
                )}
                <span className="text-[14px] leading-none whitespace-nowrap">
                  End Block
                </span>
              </button>
            )}
          </div>
        </footer>
      </div>

      {/* Floating Draggable USMLE Calculator */}
      <CalculatorModal
        isOpen={calculatorOpen}
        onClose={() => setCalculatorOpen(false)}
      />

      {/* Clinical Image Zoom Lightbox */}
      <ImageLightbox
        image={lightboxImage}
        onClose={() => setLightboxImage(null)}
      />

      {/* Exam Overview Modal (opened from top-left Item/Block box) */}
      {overviewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Exam Overview"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
        >
          <div className="max-w-lg w-full rounded-[3px] border-2 border-[#1c4872] bg-white dark:bg-[#131f30] shadow-2xl overflow-hidden">
            <div className="px-4 py-2.5 bg-[#1c4872] text-white flex items-center justify-between">
              <h2 className="text-sm font-bold">Exam Overview — {exam.title}</h2>
              <button
                type="button"
                onClick={() => setOverviewOpen(false)}
                aria-label="Close Exam Overview"
                className="p-0.5 rounded hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="p-4 space-y-4">
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-700">
                <table className="w-full text-left text-xs tabular-nums border-collapse">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                      <th className="px-3 py-2 font-semibold">Block</th>
                      <th className="px-3 py-2 font-semibold">Answered</th>
                      <th className="px-3 py-2 font-semibold">Marked</th>
                      <th className="px-3 py-2 font-semibold">Time</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {session.blocks.map((blk) => {
                      const ansCount = blk.questionIds.filter(
                        (id) => Boolean(session.answers[id])
                      ).length;
                      const mkCount = blk.questionIds.filter(
                        (id) => Boolean(session.marked[id])
                      ).length;
                      return (
                        <tr
                          key={blk.blockIndex}
                          className={
                            blk.blockIndex === session.currentBlockIndex
                              ? 'bg-[#edf4fa] dark:bg-[#16304b] font-semibold'
                              : ''
                          }
                        >
                          <td className="px-3 py-2">Block {blk.blockIndex + 1}</td>
                          <td className="px-3 py-2 font-mono">
                            {ansCount}/{blk.questionIds.length}
                          </td>
                          <td className="px-3 py-2 font-mono">{mkCount}</td>
                          <td className="px-3 py-2 font-mono">
                            {session.config.examMode === 'timed'
                              ? formatTime(blk.remainingSeconds)
                              : formatTime(blk.elapsedSeconds)}
                          </td>
                          <td className="px-3 py-2 capitalize">
                            {blk.status.replace('_', ' ')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                <span>
                  Shared Break Pool Remaining:{' '}
                  <strong className="font-mono text-slate-900 dark:text-white">
                    {formatTime(session.remainingBreakSeconds)}
                  </strong>
                </span>
                <div className="flex items-center gap-2">
                  {!isReviewMode && (
                    <button
                      type="button"
                      onClick={() => {
                        setOverviewOpen(false);
                        onOpenReviewScreen();
                      }}
                      className="px-3 py-1.5 rounded-[2px] border border-[#1c4872] text-[#1c4872] dark:border-sky-400 dark:text-sky-300 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Open Review Grid
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOverviewOpen(false)}
                    className="px-3.5 py-1.5 rounded-[2px] bg-[#1c4872] hover:bg-[#24598b] text-white font-semibold cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pause Overlay Modal */}
      {isPaused && !isReviewMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Exam Paused"
          className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full rounded-[3px] border-2 border-[#1c4872] bg-white dark:bg-[#131f30] overflow-hidden shadow-2xl">
            <div className="px-4 py-2.5 bg-[#1c4872] text-white text-sm font-bold text-center">
              Examination Paused
            </div>
            <div className="p-6 text-center space-y-5">
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                Your block timer is paused and the current item is concealed. Your answers,
                highlights, and notes are saved locally.
              </p>
              <button
                type="button"
                onClick={onTogglePause}
                className="inline-flex items-center gap-2 px-6 py-2 rounded-[2px] bg-[#1a73b8] hover:bg-[#145e98] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                Resume Block
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Official USMLE End Block Warning Modal (Red Header when Incomplete) */}
      {confirmEndBlockOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm End Block"
          className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full rounded-[3px] border border-slate-400 dark:border-slate-600 bg-white dark:bg-[#131f30] shadow-2xl overflow-hidden">
            {/* Classic USMLE Red Warning Header when unanswered items remain */}
            <div
              className={`px-4 py-2.5 text-white flex items-center justify-between ${
                unansweredInBlock > 0 ? 'bg-[#cc0000]' : 'bg-[#1c4872]'
              }`}
            >
              <h2 className="text-sm font-bold">
                {unansweredInBlock > 0
                  ? 'Warning - This block is incomplete!'
                  : `End Block ${session.currentBlockIndex + 1} of ${session.blocks.length}`}
              </h2>
              <button
                type="button"
                onClick={() => setConfirmEndBlockOpen(false)}
                aria-label="Close warning dialog"
                className="w-5 h-5 flex items-center justify-center rounded-[2px] bg-white text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 text-center space-y-5">
              <div className="space-y-1.5 text-sm text-slate-800 dark:text-slate-200 tabular-nums">
                {unansweredInBlock > 0 ? (
                  <p className="font-medium">
                    Number of unanswered items in this block:{' '}
                    <strong className="font-mono">{unansweredInBlock}</strong>
                  </p>
                ) : (
                  <p className="font-medium">
                    All {blockTotal} items in this block have been answered.
                  </p>
                )}
                {markedInBlock > 0 && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Marked items remaining: <strong className="font-mono">{markedInBlock}</strong>
                  </p>
                )}
                <p className="text-sm text-slate-700 dark:text-slate-300 pt-1">
                  If you end this block you will not be able to return.
                </p>
              </div>

              {/* Official USMLE Blue "End Block" + Amber-Brown "Remain in Block" Buttons */}
              <div className="flex items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmEndBlockOpen(false);
                    onEndBlock();
                  }}
                  className="px-5 py-2 rounded-[2px] bg-[#0066a4] hover:bg-[#005285] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  End Block
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmEndBlockOpen(false)}
                  className="px-5 py-2 rounded-[2px] bg-[#b06800] hover:bg-[#935700] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Remain in Block
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
