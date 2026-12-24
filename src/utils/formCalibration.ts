/**
 * Per-form difficulty for NBME CBSSA forms 25-31.
 *
 * NBME reports an *equated* percent correct (EPC), which already allows for
 * form difficulty. This app only knows the raw percent, so each form needs a
 * raw -> equated step.
 *
 * SOURCE AND QUALITY: the lines below (score = intercept - slope x wrong, out
 * of 200) are the ones nbmecalculator.com/step-1/ publishes per form (read
 * Dec 2026). They are community regressions on scores shared on r/step1 and
 * SDN. The site gives no sample size or R^2, and NBME does not publish raw
 * conversions. yousmle.com's converter puts the pass line within about 1.5
 * percentage points on forms 25-30, but probably draws on similar data, so it
 * is not independent confirmation. Form 30's page prints only its slope, so its
 * intercept is fitted to that page's score table (it reproduces every row).
 */

export interface FormCalibration {
  form: number;
  /** Legacy 3-digit score with 0 wrong. */
  intercept: number;
  /** Legacy 3-digit points lost per wrong answer (of 200). */
  slope: number;
  /** What students report about the form. Shown, never added to the score. */
  communityNote: string;
}

export const FORM_CALIBRATIONS: Record<number, FormCalibration> = {
  25: { form: 25, intercept: 277.04, slope: 1.113, communityNote: 'Students report it reads 5–10 points below their real score, partly because it is usually taken early.' },
  26: { form: 26, intercept: 281.56, slope: 1.152, communityNote: 'Students report it reads slightly high.' },
  27: { form: 27, intercept: 276.48, slope: 1.11, communityNote: 'Students report it reads 2–4 points high.' },
  28: { form: 28, intercept: 275.67, slope: 1.048, communityNote: 'Students report it reads 3–5 points high. Pair it with a harder form before booking.' },
  29: { form: 29, intercept: 272.18, slope: 1.09, communityNote: 'Students report it reads low, by anywhere from 1 to 8 points.' },
  30: { form: 30, intercept: 277.62, slope: 1.15, communityNote: 'Students call it one of the hardest forms and report it reads 3–5 points low.' },
  31: { form: 31, intercept: 270.48, slope: 1.08, communityNote: 'Students report little bias either way.' },
};

export const CALIBRATED_FORM_ITEMS = 200;

/** Finds the calibration for an exam id such as "nbme_28". */
export function calibrationFor(examId?: string): FormCalibration | undefined {
  const m = examId?.match(/^nbme[\s_-]*(\d+)$/i);
  return m ? FORM_CALIBRATIONS[Number(m[1])] : undefined;
}
