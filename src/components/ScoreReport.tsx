import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clipboard,
  Download,
  ExternalLink,
  Info,
  PlayCircle,
  Target,
  Timer,
  TrendingUp,
} from 'lucide-react';
import { AnalyticsItemRecord, ExamSessionState, LoadedExam } from '../types/exam';
import { buildAttemptSnapshot } from '../utils/analyticsEngine';
import {
  buildReportExport,
  downloadTextFile,
  MIN_ITEMS_FOR_ESTIMATE,
  reportExportFilename,
} from '../utils/reportExport';
import {
  buildCategoryProfile,
  CategoryProfileRow,
  mergeAnkingSearches,
  NBME_DISCIPLINE_WEIGHTS,
  NBME_SYSTEM_WEIGHTS,
  NBME_TASK_WEIGHTS,
  passProbabilityAt,
  predictPass,
  STEP1_PASSING_SCORE,
} from '../utils/scoreModel';
import { calibrationFor } from '../utils/formCalibration';
import { copyText, isSafeExternalUrl } from '../utils/studyLinks';

type Dimension = 'system' | 'discipline' | 'taskType';

interface ScoreReportProps {
  exam: LoadedExam;
  session: ExamSessionState;
  /** 'interim' scores only completed blocks while the exam is still running. */
  scope: 'final' | 'interim';
  onOpenQuestion: (blockIndex: number, itemIndex: number) => void;
}

const TIER_STYLES: Record<string, string> = {
  very_likely: 'text-emerald-700 dark:text-emerald-400',
  likely: 'text-emerald-600 dark:text-emerald-300',
  borderline: 'text-amber-600 dark:text-amber-400',
  at_risk: 'text-red-600 dark:text-red-400',
};

const card =
  'rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131f30]';

function CopyButton({
  text,
  label,
  className = '',
  disabled,
}: {
  text: string;
  label: string;
  className?: string;
  disabled?: boolean;
}) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      disabled={disabled || !text}
      onClick={async () => {
        if (await copyText(text)) {
          setDone(true);
          window.setTimeout(() => setDone(false), 1600);
        }
      }}
      title={text ? `Copies: ${text.slice(0, 120)}${text.length > 120 ? '…' : ''}` : 'No AnKing cards tagged'}
      className={`inline-flex items-center gap-1.5 rounded-[3px] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${className}`}
    >
      {done ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Clipboard className="w-3.5 h-3.5" aria-hidden="true" />}
      {done ? 'Copied' : label}
    </button>
  );
}

/** Pass-likelihood curve: x = percent correct, y = P(pass). */
function PassCurve({ pct, items, examId }: { pct: number; items: number; examId: string }) {
  const W = 420;
  const H = 150;
  const pad = { l: 34, r: 10, t: 10, b: 26 };
  const xMin = 35;
  const xMax = 85;
  const sx = (v: number) => pad.l + ((v - xMin) / (xMax - xMin)) * (W - pad.l - pad.r);
  const sy = (p: number) => pad.t + (1 - p / 100) * (H - pad.t - pad.b);
  const pts: string[] = [];
  for (let v = xMin; v <= xMax; v += 0.5) pts.push(`${sx(v).toFixed(1)},${sy(passProbabilityAt(v, items, examId)).toFixed(1)}`);
  const clamped = Math.min(xMax, Math.max(xMin, pct));
  const you = passProbabilityAt(pct, items, examId);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Pass likelihood by percent correct">
      {[0, 50, 90, 100].map((p) => (
        <g key={p}>
          <line x1={pad.l} x2={W - pad.r} y1={sy(p)} y2={sy(p)} className="stroke-slate-200 dark:stroke-slate-700" strokeDasharray={p === 90 ? '4 3' : undefined} />
          <text x={pad.l - 5} y={sy(p) + 3} textAnchor="end" className="fill-slate-500 dark:fill-slate-400" fontSize="9">{p}%</text>
        </g>
      ))}
      {[40, 50, 60, 70, 80].map((v) => (
        <text key={v} x={sx(v)} y={H - 8} textAnchor="middle" className="fill-slate-500 dark:fill-slate-400" fontSize="9">{v}%</text>
      ))}
      <polyline points={pts.join(' ')} fill="none" className="stroke-[#1a73b8] dark:stroke-sky-400" strokeWidth="2" />
      <line x1={sx(clamped)} x2={sx(clamped)} y1={pad.t} y2={H - pad.b} className="stroke-slate-400" strokeDasharray="2 3" />
      <circle cx={sx(clamped)} cy={sy(you)} r="5" className="fill-[#1c4872] dark:fill-sky-300 stroke-white" strokeWidth="2" />
      <text x={sx(clamped) + (clamped > 75 ? -8 : 8)} y={sy(you) + (you > 85 ? 14 : -8)} textAnchor={clamped > 75 ? 'end' : 'start'} fontSize="10" fontWeight="700" className="fill-slate-800 dark:fill-slate-100">
        You
      </text>
    </svg>
  );
}

function ProfileBar({ row, overall }: { row: CategoryProfileRow; overall: number }) {
  const rel =
    row.relative === 'lower'
      ? { label: 'Lower', cls: 'text-red-700 bg-red-50 dark:bg-red-950/50 dark:text-red-300' }
      : row.relative === 'higher'
      ? { label: 'Higher', cls: 'text-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 dark:text-emerald-300' }
      : { label: 'Same', cls: 'text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-300' };
  const barColor =
    row.accuracy >= 75 ? 'bg-emerald-500' : row.accuracy >= 60 ? 'bg-amber-500' : 'bg-red-500';
  return (
    <div className="grid grid-cols-[minmax(0,11rem)_1fr_3.2rem_3.6rem] items-center gap-3 py-1.5 text-xs">
      <div className="truncate font-medium text-slate-800 dark:text-slate-200" title={row.name}>
        {row.name}
      </div>
      <div className="relative h-4 rounded-sm bg-slate-100 dark:bg-slate-800 overflow-hidden" title={`95% range ${Math.round(row.ciLow)}–${Math.round(row.ciHigh)}%`}>
        <div className={`absolute inset-y-1 left-0 rounded-sm ${barColor}`} style={{ width: `${row.accuracy}%` }} />
        <div className="absolute top-1/2 h-[2px] -translate-y-1/2 bg-slate-500/70 dark:bg-slate-300/70" style={{ left: `${row.ciLow}%`, width: `${Math.max(1, row.ciHigh - row.ciLow)}%` }} />
        <div className="absolute inset-y-0 w-[2px] bg-[#1c4872] dark:bg-sky-300" style={{ left: `${overall}%` }} aria-hidden="true" />
      </div>
      <div className="text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
        {row.correct}/{row.total}
      </div>
      <span className={`justify-self-end px-1.5 py-0.5 rounded text-[10px] font-semibold ${rel.cls}`}>{rel.label}</span>
    </div>
  );
}

function fmtSec(s: number) {
  if (!Number.isFinite(s)) return '—';
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return m ? `${m}m ${r.toString().padStart(2, '0')}s` : `${r}s`;
}

export const ScoreReport: React.FC<ScoreReportProps> = ({ exam, session, scope, onOpenQuestion }) => {
  const [dimension, setDimension] = useState<Dimension>('system');
  const [showMethod, setShowMethod] = useState(false);
  const [includeGuesses, setIncludeGuesses] = useState(false);

  const items: AnalyticsItemRecord[] = useMemo(() => {
    const snap = buildAttemptSnapshot(exam, session);
    const done = new Set(snap.blocks.filter((b) => b.status === 'completed').map((b) => b.blockIndex));
    return snap.items.filter((it) =>
      scope === 'final' ? done.has(it.blockIndex) : session.blocks[it.blockIndex]?.status === 'completed'
    );
  }, [exam, session, scope]);

  const total = items.length;
  const correct = items.filter((i) => i.isCorrect).length;
  const overallPct = total ? (correct / total) * 100 : 0;
  const prediction = predictPass(correct, total, exam.exam_id);
  const calibration = calibrationFor(exam.exam_id);

  const profile = useMemo(() => {
    const pick = (it: AnalyticsItemRecord) =>
      dimension === 'system' ? it.system : dimension === 'discipline' ? it.discipline : it.taskType ?? 'Mechanism & Pathophysiology';
    const weights =
      dimension === 'system' ? NBME_SYSTEM_WEIGHTS : dimension === 'discipline' ? NBME_DISCIPLINE_WEIGHTS : NBME_TASK_WEIGHTS;
    return buildCategoryProfile(
      items.map((it) => ({ key: pick(it), isCorrect: it.isCorrect })),
      weights,
      correct,
      total,
      undefined,
      exam.exam_id
    );
  }, [items, dimension, correct, total, exam.exam_id]);

  // Highest-yield fixes always use organ systems x disciplines combined ranking
  const fixes = useMemo(() => {
    const sys = buildCategoryProfile(
      items.map((it) => ({ key: it.system, isCorrect: it.isCorrect })),
      NBME_SYSTEM_WEIGHTS,
      correct,
      total,
      undefined,
      exam.exam_id
    ).map((r) => ({ ...r, dim: 'system' as const }));
    const dis = buildCategoryProfile(
      items.map((it) => ({ key: it.discipline, isCorrect: it.isCorrect })),
      NBME_DISCIPLINE_WEIGHTS,
      correct,
      total,
      undefined,
      exam.exam_id
    ).map((r) => ({ ...r, dim: 'discipline' as const }));
    return [...sys, ...dis]
      .filter((r) => r.correct < r.total && r.gainPoints >= 0.3)
      .sort((a, b) => b.gainPoints - a.gainPoints)
      .slice(0, 5)
      .map((r) => {
        const misses = items.filter(
          (it) => !it.isCorrect && (r.dim === 'system' ? it.system : it.discipline) === r.name
        );
        return { ...r, misses, search: mergeAnkingSearches(misses.map((m) => m.ankingSearch)) };
      });
  }, [items, correct, total, exam.exam_id]);

  const missed = items.filter((i) => !i.isCorrect);
  const guessed = items.filter((i) => i.isCorrect && session.marked[i.questionId]);
  const studyList = includeGuesses ? [...missed, ...guessed] : missed;
  const allSearch = mergeAnkingSearches(studyList.map((m) => m.ankingSearch));

  // Test-taking behavior
  const timed = items.filter((i) => (i.secondsSpent ?? 0) > 0);
  const avg = (arr: AnalyticsItemRecord[]) =>
    arr.length ? arr.reduce((s, i) => s + (i.secondsSpent ?? 0), 0) / arr.length : NaN;
  const avgAll = avg(timed);
  const avgCorrect = avg(timed.filter((i) => i.isCorrect));
  const avgWrong = avg(timed.filter((i) => !i.isCorrect && i.isAnswered));
  const rushedMisses = timed.filter((i) => !i.isCorrect && (i.secondsSpent ?? 0) < 40).length;
  const sinkMisses = timed.filter((i) => !i.isCorrect && (i.secondsSpent ?? 0) > 150).length;
  const changed = items.filter(
    (i) =>
      i.firstAnswer &&
      i.userAnswer &&
      i.firstAnswer.toUpperCase() !== i.userAnswer.toUpperCase()
  );
  const rightToWrong = changed.filter(
    (i) => i.firstAnswer!.toUpperCase() === i.correctAnswer.toUpperCase()
  ).length;
  const wrongToRight = changed.filter((i) => i.isCorrect).length;
  const markedItems = items.filter((i) => session.marked[i.questionId]);
  const markedAcc = markedItems.length ? (markedItems.filter((i) => i.isCorrect).length / markedItems.length) * 100 : NaN;
  const unanswered = items.filter((i) => !i.isAnswered).length;

  if (total === 0 || !prediction) {
    return (
      <div className={`${card} p-6 text-sm text-slate-600 dark:text-slate-300`}>
        Finish at least one block to see a score report.
      </div>
    );
  }

  const thin = total < 80;
  const tooFew = total < MIN_ITEMS_FOR_ESTIMATE;
  const roundedProb = Math.round(prediction.passProbability);
  const hasStudyVideos = studyList.some((m) => isSafeExternalUrl(m.videoUrl));

  return (
    <div className="space-y-6" data-testid="score-report">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl">
          Download every question's result, answers, timing and topic as one file you can upload to your own AI. It
          leaves out the question text, answer choices, images and explanations.
        </p>
        <button
          type="button"
          onClick={() =>
            downloadTextFile(
              reportExportFilename(exam, session),
              buildReportExport({ exam, session, items, prediction, scope })
            )
          }
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[3px] bg-[#1c4872] hover:bg-[#24598b] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Export report for AI
        </button>
      </div>

      {/* 1. Pass likelihood */}
      <section className={`${card} p-5 sm:p-6`}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-[#1a73b8]" aria-hidden="true" />
              Step 1 pass likelihood
              {scope === 'interim' && (
                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                  Interim · {total} items so far
                </span>
              )}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              If you sat Step 1 within about two weeks, scoring like this.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowMethod((s) => !s)}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#1a73b8] dark:text-sky-400 hover:underline cursor-pointer"
          >
            <Info className="w-3.5 h-3.5" aria-hidden="true" />
            How this is calculated
            {showMethod ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        <div className={`mt-4 grid ${tooFew ? '' : 'lg:grid-cols-[1fr_1.15fr]'} gap-6 items-center`}>
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              {tooFew ? (
                <div className="text-sm text-slate-600 dark:text-slate-300">
                  Answer at least 20 questions for a pass estimate and 3-digit score range (only {total} scored so far).
                </div>
              ) : (
                <>
                  <div className={`text-5xl font-bold font-mono tabular-nums ${TIER_STYLES[prediction.tier]}`}>
                    {roundedProb}%
                  </div>
                  <div className={`text-sm font-semibold ${TIER_STYLES[prediction.tier]}`}>{prediction.tierLabel}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    likely range {Math.round(prediction.passLow)}–{Math.round(prediction.passHigh)}%
                  </div>
                </>
              )}
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Percent correct</div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {overallPct.toFixed(1)}%
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {correct} of {total}
                {calibration && !tooFew && <> · {prediction.equatedPercent.toFixed(1)}% after form difficulty</>}
              </div>
            </div>
            {!tooFew && (
              <>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">3-digit equivalent</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    {prediction.predictedScore}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    likely {prediction.scoreLow}–{prediction.scoreHigh} · pass = {STEP1_PASSING_SCORE}
                  </div>
                </div>
                <div className="col-span-2 text-xs rounded bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 p-3 text-slate-700 dark:text-slate-200 leading-relaxed">
                  {calibration && (
                    <span className="block mb-1.5" data-testid="form-calibration">
                      <strong>Form {calibration.form} passing line: about {prediction.passLinePct.toFixed(0)}% correct</strong>{' '}
                      (it runs from 62% to 66% across Forms 25–31). {calibration.communityNote}
                    </span>
                  )}
                  {prediction.predictedScore < STEP1_PASSING_SCORE && roundedProb >= 50 && (
                    <span className="block mb-1.5">
                      This form puts you under {STEP1_PASSING_SCORE}. Going by NBME's data, about {roundedProb}% of students
                      scoring here still passed Step 1 within two weeks.
                    </span>
                  )}
                  {roundedProb >= 90 ? (
                    <>
                      You are above the 90% line ({prediction.pctFor90.toFixed(0)}% correct). Keep it there on your next form;
                      {prediction.pctFor95 > overallPct
                        ? ` ${prediction.pctFor95.toFixed(1)}% correct gets you to 95%.`
                        : ' you are past the 95% line too.'}
                    </>
                  ) : (
                    <>
                      To reach a <strong>90%</strong> pass likelihood you need about{' '}
                      <strong>{prediction.pctFor90.toFixed(0)}% correct</strong>: roughly{' '}
                      <strong>{prediction.itemsNeededFor90} more questions</strong> right out of {total}. The high-yield fixes below
                      are where those points are cheapest.
                    </>
                  )}
                  {thin && (
                    <span className="block mt-1 text-amber-700 dark:text-amber-300">
                      Based on only {total} items, so the range is wide. Finish more blocks for a firmer estimate.
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
          {!tooFew && (
            <div>
              <PassCurve pct={overallPct} items={total} examId={exam.exam_id} />
              <div className="text-[10px] text-slate-500 dark:text-slate-400 text-center -mt-1">
                Percent correct → pass likelihood (dashed line = 90%)
              </div>
            </div>
          )}
        </div>

        {showMethod && (
          <div className="mt-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300 border-t border-slate-200 dark:border-slate-700 pt-3 space-y-1.5">
            <p>
              <strong>Passing standard:</strong> Step 1 still passes at {STEP1_PASSING_SCORE} on the old 3-digit scale (USMLE score
              reporting; results are pass/fail since Jan 2022).
            </p>
            <p>
              <strong>Form difficulty:</strong>{' '}
              {calibration ? (
                <>
                  on Form {calibration.form} the 3-digit equivalent is {calibration.intercept} − {calibration.slope} × wrong
                  answers out of 200 (nbmecalculator.com). These lines come from scores students shared on Reddit and SDN. The
                  site gives no sample size, and NBME does not publish raw conversions, so treat differences between forms as
                  approximate. The "reads high" or "reads low" comments are student opinion and are not added to your score.
                </>
              ) : (
                <>there is no difficulty data for this exam, so your raw percent is used as is, with a wider range.</>
              )}
            </p>
            <p>
              <strong>Pass likelihood:</strong> from NBME's own study of 23,271 US and Canadian MD students (Fan et al., 2024).
              Among those whose last self-assessment was within two weeks of Step 1, an equated 52% meant a 50% chance of
              passing and 62% meant 91%. That is why a score a little under {STEP1_PASSING_SCORE} can still show a good chance:
              most of those students went on to pass.
            </p>
            <p>
              <strong>Range:</strong> NBME says a repeat score lands within 4 points two-thirds of the time. Fewer than 200
              questions and the form conversion widen that.
            </p>
            <p>
              <strong>Limits:</strong> the study used official, timed self-assessments. Questions you have seen before, untimed
              blocks, or a test date more than two weeks away make this read too high. It is not an official prediction.
            </p>
          </div>
        )}
      </section>

      {/* 2. Highest-yield fixes */}
      {fixes.length > 0 && (
        <section className={`${card} p-5 sm:p-6`}>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            Highest-yield fixes
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Ranked by points on a real exam: how weak you are in the area × how much of NBME 25–31 it covers. Small samples
            are pulled toward your overall score so one unlucky miss does not top the list.
          </p>
          <ol className="mt-4 space-y-2.5">
            {fixes.map((f, idx) => (
              <li
                key={`${f.dim}-${f.name}`}
                className="grid sm:grid-cols-[1.5rem_1fr_auto] gap-x-3 gap-y-2 items-center p-3 rounded border border-slate-200 dark:border-slate-700"
              >
                <span className="w-6 h-6 rounded-full bg-[#1c4872] text-white text-xs font-bold flex items-center justify-center">
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {f.name}
                    <span className="ml-2 text-[10px] font-medium uppercase tracking-wide text-slate-400">
                      {f.dim}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                    {f.correct}/{f.total} correct ({Math.round(f.accuracy)}%) · {(f.examWeight * 100).toFixed(0)}% of an NBME ·
                    raising it to 80% ≈ <strong>+{f.gainPoints.toFixed(1)}% overall</strong>
                    {!tooFew && (
                      <>
                        {' '}→ pass likelihood {roundedProb}% → <strong>{Math.round(f.passProbAfter)}%</strong>
                      </>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {f.misses.slice(0, 6).map((m) => (
                      <button
                        key={m.questionId}
                        type="button"
                        onClick={() => onOpenQuestion(m.blockIndex, m.itemIndex)}
                        title={m.testedConcept || m.educationalObjective}
                        className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-mono text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        B{m.blockIndex + 1}·Q{m.itemIndex + 1}
                      </button>
                    ))}
                  </div>
                </div>
                <CopyButton
                  text={f.search}
                  label="Copy AnKing search"
                  className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                />
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* 3. Performance profile */}
      <section className={`${card} p-5 sm:p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Performance profile</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Bar = your accuracy · thin line = 95% range · blue mark = your overall {Math.round(overallPct)}%. "Lower" or
              "Higher" only when the whole range sits off your overall score, like the NBME report.
            </p>
          </div>
          <div role="tablist" className="flex gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-md">
            {(
              [
                ['system', 'System'],
                ['discipline', 'Discipline'],
                ['taskType', 'Question task'],
              ] as [Dimension, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={dimension === id}
                onClick={() => setDimension(id)}
                className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                  dimension === id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
          {profile.map((row) => (
            <ProfileBar key={row.name} row={row} overall={overallPct} />
          ))}
        </div>
      </section>

      {/* 4. Test-taking behavior */}
      <section className={`${card} p-5 sm:p-6`}>
        <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
          <Timer className="w-4 h-4 text-[#1a73b8]" aria-hidden="true" />
          Test-taking behavior
        </h2>
        <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded bg-slate-50 dark:bg-slate-900/60">
            <div className="text-slate-500 dark:text-slate-400">Avg time / question</div>
            <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">{fmtSec(avgAll)}</div>
            <div className="text-slate-500 dark:text-slate-400">real exam pace ≈ 1m 30s</div>
          </div>
          <div className="p-3 rounded bg-slate-50 dark:bg-slate-900/60">
            <div className="text-slate-500 dark:text-slate-400">Right vs wrong</div>
            <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">
              {fmtSec(avgCorrect)} / {fmtSec(avgWrong)}
            </div>
            <div className="text-slate-500 dark:text-slate-400">
              {rushedMisses} rushed misses (&lt;40s) · {sinkMisses} time-sink misses (&gt;2.5m)
            </div>
          </div>
          <div className="p-3 rounded bg-slate-50 dark:bg-slate-900/60">
            <div className="text-slate-500 dark:text-slate-400">Answer changes</div>
            <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">
              <span className="text-emerald-600 dark:text-emerald-400">+{wrongToRight}</span>{' '}
              <span className="text-red-600 dark:text-red-400">−{rightToWrong}</span>
            </div>
            <div className="text-slate-500 dark:text-slate-400">{changed.length} changed · wrong→right vs right→wrong</div>
          </div>
          <div className="p-3 rounded bg-slate-50 dark:bg-slate-900/60">
            <div className="text-slate-500 dark:text-slate-400">Marked questions</div>
            <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">
              {Number.isNaN(markedAcc) ? '—' : `${Math.round(markedAcc)}%`}
            </div>
            <div className="text-slate-500 dark:text-slate-400">
              {markedItems.length} marked · {unanswered} left blank
            </div>
          </div>
        </div>
        <ul className="mt-3 text-xs text-slate-600 dark:text-slate-300 space-y-1 list-disc pl-5">
          {timed.length === 0 && <li>Per-question timing starts with exams taken in this version of the app.</li>}
          {rushedMisses >= 3 && (
            <li>
              {rushedMisses} misses took under 40 seconds. Slow down enough to read the last sentence and every choice before
              committing.
            </li>
          )}
          {sinkMisses >= 3 && (
            <li>
              {sinkMisses} misses took over 2.5 minutes. Set a cutoff: pick your best answer, mark it, and move on.
            </li>
          )}
          {rightToWrong > wrongToRight && rightToWrong >= 2 && (
            <li>Changing answers cost you {rightToWrong - wrongToRight} net points. Only change with a concrete reason.</li>
          )}
          {unanswered > 0 && <li>{unanswered} unanswered. There is no penalty for guessing, so never leave a blank.</li>}
          {!Number.isNaN(markedAcc) && markedItems.length >= 5 && markedAcc >= overallPct && (
            <li>You do as well on marked questions as on the rest: trust your first pass.</li>
          )}
        </ul>
      </section>

      {/* 5. Missed questions → study */}
      <section className={`${card} p-5 sm:p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Missed questions → study list ({studyList.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Paste the search into Anki → Browse to pull every tagged AnKing card for these questions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input type="checkbox" checked={includeGuesses} onChange={(e) => setIncludeGuesses(e.target.checked)} />
              Include marked-but-correct ({guessed.length})
            </label>
            <CopyButton
              text={allSearch}
              label={allSearch ? `Copy AnKing search (${studyList.length} Qs)` : 'No AnKing tags'}
              className="px-3 py-2 bg-[#1c4872] hover:bg-[#24598b] text-white"
            />
          </div>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3 font-medium">Item</th>
                <th className="py-2 pr-3 font-medium">Tested concept</th>
                <th className="py-2 pr-3 font-medium">Area</th>
                <th className="py-2 pr-3 font-medium">You / Key</th>
                <th className="py-2 pr-3 font-medium">Time</th>
                <th className="py-2 font-medium text-right">Study</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {studyList.map((m) => (
                <tr key={m.questionId} className="align-top">
                  <td className="py-2 pr-3">
                    <button
                      type="button"
                      onClick={() => onOpenQuestion(m.blockIndex, m.itemIndex)}
                      className="font-mono font-semibold text-[#1a73b8] dark:text-sky-400 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      B{m.blockIndex + 1}·Q{m.itemIndex + 1}
                    </button>
                  </td>
                  <td className="py-2 pr-3 text-slate-800 dark:text-slate-200 max-w-[26rem]">
                    {m.testedConcept || m.educationalObjective || m.stemPreview}
                  </td>
                  <td className="py-2 pr-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {m.system}
                    <div className="text-slate-400">{m.discipline}</div>
                  </td>
                  <td className="py-2 pr-3 font-mono whitespace-nowrap">
                    {m.isCorrect ? (
                      <span className="text-amber-600">{m.userAnswer} (guess)</span>
                    ) : (
                      <>
                        <span className="text-red-600 dark:text-red-400">{m.userAnswer ?? '—'}</span> /{' '}
                        <span className="text-emerald-600 dark:text-emerald-400">{m.correctAnswer}</span>
                      </>
                    )}
                  </td>
                  <td className="py-2 pr-3 font-mono text-slate-500 whitespace-nowrap">
                    {m.secondsSpent ? fmtSec(m.secondsSpent) : '—'}
                  </td>
                  <td className="py-2">
                    <div className="flex justify-end gap-1.5">
                      {isSafeExternalUrl(m.videoUrl) && (
                        <a
                          href={m.videoUrl}
                          target="_blank"
                          rel="noreferrer"
                          title={m.videoTitle}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-[3px] border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 font-semibold"
                        >
                          <PlayCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Video
                        </a>
                      )}
                      <CopyButton
                        text={m.ankingSearch ?? ''}
                        label="nid"
                        className="px-2 py-1 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {studyList.length === 0 && (
            <p className="py-6 text-center text-sm text-slate-500">No misses in this scope.</p>
          )}
        </div>
        {hasStudyVideos && (
          <p className="mt-3 text-[11px] text-slate-400 flex items-center gap-1">
            <ExternalLink className="w-3 h-3" aria-hidden="true" /> Videos open in a new tab.
          </p>
        )}
      </section>
    </div>
  );
};
