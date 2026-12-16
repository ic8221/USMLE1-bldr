import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCategoryProfile,
  combinedReadiness,
  mergeAnkingSearches,
  normalizeDiscipline,
  normalizeSystem,
  normalizeTaskType,
  predictPass,
} from './scoreModel.ts';

test('pass likelihood follows the published regression and 196 cut', () => {
  // 50% -> 124.451 + 72.4 = 196.85, right at the cut
  const p50 = predictPass(60, 120)!;
  assert.equal(p50.predictedScore, 197);
  assert.ok(p50.passProbability > 48 && p50.passProbability < 56);
  // 60% ~ 87% (usmlepredictor curve shows ~84% at 60% EPC)
  const p60 = predictPass(120, 200)!;
  assert.ok(p60.passProbability > 82 && p60.passProbability < 91, String(p60.passProbability));
  // 70% is very likely
  assert.equal(predictPass(140, 200)!.tier, 'very_likely');
  // 90% target sits a little above 60%
  assert.ok(p60.pctFor90 > 60 && p60.pctFor90 < 64);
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

test('90% target is solved at its own sigma and clamps at 100', async () => {
  const { passProbabilityAt } = await import('./scoreModel.ts');
  const low = predictPass(2, 20)!; // 10% on 20 items
  assert.ok(Math.abs(passProbabilityAt(low.pctFor90, 20) - 90) < 0.5);
  const tiny = predictPass(2, 4)!;
  assert.ok(tiny.pctFor90 <= 100 && tiny.pctFor95 <= 100);
});

test('combined readiness uses the effective sample size', () => {
  const r = combinedReadiness([
    { correct: 24, items: 40, timestamp: 1 },
    { correct: 26, items: 40, timestamp: 2 },
  ])!;
  // (1+2)^2 / (1/40 + 4/40) = 72, less than the raw 80
  assert.equal(r.itemsScored, 72);
});

test('unmapped disciplines fall into Other', () => {
  assert.equal(normalizeDiscipline('Underwater basket weaving'), 'Other');
});
