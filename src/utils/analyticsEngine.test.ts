import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_EXAM, DEMO_QUESTIONS } from '../data/demoExam.ts';
import { LoadedExam, Question } from '../types/exam.ts';
import {
  buildAttemptSnapshot,
  classifyQuestion,
  computeAnalyticsDashboard,
} from './analyticsEngine.ts';
import {
  completeCurrentBlock,
  createDefaultExamConfig,
  createExamSession,
  startNextBlock,
} from './examEngine.ts';

test('classifyQuestion respects explicit discipline/system tags on Demo Exam', () => {
  const c1 = classifyQuestion(DEMO_QUESTIONS[0]);
  const c2 = classifyQuestion(DEMO_QUESTIONS[1]);
  const c3 = classifyQuestion(DEMO_QUESTIONS[2]);

  assert.equal(c1.discipline, 'Pharmacology');
  assert.equal(c1.system, 'Endocrine');
  assert.equal(c2.discipline, 'Pathology');
  assert.equal(c2.system, 'Musculoskeletal & Skin');
  assert.equal(c3.discipline, 'Physiology');
  assert.equal(c3.system, 'Respiratory');
});

test('classifyQuestion infers USMLE discipline and organ system when local JSON omits tags', () => {
  const untaggedMicro: Question = {
    id: 'local_1',
    exam_id: 'nbme_26',
    section_number: 1,
    item_number: 1,
    stem: 'A 32-year-old man develops fever, neck stiffness, and photophobia. CSF culture grows gram-negative diplococci. Which virulence factor is most important?',
    choices: [{ letter: 'A', text: 'Polysaccharide capsule' }],
    correct_answer: 'A',
    explanation: 'Neisseria meningitidis causes bacterial meningitis via its polysaccharide capsule.',
    educational_objective: 'Gram-negative diplococci meningitis pathogenesis.',
  };

  const result = classifyQuestion(untaggedMicro);
  assert.equal(result.discipline, 'Microbiology');
  assert.equal(result.system, 'Nervous System & Special Senses');
});

test('computeAnalyticsDashboard identifies weak areas across completed blocks and exams', () => {
  // Build a 2-block session on Demo Exam: Block 1 (Q1 Pharmacology, Q2 Pathology), Block 2 (Q3 Physiology)
  const cfg = {
    ...createDefaultExamConfig(DEMO_QUESTIONS, 'all'),
    questionsPerBlock: 2,
    totalBlocks: 2,
  };
  let sess = createExamSession(DEMO_EXAM, cfg, 1000);
  // Q1 (Pharmacology) -> correct (C), Q2 (Pathology) -> WRONG (A instead of F)
  sess = {
    ...sess,
    answers: {
      [DEMO_QUESTIONS[0].id]: 'C',
      [DEMO_QUESTIONS[1].id]: 'A',
    },
  };
  sess = completeCurrentBlock(sess, false, 2000);
  sess = startNextBlock(sess, 2500);
  // Q3 (Physiology) -> WRONG (B instead of C)
  sess = {
    ...sess,
    answers: {
      ...sess.answers,
      [DEMO_QUESTIONS[2].id]: 'B',
    },
  };
  sess = completeCurrentBlock(sess, false, 3000);

  // Add a second completed exam snapshot in history with 1 more Pathology miss
  const secondExam: LoadedExam = {
    exam_id: 'nbme_26',
    title: 'NBME 26',
    source: 'local',
    sections: [1],
    questions: [
      {
        id: 'nbme_26_q1',
        exam_id: 'nbme_26',
        section_number: 1,
        item_number: 1,
        discipline: 'Pathology',
        system: 'Cardiovascular',
        stem: 'Biopsy of myocardium shows coagulative necrosis.',
        choices: [{ letter: 'A', text: 'Infarct' }, { letter: 'B', text: 'Fibrosis' }],
        correct_answer: 'A',
        explanation: 'Coagulative necrosis follows myocardial infarction.',
        educational_objective: 'Myocardial ischemia pathology.',
      },
      {
        id: 'nbme_26_q2',
        exam_id: 'nbme_26',
        section_number: 1,
        item_number: 2,
        discipline: 'Pharmacology',
        system: 'Cardiovascular',
        stem: 'Mechanism of action of ACE inhibitor.',
        choices: [{ letter: 'A', text: 'Decreases angiotensin II' }],
        correct_answer: 'A',
        explanation: 'ACE inhibitors reduce angiotensin II.',
        educational_objective: 'ACE inhibitor pharmacology.',
      },
    ],
  };

  let sess2 = createExamSession(
    secondExam,
    createDefaultExamConfig(secondExam.questions, 'all'),
    5000
  );
  sess2 = {
    ...sess2,
    answers: {
      nbme_26_q1: 'B', // Pathology wrong
      nbme_26_q2: 'A', // Pharmacology right
    },
  };
  sess2 = completeCurrentBlock(sess2, false, 6000);
  const histSnap2 = buildAttemptSnapshot(secondExam, sess2);
  // Also include duplicate of Demo Exam snapshot in history to verify deduplication
  const dupDemoSnap = buildAttemptSnapshot(DEMO_EXAM, sess);

  const dashboard = computeAnalyticsDashboard(
    [DEMO_EXAM, secondExam],
    [sess],
    [dupDemoSnap, histSnap2],
    { examId: 'all', dimension: 'discipline', scope: 'completed_blocks' }
  );

  // Total 5 items across 3 completed blocks (not double-counted!)
  assert.equal(dashboard.kpis.totalEvaluated, 5);
  assert.equal(dashboard.kpis.totalCorrect, 2);
  assert.equal(dashboard.kpis.totalIncorrect, 3);
  assert.equal(dashboard.kpis.overallAccuracy, 40);
  assert.equal(dashboard.kpis.completedBlocksCount, 3);
  assert.equal(dashboard.kpis.examsEvaluatedCount, 2);

  // Pathology should be #1 weak area (0% across 2 exams, 2 misses)
  assert.equal(dashboard.weakAreas[0].category, 'Pathology');
  assert.equal(dashboard.weakAreas[0].incorrectCount, 2);
  assert.equal(dashboard.weakAreas[0].affectedExams.length, 2);
  assert.equal(dashboard.weakAreas[0].affectedBlocks.length, 2);
  assert.equal(dashboard.weakAreas[0].priority, 'high');

  // Filter to single exam (nbme_demo)
  const demoOnly = computeAnalyticsDashboard(
    [DEMO_EXAM, secondExam],
    [sess],
    [dupDemoSnap, histSnap2],
    { examId: DEMO_EXAM.exam_id, dimension: 'discipline', scope: 'completed_blocks' }
  );
  assert.equal(demoOnly.kpis.totalEvaluated, 3);
  assert.equal(demoOnly.kpis.completedBlocksCount, 2);
  assert.equal(demoOnly.missedItems.length, 2);
  assert.equal(demoOnly.missedItems[0].canReviewInPortal, true);
});

test('computeAnalyticsDashboard returns safe empty metrics with no completed sessions', () => {
  const empty = computeAnalyticsDashboard([DEMO_EXAM], [], [], {
    examId: 'all',
    dimension: 'discipline',
    scope: 'completed_blocks',
  });
  assert.equal(empty.kpis.totalEvaluated, 0);
  assert.equal(empty.kpis.overallAccuracy, 0);
  assert.equal(empty.categoryBreakdown.length, 0);
  assert.equal(empty.weakAreas.length, 0);
  assert.equal(empty.missedItems.length, 0);
});

test('mid-exam review does not mark unfinished blocks as completed', () => {
  const exam: LoadedExam = { ...DEMO_EXAM };
  const config = { ...createDefaultExamConfig(exam.questions), questionsPerBlock: 1, totalBlocks: 3 };
  let session = createExamSession(exam, config, 1000);
  session = completeCurrentBlock(session, false, 2000); // block 1 done -> break
  const reviewing = {
    ...session,
    phase: 'review' as const,
    midReview: { resumePhase: 'break' as const, blockIndex: 0, itemIndex: 0 },
  };
  const snap = buildAttemptSnapshot(exam, reviewing);
  assert.equal(snap.blocks.filter((b) => b.status === 'completed').length, 1);
  // ended early: the never-started blocks stay out of scoring
  const finished = buildAttemptSnapshot(exam, { ...reviewing, midReview: undefined });
  assert.equal(finished.blocks.filter((b) => b.status === 'completed').length, 1);
});
