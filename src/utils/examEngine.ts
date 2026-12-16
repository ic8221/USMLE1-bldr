import {
  BlockState,
  ExamConfig,
  ExamMode,
  ExamProgressBadge,
  ExamSessionState,
  LoadedExam,
  ManifestEntry,
  Question,
  TimerMode,
} from '../types/exam';

export const DEFAULT_QUESTIONS_PER_BLOCK = 20;
export const DEFAULT_MAX_BLOCKS = 8;
export const SECONDS_PER_QUESTION = 90; // 1.5 minutes per question
export const DEFAULT_BREAK_POOL_SECONDS = 45 * 60; // 45 minutes

export function getQuestionsForScope(
  questions: Question[],
  selectedSection: number | 'all'
): Question[] {
  if (selectedSection === 'all') {
    return questions;
  }
  return questions.filter((q) => q.section_number === selectedSection);
}

export function getAvailableSections(questions: Question[]): number[] {
  const set = new Set<number>();
  for (const q of questions) {
    set.add(q.section_number);
  }
  return Array.from(set).sort((a, b) => a - b);
}

export function calculateMaxBlocks(
  totalScopedQuestions: number,
  questionsPerBlock: number
): number {
  if (totalScopedQuestions <= 0) return 0;
  const safePerBlock = Math.max(1, Math.floor(questionsPerBlock));
  return Math.ceil(totalScopedQuestions / safePerBlock);
}

export function calculateAutoBlockTimeSeconds(
  effectiveQuestionsInBlock: number
): number {
  return Math.max(60, Math.round(effectiveQuestionsInBlock * SECONDS_PER_QUESTION));
}

export function createDefaultExamConfig(
  questions: Question[],
  selectedSection: number | 'all' = 'all'
): ExamConfig {
  const scoped = getQuestionsForScope(questions, selectedSection);
  const totalScoped = scoped.length;

  const questionsPerBlock =
    totalScoped >= DEFAULT_QUESTIONS_PER_BLOCK
      ? DEFAULT_QUESTIONS_PER_BLOCK
      : Math.max(1, totalScoped);

  const maxBlocks = calculateMaxBlocks(totalScoped, questionsPerBlock);
  const totalBlocks =
    maxBlocks > DEFAULT_MAX_BLOCKS ? DEFAULT_MAX_BLOCKS : Math.max(1, maxBlocks);

  const firstBlockSize = Math.min(questionsPerBlock, totalScoped);
  const timePerBlockSeconds = calculateAutoBlockTimeSeconds(firstBlockSize);

  return {
    selectedSection,
    questionsPerBlock,
    totalBlocks,
    timePerBlockSeconds,
    examMode: 'timed',
    timerMode: 'strict',
    totalBreakPoolSeconds: DEFAULT_BREAK_POOL_SECONDS,
  };
}

export function buildExamBlocks(
  questions: Question[],
  config: ExamConfig
): BlockState[] {
  const scoped = getQuestionsForScope(questions, config.selectedSection);
  const safePerBlock = Math.max(1, Math.floor(config.questionsPerBlock));
  const maxBlocks = calculateMaxBlocks(scoped.length, safePerBlock);
  const blockCount = Math.max(1, Math.min(Math.floor(config.totalBlocks), maxBlocks));

  const blocks: BlockState[] = [];
  for (let i = 0; i < blockCount; i++) {
    const start = i * safePerBlock;
    const slice = scoped.slice(start, start + safePerBlock);
    if (slice.length === 0) break;

    // For a partial final block, scale time proportionally if it differs from questionsPerBlock,
    // while keeping full blocks at the configured timePerBlockSeconds.
    const allocatedSeconds =
      slice.length === safePerBlock
        ? config.timePerBlockSeconds
        : Math.max(
            60,
            Math.round((config.timePerBlockSeconds / safePerBlock) * slice.length)
          );

    blocks.push({
      blockIndex: i,
      questionIds: slice.map((q) => q.id),
      allocatedSeconds,
      remainingSeconds: allocatedSeconds,
      elapsedSeconds: 0,
      overtimeSeconds: 0,
      status: i === 0 ? 'in_progress' : 'not_started',
      lockedByTimer: false,
    });
  }

  return blocks;
}

export function createExamSession(
  exam: LoadedExam,
  config: ExamConfig,
  now: number = Date.now()
): ExamSessionState {
  const blocks = buildExamBlocks(exam.questions, config);
  return {
    examId: exam.exam_id,
    config,
    phase: 'exam',
    currentBlockIndex: 0,
    currentItemIndex: 0,
    blocks,
    answers: {},
    marked: {},
    strikethroughs: {},
    highlights: {},
    checkedQuestions: {},
    remainingBreakSeconds: config.totalBreakPoolSeconds,
    breakOvertimeSeconds: 0,
    breakRunning: false,
    startedAt: now,
    updatedAt: now,
  };
}

export interface TimerTickResult {
  block: BlockState;
  autoSubmitted: boolean;
}

/**
 * Advances the active block timer by 1 second.
 * - Tutor (untimed) mode: increments elapsedSeconds only.
 * - Timed Strict mode: decrements remainingSeconds to 0, then locks & flags autoSubmitted.
 * - Timed Overrun mode: decrements remainingSeconds to 0, then increments overtimeSeconds without locking.
 */
export function tickBlockTimer(
  block: BlockState,
  examMode: ExamMode,
  timerMode: TimerMode,
  now: number = Date.now()
): TimerTickResult {
  if (block.status === 'completed') {
    return { block, autoSubmitted: false };
  }

  if (examMode === 'tutor') {
    return {
      block: {
        ...block,
        status: 'in_progress',
        elapsedSeconds: block.elapsedSeconds + 1,
      },
      autoSubmitted: false,
    };
  }

  // Timed mode
  if (block.remainingSeconds > 0) {
    const nextRemaining = block.remainingSeconds - 1;
    const hitZero = nextRemaining === 0;

    if (hitZero && timerMode === 'strict') {
      return {
        block: {
          ...block,
          remainingSeconds: 0,
          elapsedSeconds: block.elapsedSeconds + 1,
          status: 'completed',
          lockedByTimer: true,
          completedAt: now,
        },
        autoSubmitted: true,
      };
    }

    return {
      block: {
        ...block,
        status: 'in_progress',
        remainingSeconds: nextRemaining,
        elapsedSeconds: block.elapsedSeconds + 1,
      },
      autoSubmitted: false,
    };
  }

  // Remaining is already 0
  if (timerMode === 'strict') {
    return {
      block: {
        ...block,
        status: 'completed',
        lockedByTimer: true,
        completedAt: block.completedAt ?? now,
      },
      autoSubmitted: true,
    };
  }

  // Overrun / Flexible mode: count UP overtime without locking
  return {
    block: {
      ...block,
      status: 'in_progress',
      remainingSeconds: 0,
      elapsedSeconds: block.elapsedSeconds + 1,
      overtimeSeconds: block.overtimeSeconds + 1,
    },
    autoSubmitted: false,
  };
}

export interface BreakTickResult {
  remainingBreakSeconds: number;
  breakOvertimeSeconds: number;
  poolExhausted: boolean;
}

export function tickBreakTimer(
  remainingBreakSeconds: number,
  breakOvertimeSeconds: number,
  timerMode: TimerMode
): BreakTickResult {
  if (remainingBreakSeconds > 0) {
    const next = remainingBreakSeconds - 1;
    return {
      remainingBreakSeconds: next,
      breakOvertimeSeconds,
      poolExhausted: next === 0,
    };
  }

  // Already at 00:00
  if (timerMode === 'overrun') {
    return {
      remainingBreakSeconds: 0,
      breakOvertimeSeconds: breakOvertimeSeconds + 1,
      poolExhausted: true,
    };
  }

  return {
    remainingBreakSeconds: 0,
    breakOvertimeSeconds,
    poolExhausted: true,
  };
}

export function completeCurrentBlock(
  session: ExamSessionState,
  lockedByTimer = false,
  now: number = Date.now()
): ExamSessionState {
  const updatedBlocks = session.blocks.map((blk, idx) =>
    idx === session.currentBlockIndex
      ? {
          ...blk,
          status: 'completed' as const,
          lockedByTimer: blk.lockedByTimer || lockedByTimer,
          completedAt: blk.completedAt ?? now,
        }
      : blk
  );

  const hasMoreBlocks = session.currentBlockIndex < updatedBlocks.length - 1;

  return {
    ...session,
    blocks: updatedBlocks,
    phase: hasMoreBlocks ? 'break' : 'summary',
    breakRunning: false,
    updatedAt: now,
    completedAt: hasMoreBlocks ? session.completedAt : now,
  };
}

export function startNextBlock(
  session: ExamSessionState,
  now: number = Date.now()
): ExamSessionState {
  const nextIndex = session.currentBlockIndex + 1;
  if (nextIndex >= session.blocks.length) {
    return {
      ...session,
      phase: 'summary',
      breakRunning: false,
      completedAt: session.completedAt ?? now,
      updatedAt: now,
    };
  }

  const updatedBlocks = session.blocks.map((blk, idx) =>
    idx === nextIndex ? { ...blk, status: 'in_progress' as const } : blk
  );

  return {
    ...session,
    blocks: updatedBlocks,
    currentBlockIndex: nextIndex,
    currentItemIndex: 0,
    phase: 'exam',
    breakRunning: false,
    updatedAt: now,
  };
}

export function formatTime(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatOvertime(overtimeSeconds: number): string {
  return `+${formatTime(overtimeSeconds)}`;
}

export interface BlockSummaryStats {
  blockIndex: number;
  totalQuestions: number;
  answered: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  percent: number;
  elapsedSeconds: number;
  overtimeSeconds: number;
  status: BlockState['status'];
  lockedByTimer: boolean;
}

export interface ExamSummaryStats {
  totalQuestions: number;
  answered: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  percent: number;
  totalElapsedSeconds: number;
  totalOvertimeSeconds: number;
  blockStats: BlockSummaryStats[];
}

export function computeExamSummary(
  session: ExamSessionState,
  questionMap: Map<string, Question>
): ExamSummaryStats {
  const isFinished =
    session.phase === 'summary' ||
    (session.phase === 'review' && !session.midReview);

  let totalQuestions = 0;
  let totalAnswered = 0;
  let totalCorrect = 0;
  let totalIncorrect = 0;
  let totalElapsedSeconds = 0;
  let totalOvertimeSeconds = 0;

  const blockStats: BlockSummaryStats[] = session.blocks.map((block) => {
    let answered = 0;
    let correct = 0;
    let incorrect = 0;

    for (const qid of block.questionIds) {
      const q = questionMap.get(qid);
      const userAnswer = session.answers[qid];
      if (userAnswer) {
        answered++;
        if (q && userAnswer.toUpperCase() === q.correct_answer.toUpperCase()) {
          correct++;
        } else {
          incorrect++;
        }
      }
    }

    // Never-started blocks on an exam ended early are left out of overall scoring.
    const excludeFromScoring =
      isFinished && block.status === 'not_started' && answered === 0;

    const total = block.questionIds.length;
    const unanswered = excludeFromScoring ? 0 : total - answered;
    const percent =
      excludeFromScoring || total === 0 ? 0 : Math.round((correct / total) * 100);

    if (!excludeFromScoring) {
      totalQuestions += total;
      totalAnswered += answered;
      totalCorrect += correct;
      totalIncorrect += incorrect;
      totalElapsedSeconds += block.elapsedSeconds;
      totalOvertimeSeconds += block.overtimeSeconds;
    }

    return {
      blockIndex: block.blockIndex,
      totalQuestions: total,
      answered,
      correct,
      incorrect,
      unanswered,
      percent,
      elapsedSeconds: block.elapsedSeconds,
      overtimeSeconds: block.overtimeSeconds,
      status: block.status,
      lockedByTimer: block.lockedByTimer,
    };
  });

  const unanswered = totalQuestions - totalAnswered;
  const percent =
    totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;

  return {
    totalQuestions,
    answered: totalAnswered,
    correct: totalCorrect,
    incorrect: totalIncorrect,
    unanswered,
    percent,
    totalElapsedSeconds,
    totalOvertimeSeconds,
    blockStats,
  };
}

export function computeProgressBadge(
  session: ExamSessionState | null,
  questionMap: Map<string, Question>
): ExamProgressBadge | null {
  if (!session || session.blocks.length === 0) return null;

  const isFinished =
    session.phase === 'summary' ||
    (session.phase === 'review' && !session.midReview) ||
    session.blocks.every((b) => b.status === 'completed');

  const scoredBlocks = isFinished
    ? session.blocks.filter(
        (b) =>
          b.status !== 'not_started' ||
          b.questionIds.some((id) => Boolean(session.answers[id]))
      )
    : session.blocks;

  const allIds = scoredBlocks.flatMap((b) => b.questionIds);
  const totalCount = allIds.length;
  const answeredCount = allIds.filter((id) => Boolean(session.answers[id])).length;

  if (isFinished) {
    const summary = computeExamSummary(session, questionMap);
    return {
      status: 'completed',
      answeredCount,
      totalCount,
      currentBlockIndex: Math.max(0, scoredBlocks.length - 1),
      totalBlocks: session.blocks.length,
      scorePercent: summary.percent,
      phase: session.phase,
    };
  }

  return {
    status: 'in_progress',
    answeredCount,
    totalCount,
    // During a mid-exam review, show the block the student will resume
    // (the next one when the review was opened from a break)
    currentBlockIndex: session.midReview
      ? Math.min(
          session.blocks.length - 1,
          session.midReview.blockIndex + (session.midReview.resumePhase === 'break' ? 1 : 0)
        )
      : session.currentBlockIndex,
    totalBlocks: session.blocks.length,
    phase: session.phase,
  };
}

/**
 * Normalizes paths from `<input webkitdirectory>` by stripping the leading root folder name
 * (e.g. `nbme_bank/exams/nbme_26.json` -> `exams/nbme_26.json`).
 */
export function normalizeFolderPath(rawPath: string): string {
  const cleaned = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
  const parts = cleaned.split('/');
  if (parts.length > 1) {
    return parts.slice(1).join('/');
  }
  return cleaned;
}

export function formatExamTitle(examId: string, customTitle?: string): string {
  if (customTitle && customTitle.trim().length > 0) {
    return customTitle.trim();
  }
  return examId
    .replace(/[_-]+/g, ' ')
    .replace(/\bnbme\b/i, 'NBME')
    .replace(/\busmle\b/i, 'USMLE')
    .replace(/\bcbssa\b/i, 'CBSSA')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export interface VirtualBankFile {
  relativePath: string; // normalized path relative to nbme_bank root
  text?: string;
  objectUrl?: string;
}

export interface ParsedBankResult {
  exams: LoadedExam[];
  rawExams: LoadedExam[];
  warnings: string[];
}

/** Cleans a bank-relative media path (backslashes, leading slashes). */
export function cleanMediaPath(path: string): string {
  return path.replace(/\\/g, '/').replace(/^\/+/, '');
}

/** Every bank-relative media file a question uses: its images and glossary First Aid figures. */
export function questionMediaPaths(q: Question): string[] {
  const paths = (q.images ?? []).map((img) => cleanMediaPath(img.file));
  for (const entry of Object.values(q.glossary ?? {})) {
    if (entry?.fa_figure) paths.push(cleanMediaPath(entry.fa_figure));
  }
  return paths;
}

/**
 * Returns the question with every media path (images and glossary figures) cleaned and, when
 * `resolve` knows the file, replaced by its loadable URL.
 */
export function resolveQuestionMedia(
  q: Question,
  resolve: (cleanPath: string) => string | undefined
): Question {
  const images = q.images?.map((img) => {
    const clean = cleanMediaPath(img.file);
    return { ...img, file: resolve(clean) ?? clean };
  });
  let glossary = q.glossary;
  if (glossary && Object.values(glossary).some((e) => e?.fa_figure)) {
    glossary = Object.fromEntries(
      Object.entries(glossary).map(([key, entry]) => {
        if (!entry?.fa_figure) return [key, entry];
        const clean = cleanMediaPath(entry.fa_figure);
        return [key, { ...entry, fa_figure: resolve(clean) ?? clean }];
      })
    );
  }
  return {
    ...q,
    images: images && images.length > 0 ? images : undefined,
    ...(glossary ? { glossary } : {}),
  };
}

export function parseQuestionBankEntries(
  files: VirtualBankFile[]
): ParsedBankResult {
  const byPath = new Map<string, VirtualBankFile>();
  const byLowerPath = new Map<string, VirtualBankFile>();

  for (const f of files) {
    const norm = f.relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
    byPath.set(norm, f);
    byLowerPath.set(norm.toLowerCase(), f);
  }

  const manifestFile = byPath.get('manifest.json') ?? byLowerPath.get('manifest.json');
  if (!manifestFile || !manifestFile.text) {
    throw new Error(
      'Could not find manifest.json at the root of the selected folder. Please select your nbme_bank/ folder.'
    );
  }

  let manifest: ManifestEntry[];
  try {
    const parsed = JSON.parse(manifestFile.text);
    if (!Array.isArray(parsed)) {
      throw new Error('manifest.json must be a JSON array.');
    }
    manifest = parsed;
  } catch (err) {
    throw new Error(
      `Failed to parse manifest.json: ${err instanceof Error ? err.message : 'Invalid JSON'}`
    );
  }

  const exams: LoadedExam[] = [];
  const rawExams: LoadedExam[] = [];
  const warnings: string[] = [];

  for (const entry of manifest) {
    const targetPath = entry.file.replace(/\\/g, '/').replace(/^\/+/, '');
    const examFile = byPath.get(targetPath) ?? byLowerPath.get(targetPath.toLowerCase());
    if (!examFile || !examFile.text) {
      warnings.push(`Missing exam file "${entry.file}" for ${entry.exam_id}.`);
      continue;
    }

    let rawQuestions: Question[];
    try {
      const parsed = JSON.parse(examFile.text);
      if (!Array.isArray(parsed)) {
        warnings.push(`Exam file "${entry.file}" did not contain a question array.`);
        continue;
      }
      rawQuestions = parsed;
    } catch {
      warnings.push(`Could not parse JSON in "${entry.file}".`);
      continue;
    }

    const normalizedRawQuestions: Question[] = [];
    const hydratedQuestions: Question[] = rawQuestions.map((q, idx) => {
      const baseQuestion: Question = {
        ...q,
        id: q.id || `${entry.exam_id}_q${idx + 1}`,
        exam_id: q.exam_id || entry.exam_id,
        section_number: Number(q.section_number) || 1,
        item_number: Number(q.item_number) || idx + 1,
      };

      normalizedRawQuestions.push(resolveQuestionMedia(baseQuestion, () => undefined));

      return resolveQuestionMedia(baseQuestion, (clean) => {
        const matched = byPath.get(clean) ?? byLowerPath.get(clean.toLowerCase());
        return matched?.objectUrl;
      });
    });

    const title = formatExamTitle(entry.exam_id, entry.title);
    const sections = getAvailableSections(hydratedQuestions);

    exams.push({
      exam_id: entry.exam_id,
      title,
      source: 'local',
      questions: hydratedQuestions,
      sections,
    });

    rawExams.push({
      exam_id: entry.exam_id,
      title,
      source: 'local',
      questions: normalizedRawQuestions,
      sections,
    });
  }

  if (exams.length === 0) {
    throw new Error(
      warnings.length > 0
        ? warnings[0]
        : 'No valid exams were found in manifest.json.'
    );
  }

  return { exams, rawExams, warnings };
}
