/**
 * Score report model: category normalization, NBME-weighted priorities,
 * and a Step 1 pass-likelihood estimate grounded in published data.
 *
 * PASS LIKELIHOOD: where the numbers come from
 * 1. Raw percent -> equated percent. Forms differ in difficulty, so the raw
 *    percent is first put on NBME's equated percent correct (EPC) scale with
 *    the per-form lines in formCalibration.ts (community data). Exams with no
 *    calibration use the raw percent as is, with a wider error.
 * 2. Equated percent -> P(pass). NBME's own study (Fan et al., Med Sci Educ
 *    2024;35:149-155, PMC11933626) followed 23,271 US/Canadian MD students.
 *    For the 16,207 whose last self-assessment was 0-14 days before Step 1, an
 *    EPC of 52 meant a 50% chance of passing and 62 meant 91%. The logistic
 *    curve below goes through those two points (the paper's rounded slope is
 *    0.23). NBME sample reports agree: 53 -> 52%, 69 -> 97%.
 * 3. Passing standard: 196 on the legacy scale, which is EPC 62, the bottom of
 *    NBME's "low-pass range" (62-68).
 * 4. Range: NBME says a repeat score lands within 4 EPC points two-thirds of
 *    the time. Fewer than 200 items and the form conversion widen that.
 * Cross-check: the Free 120 regression used before (124.451 + 1.448 x pct,
 * SD 13.8) gives 52% / 87% / 98% at 50 / 60 / 70%, close to this curve.
 */

import { CALIBRATED_FORM_ITEMS, calibrationFor, FORM_CALIBRATIONS } from './formCalibration';

export const STEP1_PASSING_SCORE = 196;
/** Equated percent correct that matches the Step 1 passing standard. */
export const PASSING_EPC = 62;
/** Logistic curve through NBME's published 52 -> 50% and 62 -> 91%. */
export const PASS_CURVE_MIDPOINT = 52;
export const PASS_CURVE_SLOPE = Math.log(0.91 / 0.09) / 10;
/** NBME: a repeat score is within 4 EPC points two-thirds of the time. */
export const EPC_MEASUREMENT_ERROR = 4;
/** Extra error (EPC points) from converting raw percent to equated percent. */
const CONVERSION_ERROR = { calibrated: 1.5, uncalibrated: 2.5 };
const REFERENCE_ITEMS = 200;

/**
 * Legacy 3-digit points per equated percentage point: the average line over
 * forms 25-31. Assumes an average form's raw percent spreads like the EPC.
 */
const calibratedForms = Object.values(FORM_CALIBRATIONS);
export const SCORE_POINTS_PER_EPC =
  (calibratedForms.reduce((sum, f) => sum + f.slope, 0) / calibratedForms.length) * (CALIBRATED_FORM_ITEMS / 100);

// ---------------------------------------------------------------------------
// Category normalization (tags in the bank use many spellings)
// ---------------------------------------------------------------------------

export const SYSTEM_BUCKETS = [
  'Cardiovascular',
  'Respiratory',
  'Renal & Urinary',
  'Gastrointestinal',
  'Endocrine',
  'Reproductive',
  'Musculoskeletal & Skin',
  'Nervous System & Special Senses',
  'Behavioral Health & Psychiatry',
  'Blood & Lymphoreticular',
  'Immune System',
  'Multisystem & General Principles',
  'Biostatistics & Epidemiology',
] as const;

const SYSTEM_RULES: [RegExp, string][] = [
  [/biostat|epidem|population/i, 'Biostatistics & Epidemiology'],
  [/nerv|neuro|special sense|head & neck|\beye\b|\bear\b/i, 'Nervous System & Special Senses'],
  [/behav|psych|social|communic|ethic/i, 'Behavioral Health & Psychiatry'],
  [/cardio|heart/i, 'Cardiovascular'],
  [/respir|pulmon|lung/i, 'Respiratory'],
  [/renal|urin|kidney/i, 'Renal & Urinary'],
  [/gastro|\bgi\b|hepat|liver/i, 'Gastrointestinal'],
  [/endocr/i, 'Endocrine'],
  [/reprod|pregnan|breast/i, 'Reproductive'],
  [/musculo|skin|derm|subcut|rheum/i, 'Musculoskeletal & Skin'],
  [/blood|hemat|lymphoret|oncol/i, 'Blood & Lymphoreticular'],
  [/immun/i, 'Immune System'],
  [/multi|general|biochem|genet|micro|infect/i, 'Multisystem & General Principles'],
];

export function normalizeSystem(raw?: string): string {
  if (!raw || !raw.trim()) return 'Multisystem & General Principles';
  for (const [re, bucket] of SYSTEM_RULES) if (re.test(raw)) return bucket;
  return 'Multisystem & General Principles';
}

export const DISCIPLINE_BUCKETS = [
  'Pathology',
  'Physiology',
  'Pharmacology',
  'Biochemistry & Genetics',
  'Microbiology',
  'Immunology',
  'Anatomy & Embryology',
  'Histology & Cell Biology',
  'Behavioral Science & Psychiatry',
  'Biostatistics & Epidemiology',
  'Communication & Ethics',
] as const;

const DISCIPLINE_RULES: [RegExp, string][] = [
  [/communic|ethic|counsel|professional/i, 'Communication & Ethics'],
  [/biostat|epidem|public health/i, 'Biostatistics & Epidemiology'],
  [/pharm/i, 'Pharmacology'],
  [/patho/i, 'Pathology'],
  [/physio/i, 'Physiology'],
  [/histo|cell bio/i, 'Histology & Cell Biology'],
  [/biochem|genet|molec|nutri|metab/i, 'Biochemistry & Genetics'],
  [/micro|infect|virol|bacter/i, 'Microbiology'],
  [/immun/i, 'Immunology'],
  [/anat|embry|develop/i, 'Anatomy & Embryology'],
  [/behav|psych/i, 'Behavioral Science & Psychiatry'],
];

export function normalizeDiscipline(raw?: string): string {
  if (!raw || !raw.trim()) return 'Other';
  for (const [re, bucket] of DISCIPLINE_RULES) if (re.test(raw)) return bucket;
  // Unmapped tags share one bucket (it has no NBME weight, so it never tops the fixes)
  return 'Other';
}

export const TASK_BUCKETS = [
  'Diagnosis',
  'Mechanism & Pathophysiology',
  'Pharmacology & Management',
  'Data, Image & Graph Interpretation',
  'Anatomy, Histology & Localization',
  'Calculation & Study Design',
  'Communication & Ethics',
  'Risk Factors & Associations',
] as const;

const TASK_RULES: [RegExp, string][] = [
  [/communic|ethic|counsel/i, 'Communication & Ethics'],
  [/calcul|study|statist|risk estimate|pedigree/i, 'Calculation & Study Design'],
  [/interpret|graph|imag|ecg|diagram|lab|data/i, 'Data, Image & Graph Interpretation'],
  [/adverse|drug|treat|pharm|manage|next step|prevent|site of action/i, 'Pharmacology & Management'],
  [/anatom|local|histo|embryo|develop|structure|origin|gross|autopsy/i, 'Anatomy, Histology & Localization'],
  [/risk|associat|complicat|finding|feature|transmission|virulence/i, 'Risk Factors & Associations'],
  [/diagnos|identif|etiolog|classif/i, 'Diagnosis'],
];

export function normalizeTaskType(raw?: string): string {
  if (!raw || !raw.trim()) return 'Mechanism & Pathophysiology';
  for (const [re, bucket] of TASK_RULES) if (re.test(raw)) return bucket;
  return 'Mechanism & Pathophysiology';
}

/**
 * Share of items in each area across the 1,400 tagged questions of NBME
 * forms 25-31 (generated by scripts/blueprint_weights.ts). Used to weight how
 * much a weak area costs on a real exam.
 */
export const NBME_SYSTEM_WEIGHTS: Record<string, number> = {
  'Gastrointestinal': 0.1014,
  'Musculoskeletal & Skin': 0.0993,
  'Nervous System & Special Senses': 0.0943,
  'Multisystem & General Principles': 0.0914,
  'Cardiovascular': 0.0850,
  'Respiratory': 0.0786,
  'Renal & Urinary': 0.0757,
  'Behavioral Health & Psychiatry': 0.0721,
  'Reproductive': 0.0714,
  'Immune System': 0.0643,
  'Blood & Lymphoreticular': 0.0614,
  'Biostatistics & Epidemiology': 0.0543,
  'Endocrine': 0.0507,
};

export const NBME_DISCIPLINE_WEIGHTS: Record<string, number> = {
  'Pathology': 0.2886,
  'Pharmacology': 0.1321,
  'Biochemistry & Genetics': 0.1157,
  'Anatomy & Embryology': 0.1136,
  'Physiology': 0.1129,
  'Microbiology': 0.0564,
  'Biostatistics & Epidemiology': 0.0550,
  'Immunology': 0.0521,
  'Behavioral Science & Psychiatry': 0.0321,
  'Communication & Ethics': 0.0264,
  'Histology & Cell Biology': 0.0150,
};

export const NBME_TASK_WEIGHTS: Record<string, number> = {
  'Mechanism & Pathophysiology': 0.4007,
  'Diagnosis': 0.2407,
  'Anatomy, Histology & Localization': 0.1321,
  'Data, Image & Graph Interpretation': 0.0707,
  'Pharmacology & Management': 0.0493,
  'Calculation & Study Design': 0.0436,
  'Risk Factors & Associations': 0.0379,
  'Communication & Ethics': 0.0250,
};

// ---------------------------------------------------------------------------
// Statistics helpers
// ---------------------------------------------------------------------------

/** 95% Wilson score interval for k successes out of n, as percentages. */
export function wilsonInterval(k: number, n: number): [number, number] {
  if (n <= 0) return [0, 100];
  const z = 1.96;
  const p = k / n;
  const denom = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denom;
  return [Math.max(0, (center - half) * 100), Math.min(100, (center + half) * 100)];
}

// ---------------------------------------------------------------------------
// Pass likelihood
// ---------------------------------------------------------------------------

export type ReadinessTier = 'very_likely' | 'likely' | 'borderline' | 'at_risk';

export interface PassPrediction {
  percentCorrect: number; // raw
  itemsScored: number;
  /** Percent correct after allowing for form difficulty (NBME EPC scale). */
  equatedPercent: number;
  /** True when the form has its own difficulty calibration. */
  calibrated: boolean;
  /** Raw percent on this form that equals the Step 1 passing standard. */
  passLinePct: number;
  predictedScore: number; // legacy 3-digit equivalent
  scoreLow: number; // ~68% range
  scoreHigh: number;
  sigma: number; // equated percentage points
  passProbability: number; // 0-100
  passLow: number; // pass likelihood at the low / high end of the range
  passHigh: number;
  tier: ReadinessTier;
  tierLabel: string;
  pctFor90: number; // raw percent on this form needed for 90% pass likelihood
  pctFor95: number;
  itemsNeededFor90: number; // more correct answers (on this many items) needed
}

const clampPct = (v: number) => Math.min(100, Math.max(0, v));
const epcToScore = (epc: number) => STEP1_PASSING_SCORE + (epc - PASSING_EPC) * SCORE_POINTS_PER_EPC;
const scoreToEpc = (score: number) => PASSING_EPC + (score - STEP1_PASSING_SCORE) / SCORE_POINTS_PER_EPC;

/** Raw percent on a form -> equated percent (unchanged for uncalibrated exams). */
export function equatePercent(rawPct: number, examId?: string): number {
  const cal = calibrationFor(examId);
  if (!cal) return rawPct;
  const wrong = (1 - rawPct / 100) * CALIBRATED_FORM_ITEMS;
  return clampPct(scoreToEpc(cal.intercept - cal.slope * wrong));
}

/** Equated percent -> the raw percent that earns it on a given form. */
export function rawPercentFor(epc: number, examId?: string): number {
  const cal = calibrationFor(examId);
  if (!cal) return clampPct(epc);
  const wrong = (cal.intercept - epcToScore(epc)) / cal.slope;
  return clampPct((1 - wrong / CALIBRATED_FORM_ITEMS) * 100);
}

/** Error not already inside NBME's pass curve: short tests and form conversion. */
function extraVariance(epc: number, items: number, calibrated: boolean): number {
  const p = Math.min(0.99, Math.max(0.01, epc / 100));
  const samplingVar = (n: number) => (10000 * p * (1 - p)) / Math.max(1, n);
  const conversion = calibrated ? CONVERSION_ERROR.calibrated : CONVERSION_ERROR.uncalibrated;
  return Math.max(0, samplingVar(items) - samplingVar(REFERENCE_ITEMS)) + conversion ** 2;
}

export function predictionSigma(epc: number, items: number, calibrated = false): number {
  return Math.sqrt(EPC_MEASUREMENT_ERROR ** 2 + extraVariance(epc, items, calibrated));
}

/** Pass probability (1-99) for an equated percent. */
function passProbabilityForEpc(epc: number, items: number, calibrated: boolean): number {
  const eta = PASS_CURVE_SLOPE * (epc - PASS_CURVE_MIDPOINT);
  // Averages the logistic curve over the extra error (probit approximation).
  const shrink = Math.sqrt(1 + (Math.PI / 8) * PASS_CURVE_SLOPE ** 2 * extraVariance(epc, items, calibrated));
  return Math.min(99, Math.max(1, 100 / (1 + Math.exp(-eta / shrink))));
}

/** Below the passing line a form never reads better than "Borderline". */
export function tierFor(prob: number, epc = 100): { tier: ReadinessTier; label: string } {
  if (prob < 65) return { tier: 'at_risk', label: 'At risk' };
  if (epc < PASSING_EPC) return { tier: 'borderline', label: 'Borderline: below the passing line' };
  if (prob >= 95) return { tier: 'very_likely', label: 'Very likely to pass' };
  if (prob >= 85) return { tier: 'likely', label: 'Likely to pass' };
  return { tier: 'borderline', label: 'Borderline' };
}

function epcForProbability(probPct: number, items: number, calibrated: boolean): number {
  let lo = 0;
  let hi = 100;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (passProbabilityForEpc(mid, items, calibrated) < probPct) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function buildPrediction(
  rawPct: number,
  epc: number,
  items: number,
  calibrated: boolean,
  examId?: string
): PassPrediction {
  const sigma = predictionSigma(epc, items, calibrated);
  const prob = passProbabilityForEpc(epc, items, calibrated);
  const { tier, label } = tierFor(prob, epc);
  const pctFor90 = rawPercentFor(epcForProbability(90, items, calibrated), examId);
  const pctFor95 = rawPercentFor(epcForProbability(95, items, calibrated), examId);
  return {
    percentCorrect: rawPct,
    itemsScored: items,
    equatedPercent: epc,
    calibrated,
    passLinePct: rawPercentFor(PASSING_EPC, examId),
    predictedScore: Math.round(epcToScore(epc)),
    scoreLow: Math.round(epcToScore(epc - sigma)),
    scoreHigh: Math.round(epcToScore(epc + sigma)),
    sigma,
    passProbability: prob,
    passLow: passProbabilityForEpc(epc - sigma, items, calibrated),
    passHigh: passProbabilityForEpc(epc + sigma, items, calibrated),
    tier,
    tierLabel: label,
    pctFor90,
    pctFor95,
    itemsNeededFor90: Math.max(0, Math.ceil(((pctFor90 - rawPct) / 100) * items - 1e-9)),
  };
}

export function predictPass(correct: number, items: number, examId?: string): PassPrediction | null {
  if (items <= 0) return null;
  const pct = (correct / items) * 100;
  return buildPrediction(pct, equatePercent(pct, examId), items, Boolean(calibrationFor(examId)), examId);
}

/** Pass probability for an arbitrary raw percent on a form (used for "what-if" gains). */
export function passProbabilityAt(percentCorrect: number, items: number, examId?: string): number {
  return passProbabilityForEpc(equatePercent(percentCorrect, examId), items, Boolean(calibrationFor(examId)));
}

/**
 * Combines several full-length attempts into one readiness estimate. Each form
 * is equated first, so an easy and a hard form can be averaged and the trend is
 * not just a change of form. Newer attempts count more (weights 1, 2, 3 ...
 * oldest to newest, last 4 only). `trendPerAttempt` is in equated points.
 */
export function combinedReadiness(
  attempts: { correct: number; items: number; timestamp: number; examId?: string }[]
): (PassPrediction & { attemptsUsed: number; trendPerAttempt: number }) | null {
  const usable = attempts
    .filter((a) => a.items >= 40)
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(-4)
    .map((a) => {
      const raw = (a.correct / a.items) * 100;
      return { ...a, raw, epc: equatePercent(raw, a.examId) };
    });
  if (usable.length === 0) return null;
  let wSum = 0;
  let rawSum = 0;
  let epcSum = 0;
  let varianceDenom = 0;
  usable.forEach((a, i) => {
    const w = i + 1;
    wSum += w;
    rawSum += w * a.raw;
    epcSum += w * a.epc;
    varianceDenom += (w * w) / a.items;
  });
  const effectiveItems = Math.max(1, Math.round((wSum * wSum) / varianceDenom));
  const allCalibrated = usable.every((a) => calibrationFor(a.examId));
  const pred = buildPrediction(rawSum / wSum, epcSum / wSum, effectiveItems, allCalibrated);
  const trend =
    usable.length >= 2 ? (usable[usable.length - 1].epc - usable[0].epc) / (usable.length - 1) : 0;
  return { ...pred, attemptsUsed: usable.length, trendPerAttempt: trend };
}

// ---------------------------------------------------------------------------
// Category profile and high-yield fixes
// ---------------------------------------------------------------------------

export interface CategoryProfileRow {
  name: string;
  correct: number;
  total: number;
  accuracy: number;
  ciLow: number;
  ciHigh: number;
  /** NBME-style relative performance vs. your overall score. */
  relative: 'lower' | 'same' | 'higher';
  examWeight: number; // share of a real exam (0-1)
  /** Percentage points of total score gained by raising this area to the target. */
  gainPoints: number;
  passProbAfter: number;
}

export interface ProfileInput {
  key: string;
  isCorrect: boolean;
}

/**
 * Builds a category profile. Accuracy used for gains is shrunk toward the
 * student's overall accuracy (prior worth 6 items) so 1-of-2 areas are not
 * over-ranked. Gain = exam weight x (target - shrunk accuracy).
 */
export function buildCategoryProfile(
  items: ProfileInput[],
  weights: Record<string, number>,
  overallCorrect: number,
  overallTotal: number,
  target = 0.8,
  examId?: string
): CategoryProfileRow[] {
  const overall = overallTotal > 0 ? overallCorrect / overallTotal : 0;
  const map = new Map<string, { c: number; n: number }>();
  for (const it of items) {
    const e = map.get(it.key) ?? { c: 0, n: 0 };
    e.n++;
    if (it.isCorrect) e.c++;
    map.set(it.key, e);
  }
  const fallbackWeight = 1 / Math.max(1, Object.keys(weights).length);
  const rows: CategoryProfileRow[] = [];
  for (const [name, { c, n }] of map) {
    const [lo, hi] = wilsonInterval(c, n);
    const overallPct = overall * 100;
    const relative = hi < overallPct ? 'lower' : lo > overallPct ? 'higher' : 'same';
    const prior = 6;
    const shrunk = (c + prior * overall) / (n + prior);
    const w = weights[name] ?? fallbackWeight;
    const gain = Math.max(0, target - shrunk) * w * 100;
    rows.push({
      name,
      correct: c,
      total: n,
      accuracy: (c / n) * 100,
      ciLow: lo,
      ciHigh: hi,
      relative,
      examWeight: w,
      gainPoints: gain,
      passProbAfter: passProbabilityAt(Math.min(100, overallPct + gain), overallTotal, examId),
    });
  }
  return rows.sort((a, b) => a.accuracy - b.accuracy || b.total - a.total);
}

/** Merges AnKing nid: search strings into one deduplicated search. */
export function mergeAnkingSearches(searches: (string | undefined)[]): string {
  const ids = new Set<string>();
  for (const s of searches) {
    if (!s) continue;
    const body = s.replace(/^\s*nid:/i, '');
    for (const id of body.split(/[,\s]+/)) if (/^\d+$/.test(id)) ids.add(id);
  }
  return ids.size ? `nid:${Array.from(ids).join(',')}` : '';
}
