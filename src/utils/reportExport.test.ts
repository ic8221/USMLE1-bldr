import assert from 'node:assert/strict';
import test from 'node:test';
import { LoadedExam, Question } from '../types/exam';
import { buildAttemptSnapshot } from './analyticsEngine';
import { completeCurrentBlock, createDefaultExamConfig, createExamSession } from './examEngine';
import { buildReportExport, reportExportFilename } from './reportExport';
import { predictPass } from './scoreModel';

function setup(n: number) {
  const questions: Question[] = Array.from({ length: n }, (_, i) => ({
    id: `nbme_25_s1_q${i + 1}`,
    exam_id: 'nbme_25',
    section_number: 1,
    item_number: i + 1,
    stem: `SECRET_STEM ${i}`,
    choices: [
      { letter: 'A', text: 'SECRET_CHOICE a' },
      { letter: 'B', text: 'SECRET_CHOICE b' },
    ],
    correct_answer: 'A',
    explanation: 'SECRET_EXPLANATION',
    educational_objective: 'SECRET_OBJECTIVE',
    images: [{ file: 'images/SECRET_IMAGE.png', label: 'SECRET_IMAGE' }],
    tags: {
      system: 'Cardiovascular',
      discipline: 'Pharmacology',
      topic: 'Cardiology > Heart failure',
      // Untagged question: the export must not fall back to NBME text.
      tested_concept: i === 0 ? 'ACE inhibitors, "prils", cut afterload' : undefined,
    },
  }));
  const exam: LoadedExam = { exam_id: 'nbme_25', title: 'NBME 25', source: 'local', questions, sections: [1] };
  let session = createExamSession(exam, createDefaultExamConfig(questions, 'all'), 1000);
  session.answers = { [questions[0].id]: 'A', [questions[1].id]: 'B' };
  session.firstAnswers = { [questions[0].id]: 'B' };
  session.marked = { [questions[1].id]: true };
  session.questionSeconds = { [questions[0].id]: 61.4 };
  session = { ...completeCurrentBlock(session, false, 2000), phase: 'summary', completedAt: 3000 };
  const items = buildAttemptSnapshot(exam, session).items.filter((i) => i.blockCompleted);
  const correct = items.filter((i) => i.isCorrect).length;
  const text = buildReportExport({
    exam,
    session,
    items,
    prediction: predictPass(correct, items.length),
    scope: 'final',
  });
  return { exam, session, text };
}

const csvRows = (text: string) => text.split('```csv\n')[1].split('\n```')[0].split('\n');

test('export has one row per scored question with result, answers, timing and tags', () => {
  const rows = csvRows(setup(20).text);
  assert.equal(rows.length, 21);
  assert.equal(
    rows[1],
    'nbme_25_s1_q1,1,1,correct,A,A,B,no,61,Cardiovascular,Pharmacology,Mechanism & Pathophysiology,Cardiology > Heart failure,"ACE inhibitors, ""prils"", cut afterload"'
  );
  assert.ok(rows[2].startsWith('nbme_25_s1_q2,1,2,incorrect,B,A,,yes,,'));
  assert.ok(rows[3].startsWith('nbme_25_s1_q3,1,3,blank,,A,,no,,'));
});

test('export never contains NBME stem, choice, image, explanation or objective text', () => {
  assert.doesNotMatch(setup(20).text, /SECRET/);
});

test('export reports the overall score, and the estimate only with enough questions', () => {
  const full = setup(20).text;
  assert.match(full, /Score: 1\/20 correct \(5\.0%\), 1 incorrect, 18 blank/);
  assert.match(full, /pass likelihood/);
  assert.doesNotMatch(setup(10).text, /pass likelihood/);
});

test('export filename names the form and start date', () => {
  const { exam, session } = setup(3);
  assert.match(reportExportFilename(exam, session), /^nbme-25-score-report-\d{4}-\d{2}-\d{2}\.md$/);
});
