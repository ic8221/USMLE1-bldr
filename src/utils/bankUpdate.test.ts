import assert from 'node:assert/strict';
import test from 'node:test';
import { LoadedExam, Question } from '../types/exam.ts';
import { buildAttemptSnapshot } from './analyticsEngine.ts';
import { completeCurrentBlock, createDefaultExamConfig, createExamSession } from './examEngine.ts';
import { describeUpdate, diffExamVersions, reconcileSession, rescoreAttempt } from './bankUpdate.ts';

const mk = (i: number, key = 'A', stem = `Stem ${i}`): Question => ({
  id: `nbme_99_s1_q${i}`,
  exam_id: 'nbme_99',
  section_number: 1,
  item_number: i,
  stem,
  choices: ['A', 'B', 'C'].map((l) => ({ letter: l, text: `${l}${i}` })),
  correct_answer: key,
  explanation: 'x',
  educational_objective: 'y',
});
const exam = (qs: Question[]): LoadedExam => ({ exam_id: 'nbme_99', title: 'NBME 99', source: 'local', questions: qs, sections: [1] });

test('diff finds corrected keys, edits, additions and removals', () => {
  const v1 = exam([mk(1), mk(2), mk(3)]);
  const v2 = exam([mk(1, 'B'), mk(2, 'A', 'Fixed stem'), mk(4)]);
  const d = diffExamVersions(v1, v2);
  assert.deepEqual(d.keyChanged, ['nbme_99_s1_q1']);
  assert.deepEqual(d.contentChanged, ['nbme_99_s1_q2']);
  assert.deepEqual(d.added, ['nbme_99_s1_q4']);
  assert.deepEqual(d.removed, ['nbme_99_s1_q3']);
  assert.match(describeUpdate('NBME 99', d), /1 answer key corrected, 1 question edited, 1 added, 1 removed/);
});

test('reloading keeps answers and drops only what no longer exists', () => {
  const v1 = exam([mk(1), mk(2), mk(3), mk(4)]);
  const cfg = { ...createDefaultExamConfig(v1.questions), questionsPerBlock: 2, totalBlocks: 2 };
  let s = createExamSession(v1, cfg, 1);
  s = { ...s, answers: { nbme_99_s1_q1: 'A', nbme_99_s1_q2: 'C', nbme_99_s1_q3: 'B' }, currentBlockIndex: 1, currentItemIndex: 1 };
  // v2: q3 removed, q2 loses choice C
  const q2 = { ...mk(2), choices: mk(2).choices.slice(0, 2) };
  const v2 = exam([mk(1), q2, mk(4)]);
  const r = reconcileSession(s, v2);
  assert.equal(r.droppedQuestions, 1);
  assert.equal(r.clearedAnswers, 1);
  assert.deepEqual(r.session.answers, { nbme_99_s1_q1: 'A' });
  assert.deepEqual(r.session.blocks[1].questionIds, ['nbme_99_s1_q4']);
  assert.equal(r.session.currentItemIndex, 0); // still on q4
  // cursor follows the same question when an earlier one is removed
  const s2 = { ...s, currentBlockIndex: 0, currentItemIndex: 1 };
  const r2 = reconcileSession(s2, exam([mk(2), mk(3), mk(4)]));
  assert.equal(r2.session.blocks[0].questionIds[r2.session.currentItemIndex], 'nbme_99_s1_q2');
  // unchanged bank returns the same session object
  assert.equal(reconcileSession(s, v1).session, s);
});

test('saved attempts are re-scored against a corrected key', () => {
  const v1 = exam([mk(1, 'A'), mk(2, 'A')]);
  const cfg = { ...createDefaultExamConfig(v1.questions), questionsPerBlock: 2, totalBlocks: 1 };
  let s = createExamSession(v1, cfg, 1);
  s = { ...s, answers: { nbme_99_s1_q1: 'B', nbme_99_s1_q2: 'A' } };
  s = completeCurrentBlock(s, false, 2);
  const rec = buildAttemptSnapshot(v1, s);
  assert.equal(rec.blocks[0].correct, 1);
  const fixed = rescoreAttempt(rec, exam([mk(1, 'B'), mk(2, 'A')]));
  assert.equal(fixed.blocks[0].correct, 2);
  assert.ok(fixed.items.every((i) => i.isCorrect));
});

test('an update that only adds new explanations or glossary blurbs counts as edited', () => {
  const v2q: Question = {
    ...mk(1),
    explanation_v2: { bottom_line: 'New', clues: [], why_not: {}, next_ask: [] },
    glossary: { gout: { term: 'Gout', blurb: 'Urate crystals.', fa_page: 482 } },
  } as Question;
  const d = diffExamVersions(exam([mk(1), mk(2)]), exam([v2q, mk(2)]));
  assert.deepEqual(d.contentChanged, ['nbme_99_s1_q1']);
  // A figure path that was resolved to a blob URL is not a content change.
  const withPath = { ...v2q, glossary: { gout: { ...v2q.glossary!.gout, fa_figure: 'images/fa/gout.jpg' } } };
  const withBlob = { ...v2q, glossary: { gout: { ...v2q.glossary!.gout, fa_figure: 'blob:abc' } } };
  assert.deepEqual(diffExamVersions(exam([withPath]), exam([withBlob])).contentChanged, []);
});
