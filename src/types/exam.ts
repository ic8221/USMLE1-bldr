export interface ManifestEntry {
  exam_id: string;
  file: string;
  count: number;
  title?: string;
}

export interface QuestionChoice {
  letter: string;
  text: string;
}

export interface QuestionImage {
  file: string;
  label: string;
}

export interface Question {
  id: string;
  exam_id: string;
  page?: number;
  section_number: number;
  item_number: number;
  stem: string;
  choices: QuestionChoice[];
  /**
   * Column headings for table-style answer choices. Each choice's text then holds one cell per
   * heading, separated by " | " (e.g. "↑ | normal").
   */
  choice_headers?: string[];
  correct_answer: string;
  explanation: string;
  educational_objective: string;
  images?: QuestionImage[];
  /** Optional explicit categorization metadata supported in local nbme_bank JSON */
  category?: string;
  discipline?: string;
  subject?: string;
  system?: string;
  topic?: string;
  /** Per-question study tags merged into nbme_bank_fixed (system, discipline, AnKing, video). */
  tags?: QuestionTags;
  /** Layered explanation (bottom line, clues, why-not per choice...). Falls back to `explanation` when absent. */
  explanation_v2?: ExplanationV2;
  /** Glossary blurbs for the [[terms]] used in this question's explanation, keyed by lower-case term. */
  glossary?: Record<string, GlossaryEntry>;
}

export interface GlossaryEntry {
  term: string;
  blurb: string;
  /** First Aid for the USMLE Step 1 (2026) page where the topic is covered, when known. */
  fa_page?: number;
  /**
   * First Aid excerpt image for recurring concepts, as a path inside the bank folder
   * (e.g. images/fa/graves_disease.jpg). Lives only in the local bank, never in this repo.
   */
  fa_figure?: string;
}

/**
 * Layered explanation. Text fields are Markdown-lite: **bold** and [[term]] / [[term|label]]
 * glossary links. `table` is a GFM pipe table.
 */
export interface ExplanationV2 {
  bottom_line: string;
  clues: string[];
  /** One line per wrong choice, keyed by choice letter. */
  why_not: Record<string, string>;
  table?: string | null;
  deeper?: string | null;
  next_ask?: string[];
}

export interface QuestionVideo {
  source?: string;
  title: string;
  url: string;
}

export interface QuestionTags {
  system?: string;
  discipline?: string;
  topic?: string;
  tested_concept?: string;
  task_type?: string;
  anking_note_ids?: number[];
  anking_search?: string;
  video?: QuestionVideo | null;
}

export interface LoadedExam {
  exam_id: string;
  title: string;
  source: 'demo' | 'local';
  questions: Question[];
  sections: number[];
}

export type ExamMode = 'timed' | 'tutor';
export type TimerMode = 'strict' | 'overrun';

export interface ExamConfig {
  selectedSection: number | 'all';
  questionsPerBlock: number;
  totalBlocks: number;
  timePerBlockSeconds: number;
  examMode: ExamMode;
  timerMode: TimerMode;
  totalBreakPoolSeconds: number;
}

export interface HighlightRange {
  blockId: string;
  start: number;
  end: number;
}

export interface BlockState {
  blockIndex: number; // 0-based
  questionIds: string[];
  allocatedSeconds: number;
  remainingSeconds: number;
  elapsedSeconds: number;
  overtimeSeconds: number;
  status: 'not_started' | 'in_progress' | 'completed';
  lockedByTimer: boolean;
  completedAt?: number;
}

/**
 * 'interim' = mid-exam review grid of completed blocks (the exam is not over).
 * 'review' with `midReview` set = reviewing a completed block's explanations mid-exam.
 */
export type SessionPhase = 'exam' | 'break' | 'summary' | 'review' | 'interim';

/** Where to send the student back to after a mid-exam review of completed blocks. */
export interface MidReviewState {
  resumePhase: 'exam' | 'break';
  blockIndex: number;
  itemIndex: number;
}

export interface ExamSessionState {
  examId: string;
  config: ExamConfig;
  phase: SessionPhase;
  currentBlockIndex: number;
  currentItemIndex: number; // index within current block
  blocks: BlockState[];
  answers: Record<string, string>; // question.id -> chosen letter
  marked: Record<string, boolean>; // question.id -> flagged
  strikethroughs: Record<string, string[]>; // question.id -> letters struck out
  highlights: Record<string, HighlightRange[]>; // question.id -> ranges
  checkedQuestions: Record<string, boolean>; // tutor mode revealed questions
  questionNotes?: Record<string, string>; // per-question notes (drives USMLE sidebar pencil icon)
  questionSeconds?: Record<string, number>; // seconds spent on each question (pacing analysis)
  firstAnswers?: Record<string, string>; // first choice picked (answer-change analysis)
  midReview?: MidReviewState; // set while reviewing completed blocks before the exam ends
  remainingBreakSeconds: number;
  breakOvertimeSeconds: number;
  breakRunning: boolean;
  startedAt: number;
  updatedAt: number;
  completedAt?: number;
}

export interface UIPreferences {
  darkMode: boolean;
  textScale: number; // 100, 125, 150, 200
  showStrikeoutButton: boolean;
}

export interface ExamProgressBadge {
  status: 'not_started' | 'in_progress' | 'completed';
  answeredCount: number;
  totalCount: number;
  currentBlockIndex: number;
  totalBlocks: number;
  scorePercent?: number;
  phase?: SessionPhase;
}

export interface AnalyticsItemRecord {
  questionId: string;
  blockIndex: number;
  itemIndex: number;
  sectionNumber: number;
  itemNumber: number;
  discipline: string;
  system: string;
  topic?: string;
  userAnswer?: string;
  correctAnswer: string;
  isAnswered: boolean;
  isCorrect: boolean;
  blockCompleted: boolean;
  stemPreview: string;
  educationalObjective: string;
  taskType?: string;
  testedConcept?: string;
  ankingSearch?: string;
  videoUrl?: string;
  videoTitle?: string;
  secondsSpent?: number;
  firstAnswer?: string;
}

export interface AnalyticsBlockRecord {
  blockIndex: number;
  status: BlockState['status'];
  totalQuestions: number;
  answered: number;
  correct: number;
  incorrect: number;
  elapsedSeconds: number;
  overtimeSeconds: number;
  completedAt?: number;
}

export interface CompletedAttemptRecord {
  attemptId: string; // `${examId}:${startedAt}`
  examId: string;
  examTitle: string;
  startedAt: number;
  updatedAt: number;
  completedAt?: number;
  examMode: ExamMode;
  blocks: AnalyticsBlockRecord[];
  items: AnalyticsItemRecord[];
}
