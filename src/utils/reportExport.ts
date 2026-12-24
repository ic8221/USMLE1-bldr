import { AnalyticsItemRecord, ExamSessionState, LoadedExam } from '../types/exam';
import type { PassPrediction } from './scoreModel';

/** Below this many scored questions the report shows no pass estimate, so the export leaves it out too. */
export const MIN_ITEMS_FOR_ESTIMATE = 20;

/** The pass range is only present when the score model provides one. */
type ExportPrediction = Pick<
  PassPrediction,
  'passProbability' | 'predictedScore' | 'scoreLow' | 'scoreHigh'
> & { passLow?: number; passHigh?: number };

const COLUMNS = [
  'question_id',
  'block',
  'item',
  'result',
  'your_answer',
  'correct_answer',
  'first_answer',
  'marked',
  'seconds',
  'system',
  'discipline',
  'task',
  'topic',
  'tested_concept',
] as const;

const pct = (n: number, d: number) => (d ? `${((n / d) * 100).toFixed(1)}%` : 'n/a');

function csvCell(value: string | number | undefined): string {
  const s = String(value ?? '').replace(/\s+/g, ' ').trim();
  return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function localDateTime(ms: number): string {
  const d = new Date(ms);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

function itemResult(it: AnalyticsItemRecord): 'correct' | 'incorrect' | 'blank' {
  if (!it.isAnswered) return 'blank';
  return it.isCorrect ? 'correct' : 'incorrect';
}

function accuracyTable(
  label: string,
  items: AnalyticsItemRecord[],
  keyOf: (it: AnalyticsItemRecord) => string
): string[] {
  const groups = new Map<string, { correct: number; total: number }>();
  for (const it of items) {
    const g = groups.get(keyOf(it)) ?? { correct: 0, total: 0 };
    g.total++;
    if (it.isCorrect) g.correct++;
    groups.set(keyOf(it), g);
  }
  return [
    `| ${label} | Correct | Total | Percent |`,
    '| --- | --- | --- | --- |',
    ...[...groups.entries()]
      .sort(([, a], [, b]) => a.correct / a.total - b.correct / b.total || b.total - a.total)
      .map(([name, g]) => `| ${name} | ${g.correct} | ${g.total} | ${pct(g.correct, g.total)} |`),
  ];
}

/**
 * Question-level score report as one Markdown file, for students to give to their own AI.
 *
 * The file leaves the app, so it must never carry NBME content: no stem, choice text,
 * images, explanation or educational objective. Only our own tags and the student's results.
 */
export function buildReportExport(params: {
  exam: LoadedExam;
  session: ExamSessionState;
  /** Scored questions, as shown in the score report. */
  items: AnalyticsItemRecord[];
  prediction: ExportPrediction | null;
  scope: 'final' | 'interim';
}): string {
  const { exam, session, items, prediction, scope } = params;
  const total = items.length;
  const correct = items.filter((i) => i.isCorrect).length;
  const blank = items.filter((i) => !i.isAnswered).length;
  const { examMode, timerMode } = session.config;
  const mode = examMode === 'tutor' ? 'untimed tutor' : `timed (${timerMode})`;
  const blocks = [...new Set(items.map((i) => i.blockIndex))].sort((a, b) => a - b);

  const lines = [
    `# ${exam.title} score report`,
    '',
    'Practice exam results for USMLE Step 1, one row per question. Question text is not included.',
    'Useful things to do with this file: find weak topics and patterns in the misses, compare it with my reports from other forms, and plan what to study next.',
    '',
    '## Summary',
    '',
    `- Form: ${exam.title} (${exam.exam_id})`,
    `- Started: ${localDateTime(session.startedAt)}`,
    ...(session.completedAt && scope === 'final' ? [`- Finished: ${localDateTime(session.completedAt)}`] : []),
    `- Status: ${scope === 'final' ? 'exam finished' : 'exam still in progress, completed blocks only'}`,
    `- Mode: ${mode}`,
    `- Questions scored: ${total} of ${exam.questions.length} on the form`,
    `- Score: ${correct}/${total} correct (${pct(correct, total)}), ${total - correct - blank} incorrect, ${blank} blank`,
  ];
  if (prediction && total >= MIN_ITEMS_FOR_ESTIMATE) {
    const range =
      prediction.passLow !== undefined && prediction.passHigh !== undefined
        ? ` (likely range ${Math.round(prediction.passLow)}–${Math.round(prediction.passHigh)}%)`
        : '';
    lines.push(
      `- Estimated Step 1 pass likelihood: ${Math.round(prediction.passProbability)}%${range}`,
      `- Estimated 3-digit equivalent: ${prediction.predictedScore} (likely ${prediction.scoreLow}–${prediction.scoreHigh})`,
      '- These estimates come from the practice app and are not official.'
    );
  }

  lines.push(
    '',
    '## Accuracy by block',
    '',
    '| Block | Correct | Total | Percent | Minutes used |',
    '| --- | --- | --- | --- | --- |',
    ...blocks.map((b) => {
      const inBlock = items.filter((i) => i.blockIndex === b);
      const right = inBlock.filter((i) => i.isCorrect).length;
      const minutes = ((session.blocks[b]?.elapsedSeconds ?? 0) / 60).toFixed(1);
      return `| ${b + 1} | ${right} | ${inBlock.length} | ${pct(right, inBlock.length)} | ${minutes} |`;
    }),
    '',
    '## Accuracy by system',
    '',
    ...accuracyTable('System', items, (i) => i.system),
    '',
    '## Accuracy by discipline',
    '',
    ...accuracyTable('Discipline', items, (i) => i.discipline),
    '',
    '## Questions',
    '',
    'CSV. `first_answer` is the first choice picked, so a difference from `your_answer` means the answer was changed. `marked` means flagged during the exam. `seconds` is time spent on the question and is empty when it was not recorded.',
    '',
    '```csv',
    COLUMNS.join(','),
    ...items.map((it) =>
      [
        it.questionId,
        it.blockIndex + 1,
        it.itemIndex + 1,
        itemResult(it),
        it.userAnswer,
        it.correctAnswer,
        it.firstAnswer,
        session.marked[it.questionId] ? 'yes' : 'no',
        it.secondsSpent ? Math.round(it.secondsSpent) : undefined,
        it.system,
        it.discipline,
        it.taskType,
        it.topic,
        it.testedConcept,
      ]
        .map(csvCell)
        .join(',')
    ),
    '```',
    ''
  );
  return lines.join('\n');
}

export function reportExportFilename(exam: LoadedExam, session: ExamSessionState): string {
  const slug = exam.exam_id.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  return `${slug}-score-report-${localDateTime(session.startedAt).slice(0, 10)}.md`;
}

export function downloadTextFile(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Safari can still be reading the file right after the click.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
