/**
 * Score report model: category normalization, NBME-weighted priorities,
 * and a Step 1 pass-likelihood estimate grounded in published data.
 *
 * PASS LIKELIHOOD — where the numbers come from
 * 1. Step 1 passing standard = 196 on the legacy 3-digit scale (usmle.org,
 *    "Score Reporting"; in effect since 26 Jan 2022, results now pass/fail).
 * 2. Percent correct -> 3-digit equivalent uses the community regression of
 *    Free 120 percent correct on actual Step 1 scores (USMLE Privateers wiki,
 *    "Prediction score models"): Step1 = 124.451 + 1.448 x pct, R^2 = 0.475.
 * 3. Prediction error: with Step 1 SD ~19 and R^2 = 0.475, the residual SD is
 *    19 x sqrt(1 - 0.475) ~ 13.8 points. When fewer items were answered than a
 *    full 120-item Free 120, the extra binomial sampling error is added.
 * 4. P(pass) = Phi((predicted - 196) / sigma).
 * Cross-check: this gives ~87% at 60% correct and ~95% at 65%, in line with
 * usmlepredictor.com's curve (calibrated on 1,742 Step 1 reports: 60% EPC ~84%,
 * 64-71% "likely pass") and NBME's guidance that a self-assessment score is
 * within about 4 points of the true score two-thirds of the time.
 */

export const STEP1_PASSING_SCORE = 196;
export const REGRESSION_INTERCEPT = 124.451;
export const REGRESSION_SLOPE = 1.448;
export const RESIDUAL_SD = 13.8;
const REFERENCE_ITEMS = 120;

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

/** Standard normal CDF (Abramowitz-Stegun 7.1.26, error < 1.5e-7). */
export function normalCdf(z: number): number {
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t *
      Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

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
  percentCorrect: number;
  itemsScored: number;
  predictedScore: number; // legacy 3-digit equivalent
  scoreLow: number; // ~68% range
  scoreHigh: number;
  sigma: number;
  passProbability: number; // 0-100
  tier: ReadinessTier;
  tierLabel: string;
  pctFor90: number; // percent correct needed for 90% pass likelihood
  pctFor95: number;
  itemsNeededFor90: number; // more correct answers (on this many items) needed
}

export function predictionSigma(percentCorrect: number, items: number): number {
  const p = Math.min(0.99, Math.max(0.01, percentCorrect / 100));
  const se = (n: number) => 100 * Math.sqrt((p * (1 - p)) / Math.max(1, n));
  const extra = Math.max(0, se(items) ** 2 - se(REFERENCE_ITEMS) ** 2);
  return Math.sqrt(RESIDUAL_SD ** 2 + REGRESSION_SLOPE ** 2 * extra);
}

export function tierFor(prob: number): { tier: ReadinessTier; label: string } {
  if (prob >= 95) return { tier: 'very_likely', label: 'Very likely to pass' };
  if (prob >= 85) return { tier: 'likely', label: 'Likely to pass' };
  if (prob >= 65) return { tier: 'borderline', label: 'Borderline' };
  return { tier: 'at_risk', label: 'At risk' };
}

/**
 * Percent correct at which the pass likelihood reaches `prob`, solved with the
 * sigma that applies at that percent (not the student's current one).
 * Returns 100 when the target is out of reach on this many items.
 */
function pctForProbability(prob: number, items: number): number {
  const at = (pct: number) => {
    const predicted = REGRESSION_INTERCEPT + REGRESSION_SLOPE * pct;
    return normalCdf((predicted - STEP1_PASSING_SCORE) / predictionSigma(pct, items));
  };
  if (at(100) < prob) return 100;
  let lo = 0;
  let hi = 100;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (at(mid) < prob) lo = mid;
    else hi = mid;
  }
  return hi;
}

export function predictPass(correct: number, items: number): PassPrediction | null {
  if (items <= 0) return null;
  const pct = (correct / items) * 100;
  const predicted = REGRESSION_INTERCEPT + REGRESSION_SLOPE * pct;
  const sigma = predictionSigma(pct, items);
  const prob = normalCdf((predicted - STEP1_PASSING_SCORE) / sigma) * 100;
  const { tier, label } = tierFor(prob);
  const pctFor90 = pctForProbability(0.9, items);
  const pctFor95 = pctForProbability(0.95, items);
  return {
    percentCorrect: pct,
    itemsScored: items,
    predictedScore: Math.round(predicted),
    scoreLow: Math.round(predicted - sigma),
    scoreHigh: Math.round(predicted + sigma),
    sigma,
    passProbability: Math.min(99, Math.max(1, prob)),
    tier,
    tierLabel: label,
    pctFor90,
    pctFor95,
    itemsNeededFor90: Math.max(0, Math.ceil((pctFor90 / 100) * items - correct)),
  };
}

/** Pass probability for an arbitrary percent (used for "what-if" gains). */
export function passProbabilityAt(percentCorrect: number, items: number): number {
  const predicted = REGRESSION_INTERCEPT + REGRESSION_SLOPE * percentCorrect;
  const sigma = predictionSigma(percentCorrect, items);
  return Math.min(99, Math.max(1, normalCdf((predicted - STEP1_PASSING_SCORE) / sigma) * 100));
}

/**
 * Combines several full-length attempts into one readiness estimate. Newer
 * attempts count more (weights 1, 2, 3 ... oldest to newest, last 4 only),
 * the way students and advisors read a trend of NBME forms.
 */
export function combinedReadiness(
  attempts: { correct: number; items: number; timestamp: number }[]
): (PassPrediction & { attemptsUsed: number; trendPerAttempt: number }) | null {
  const usable = attempts
    .filter((a) => a.items >= 40)
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(-4);
  if (usable.length === 0) return null;
  let wSum = 0;
  let pctSum = 0;
  let w2OverN = 0;
  usable.forEach((a, i) => {
    const w = i + 1;
    wSum += w;
    pctSum += w * ((a.correct / a.items) * 100);
    w2OverN += (w * w) / a.items;
  });
  const pct = pctSum / wSum;
  // Effective sample size of a weighted mean of proportions: (sum w)^2 / sum(w^2 / n)
  const items = Math.round((wSum * wSum) / w2OverN);
  const pred = predictPass((pct / 100) * items, items)!;
  let trend = 0;
  if (usable.length >= 2) {
    const first = (usable[0].correct / usable[0].items) * 100;
    const last = (usable[usable.length - 1].correct / usable[usable.length - 1].items) * 100;
    trend = (last - first) / (usable.length - 1);
  }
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
  target = 0.8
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
      passProbAfter: passProbabilityAt(Math.min(100, overallPct + gain), overallTotal),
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
