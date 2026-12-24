/**
 * Keeps a student's progress when an updated nbme_bank folder is loaded.
 *
 * Sessions and analytics are keyed by exam_id and question id, so a new
 * folder with the same ids picks up where the student left off. This module
 * reports what changed between bank versions, repairs saved sessions whose
 * questions were removed or whose choices changed, and re-scores saved
 * attempts against corrected answer keys.
 */
import {
  CompletedAttemptRecord,
  ExamSessionState,
  LoadedExam,
  Question,
} from '../types/exam';
import { classifyQuestion } from './analyticsEngine';
import { normalizeTaskType } from './scoreModel';

export interface BankDiff {
  examId: string;
  added: string[];
  removed: string[];
  keyChanged: string[];
  contentChanged: string[]; // stem, choices, images, explanation, explanation_v2 or glossary edited
}

function contentSignature(q: Question): string {
  return JSON.stringify([
    q.stem,
    q.choices.map((c) => `${c.letter}:${c.text}`),
    q.choice_headers ?? null,
    (q.images ?? []).map((i) => i.label),
    q.explanation,
    q.educational_objective,
    q.explanation_v2 ?? null,
    // Glossary text only: figure paths become per-session blob URLs once loaded.
    Object.entries(q.glossary ?? {})
      .map(([k, e]) => [k, e?.term, e?.blurb, e?.fa_page, Boolean(e?.fa_figure)])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
  ]);
}

export function diffExamVersions(oldExam: LoadedExam, newExam: LoadedExam): BankDiff {
  const oldMap = new Map(oldExam.questions.map((q) => [q.id, q]));
  const newMap = new Map(newExam.questions.map((q) => [q.id, q]));
  const diff: BankDiff = {
    examId: newExam.exam_id,
    added: [],
    removed: [],
    keyChanged: [],
    contentChanged: [],
  };
  for (const [id, nq] of newMap) {
    const oq = oldMap.get(id);
    if (!oq) {
      diff.added.push(id);
      continue;
    }
    if (oq.correct_answer.toUpperCase() !== nq.correct_answer.toUpperCase()) diff.keyChanged.push(id);
    else if (contentSignature(oq) !== contentSignature(nq)) diff.contentChanged.push(id);
  }
  for (const id of oldMap.keys()) if (!newMap.has(id)) diff.removed.push(id);
  return diff;
}

export function hasChanges(d: BankDiff): boolean {
  return d.added.length + d.removed.length + d.keyChanged.length + d.contentChanged.length > 0;
}

export interface SessionRepair {
  session: ExamSessionState;
  droppedQuestions: number;
  clearedAnswers: number;
}

/**
 * Removes questions that no longer exist from a saved session's blocks and
 * clears answers whose letter is no longer a choice. Everything else
 * (answers, marks, notes, highlights, timers) is kept as is.
 */
export function reconcileSession(session: ExamSessionState, exam: LoadedExam): SessionRepair {
  const qMap = new Map(exam.questions.map((q) => [q.id, q]));
  let dropped = 0;
  let cleared = 0;

  const blocks = session.blocks.map((b) => {
    const kept = b.questionIds.filter((id) => qMap.has(id));
    dropped += b.questionIds.length - kept.length;
    return kept.length === b.questionIds.length ? b : { ...b, questionIds: kept };
  });

  const answers: Record<string, string> = {};
  for (const [id, letter] of Object.entries(session.answers)) {
    const q = qMap.get(id);
    if (!q) continue;
    if (q.choices.some((c) => c.letter.toUpperCase() === letter.toUpperCase())) answers[id] = letter;
    else cleared++;
  }

  if (dropped === 0 && cleared === 0) return { session, droppedQuestions: 0, clearedAnswers: 0 };

  // Drop blocks emptied entirely, then keep the cursor on a valid item
  const nonEmpty = blocks.filter((b) => b.questionIds.length > 0).map((b, i) => ({ ...b, blockIndex: i }));
  const safeBlocks = nonEmpty.length > 0 ? nonEmpty : blocks.slice(0, 1);
  // Stay on the same question when it still exists; otherwise the nearest valid item
  const curQid = session.blocks[session.currentBlockIndex]?.questionIds[session.currentItemIndex];
  const curBlock = Math.min(session.currentBlockIndex, safeBlocks.length - 1);
  const sameIdx = curQid ? safeBlocks[curBlock]?.questionIds.indexOf(curQid) ?? -1 : -1;
  const curItem =
    sameIdx >= 0
      ? sameIdx
      : Math.min(session.currentItemIndex, Math.max(0, (safeBlocks[curBlock]?.questionIds.length ?? 1) - 1));
  const clampMid = session.midReview
    ? {
        ...session.midReview,
        blockIndex: Math.min(session.midReview.blockIndex, safeBlocks.length - 1),
        itemIndex: Math.min(
          session.midReview.itemIndex,
          Math.max(0, (safeBlocks[Math.min(session.midReview.blockIndex, safeBlocks.length - 1)]?.questionIds.length ?? 1) - 1)
        ),
      }
    : undefined;

  return {
    session: {
      ...session,
      blocks: safeBlocks,
      answers,
      currentBlockIndex: curBlock,
      currentItemIndex: curItem,
      midReview: clampMid,
      updatedAt: Date.now(),
    },
    droppedQuestions: dropped,
    clearedAnswers: cleared,
  };
}

/** Re-scores a saved attempt against the current bank (corrected keys, new tags). */
export function rescoreAttempt(record: CompletedAttemptRecord, exam: LoadedExam): CompletedAttemptRecord {
  const qMap = new Map(exam.questions.map((q) => [q.id, q]));
  const items = record.items
    .filter((it) => qMap.has(it.questionId))
    .map((it) => {
      const q = qMap.get(it.questionId)!;
      const { discipline, system } = classifyQuestion(q);
      const isCorrect =
        it.isAnswered && Boolean(it.userAnswer) && it.userAnswer!.toUpperCase() === q.correct_answer.toUpperCase();
      return {
        ...it,
        correctAnswer: q.correct_answer,
        isCorrect,
        discipline,
        system,
        topic: q.tags?.topic || q.topic,
        taskType: normalizeTaskType(q.tags?.task_type),
        testedConcept: q.tags?.tested_concept,
        ankingSearch: q.tags?.anking_search,
        videoUrl: q.tags?.video?.url,
        videoTitle: q.tags?.video?.title,
      };
    });
  const blocks = record.blocks.map((b) => {
    const bi = items.filter((i) => i.blockIndex === b.blockIndex);
    const answered = bi.filter((i) => i.isAnswered).length;
    const correct = bi.filter((i) => i.isCorrect).length;
    return { ...b, totalQuestions: bi.length, answered, correct, incorrect: answered - correct };
  });
  return { ...record, items, blocks };
}

/** One readable line per updated exam for the load notice. */
export function describeUpdate(
  title: string,
  d: BankDiff,
  repair?: { droppedQuestions: number; clearedAnswers: number },
  rescored = 0
): string {
  const parts: string[] = [];
  if (d.keyChanged.length) parts.push(`${d.keyChanged.length} answer key${d.keyChanged.length === 1 ? '' : 's'} corrected`);
  if (d.contentChanged.length) parts.push(`${d.contentChanged.length} question${d.contentChanged.length === 1 ? '' : 's'} edited`);
  if (d.added.length) parts.push(`${d.added.length} added`);
  if (d.removed.length) parts.push(`${d.removed.length} removed`);
  let line = `${title}: ${parts.join(', ') || 'no changes'}`;
  const kept: string[] = [];
  if (repair && (repair.droppedQuestions || repair.clearedAnswers)) {
    if (repair.droppedQuestions) kept.push(`${repair.droppedQuestions} removed question${repair.droppedQuestions === 1 ? '' : 's'} taken out of your session`);
    if (repair.clearedAnswers) kept.push(`${repair.clearedAnswers} answer${repair.clearedAnswers === 1 ? '' : 's'} cleared because the choices changed`);
  }
  if (rescored) kept.push(`${rescored} saved attempt${rescored === 1 ? '' : 's'} re-scored`);
  if (kept.length) line += ` (${kept.join('; ')})`;
  return line;
}
