import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCategoryProfile,
  combinedReadiness,
  equatePercent,
  mergeAnkingSearches,
  normalizeDiscipline,
  normalizeSystem,
  normalizeTaskType,
  passProbabilityAt,
  predictPass,
  rawPercentFor,
} from './scoreModel.ts';

test('pass likelihood follows the NBME study and the 196 / EPC 62 passing line', () => {
  // Uncalibrated exam: raw percent is used as the equated percent.
  assert.ok(Math.abs(passProbabilityAt(52, 200) - 50) < 0.5);
  assert.ok(Math.abs(passProbabilityAt(62, 200) - 91) < 2);
  assert.equal(predictPass(124, 200)!.predictedScore, 196);
  // NBME sample reports: 53 -> 52%, 69 -> 97%
  assert.ok(Math.abs(passProbabilityAt(53, 200) - 52) < 5);
  assert.ok(Math.abs(passProbabilityAt(69, 200) - 97) < 2);
  assert.equal(predictPass(140, 200)!.tier, 'very_likely');
});

test('forms reproduce the published score lines', () => {
  // nbmecalculator.com table: 60 wrong of 200, and 40 wrong of 200
  const at = (form: number, wrong: number) => predictPass(200 - wrong, 200, `nbme_${form}`)!.predictedScore;
  const table: Record<number, [number, number]> = {
    25: [210, 233], 26: [212, 235], 27: [210, 232], 28: [213, 234], 29: [207, 229], 30: [209, 232], 31: [206, 227],
  };
  for (const [form, [w60, w40]] of Object.entries(table)) {
    assert.equal(at(Number(form), 60), w60, `form ${form}, 60 wrong`);
    assert.equal(at(Number(form), 40), w40, `form ${form}, 40 wrong`);
  }
});

test('the same raw percent is worth more on a more generously scaled form', () => {
  const f28 = predictPass(124, 200, 'nbme_28')!;
  const f31 = predictPass(124, 200, 'nbme_31')!;
  assert.ok(f28.passProbability > f31.passProbability + 5);
  assert.ok(f28.passLinePct < f31.passLinePct);
  assert.ok(Math.abs(rawPercentFor(equatePercent(71, 'nbme_30'), 'nbme_30') - 71) < 1e-9);
});

test('a score below the passing line is never called likely', () => {
  const p = predictPass(122, 200, 'nbme_31')!;
  assert.ok(p.equatedPercent < 62);
  assert.equal(p.tier, 'borderline');
});

test('trend across forms is measured after equating', () => {
  const r = combinedReadiness([
    { correct: 130, items: 200, timestamp: 1, examId: 'nbme_28' },
    { correct: 130, items: 200, timestamp: 2, examId: 'nbme_31' },
  ])!;
  assert.ok(r.trendPerAttempt < -2); // same raw percent, but Form 31 scales lower
});

test('fewer items widen uncertainty', () => {
  const small = predictPass(14, 20)!;
  const big = predictPass(140, 200)!;
  assert.ok(small.sigma > big.sigma);
  assert.ok(small.passProbability < big.passProbability);
});

test('combined readiness weights the newest form most', () => {
  const r = combinedReadiness([
    { correct: 100, items: 200, timestamp: 1 },
    { correct: 140, items: 200, timestamp: 2 },
  ])!;
  // weighted (50*1 + 70*2)/3 = 63.3
  assert.ok(Math.abs(r.percentCorrect - 63.33) < 0.1);
  assert.equal(r.trendPerAttempt, 20);
});

test('messy tag spellings normalize to USMLE buckets', () => {
  assert.equal(normalizeSystem('Renal/Urinary system'), 'Renal & Urinary');
  assert.equal(normalizeSystem('Behavioral Science / Psychiatry'), 'Behavioral Health & Psychiatry');
  assert.equal(normalizeSystem('Nervous system'), 'Nervous System & Special Senses');
  assert.equal(normalizeSystem('Skin & Subcutaneous'), 'Musculoskeletal & Skin');
  assert.equal(normalizeDiscipline('Histology & Cell biology'), 'Histology & Cell Biology');
  assert.equal(normalizeDiscipline('Communication & Ethics'), 'Communication & Ethics');
  assert.equal(normalizeDiscipline('Pathophysiology'), 'Pathology');
  assert.equal(normalizeTaskType('Graph interpretation'), 'Data, Image & Graph Interpretation');
  assert.equal(normalizeTaskType('Adverse effect'), 'Pharmacology & Management');
});

test('category profile shrinks tiny samples and ranks real gaps', () => {
  const items = [
    ...Array.from({ length: 10 }, (_, i) => ({ key: 'Renal & Urinary', isCorrect: i < 3 })),
    { key: 'Endocrine', isCorrect: false },
    ...Array.from({ length: 20 }, () => ({ key: 'Cardiovascular', isCorrect: true })),
  ];
  const rows = buildCategoryProfile(items, { 'Renal & Urinary': 0.08, Endocrine: 0.05, Cardiovascular: 0.08 }, 23, 31);
  const renal = rows.find((r) => r.name === 'Renal & Urinary')!;
  const endo = rows.find((r) => r.name === 'Endocrine')!;
  assert.ok(renal.gainPoints > endo.gainPoints);
  assert.equal(renal.relative, 'lower');
});

test('AnKing searches merge without duplicates', () => {
  assert.equal(mergeAnkingSearches(['nid:1,2', 'nid:2,3', undefined, '']), 'nid:1,2,3');
});

test('pctFor90 is consistent with passProbabilityAt even for small blocks', () => {
  const smallLow = predictPass(2, 20)!;
  const probAtTarget = passProbabilityAt(smallLow.pctFor90, 20);
  assert.ok(Math.abs(probAtTarget - 90) < 0.1, `Expected ~90, got ${probAtTarget}`);
  assert.ok(smallLow.pctFor90 <= 100);
});

test('unmapped disciplines fall into Other', () => {
  assert.equal(normalizeDiscipline('Underwater basket weaving'), 'Other');
  assert.equal(normalizeDiscipline(''), 'Other');
});
