import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExamBlocks,
  calculateAutoBlockTimeSeconds,
  completeCurrentBlock,
  computeExamSummary,
  computeProgressBadge,
  createDefaultExamConfig,
  createExamSession,
  formatOvertime,
  formatTime,
  normalizeFolderPath,
  parseQuestionBankEntries,
  questionMediaPaths,
  startNextBlock,
  tickBlockTimer,
  tickBreakTimer,
} from './examEngine';
import {
  addHighlightRange,
  removeHighlightRange,
  segmentTextWithHighlights,
} from './highlightEngine';
import { parseInlineFormatting, parseMarkdownBlocks } from './markdown';
import { LoadedExam, Question } from '../types/exam';

function makeMockQuestions(count: number, sectionsCount = 4): Question[] {
  const perSection = Math.ceil(count / sectionsCount);
  return Array.from({ length: count }, (_, idx) => {
    const section = Math.min(sectionsCount, Math.floor(idx / perSection) + 1);
    const item = (idx % perSection) + 1;
    return {
      id: `nbme_26_s${section}_q${item}`,
      exam_id: 'nbme_26',
      section_number: section,
      item_number: item,
      stem: `Stem for item ${idx + 1}`,
      choices: [
        { letter: 'A', text: 'Option A' },
        { letter: 'B', text: 'Option B' },
      ],
      correct_answer: idx % 2 === 0 ? 'A' : 'B',
      explanation: `Explanation ${idx + 1}`,
      educational_objective: `Objective ${idx + 1}`,
    };
  });
}

test('default exam config slices 160 questions into 8 blocks of 20 at 30:00 each and 45m break pool', () => {
  const qs = makeMockQuestions(160, 4);
  const config = createDefaultExamConfig(qs, 'all');

  assert.equal(config.questionsPerBlock, 20);
  assert.equal(config.totalBlocks, 8);
  assert.equal(config.timePerBlockSeconds, 1800); // 30:00
  assert.equal(config.totalBreakPoolSeconds, 2700); // 45:00
  assert.equal(config.examMode, 'timed');
  assert.equal(config.timerMode, 'strict');

  const blocks = buildExamBlocks(qs, config);
  assert.equal(blocks.length, 8);
  assert.equal(blocks[0].questionIds.length, 20);
  assert.equal(blocks[7].questionIds.length, 20);
});

test('200-question exam supports 10 blocks of 20 when totalBlocks is set to 10 (default 8)', () => {
  const qs = makeMockQuestions(200, 4);
  const defaultCfg = createDefaultExamConfig(qs, 'all');
  assert.equal(defaultCfg.questionsPerBlock, 20);
  assert.equal(defaultCfg.totalBlocks, 8);

  const allBlocks = buildExamBlocks(qs, { ...defaultCfg, totalBlocks: 10 });
  assert.equal(allBlocks.length, 10);
  assert.equal(allBlocks.reduce((acc, b) => acc + b.questionIds.length, 0), 200);
});

test('auto block time calculates 1.5 minutes (90s) per question', () => {
  assert.equal(calculateAutoBlockTimeSeconds(20), 1800);
  assert.equal(calculateAutoBlockTimeSeconds(50), 4500);
  assert.equal(calculateAutoBlockTimeSeconds(2), 180);
});

test('Strict mode locks and auto-submits block when timer hits 00:00', () => {
  const qs = makeMockQuestions(40, 2);
  const exam: LoadedExam = {
    exam_id: 'nbme_26',
    title: 'NBME 26',
    source: 'local',
    questions: qs,
    sections: [1, 2],
  };
  const config = createDefaultExamConfig(qs, 'all');
  const session = createExamSession(exam, config, 1000);
  const blockAt1Sec = { ...session.blocks[0], remainingSeconds: 1 };

  const tick = tickBlockTimer(blockAt1Sec, 'timed', 'strict', 2000);
  assert.equal(tick.autoSubmitted, true);
  assert.equal(tick.block.remainingSeconds, 0);
  assert.equal(tick.block.status, 'completed');
  assert.equal(tick.block.lockedByTimer, true);
});

test('Overrun mode does NOT lock at 00:00 and counts UP overtime', () => {
  const qs = makeMockQuestions(40, 2);
  const exam: LoadedExam = {
    exam_id: 'nbme_26',
    title: 'NBME 26',
    source: 'local',
    questions: qs,
    sections: [1, 2],
  };
  const config = { ...createDefaultExamConfig(qs, 'all'), timerMode: 'overrun' as const };
  const session = createExamSession(exam, config, 1000);

  let blk = { ...session.blocks[0], remainingSeconds: 1 };
  const t1 = tickBlockTimer(blk, 'timed', 'overrun');
  assert.equal(t1.autoSubmitted, false);
  assert.equal(t1.block.remainingSeconds, 0);
  assert.equal(t1.block.overtimeSeconds, 0);
  assert.equal(t1.block.status, 'in_progress');

  const t2 = tickBlockTimer(t1.block, 'timed', 'overrun');
  assert.equal(t2.autoSubmitted, false);
  assert.equal(t2.block.overtimeSeconds, 1);
  assert.equal(formatOvertime(t2.block.overtimeSeconds), '+00:01');

  const t3 = tickBlockTimer(t2.block, 'timed', 'overrun');
  assert.equal(t3.block.overtimeSeconds, 2);
  assert.equal(formatOvertime(t3.block.overtimeSeconds), '+00:02');
});

test('completing block transitions to break screen, then startNextBlock moves to block 2, then final block moves to summary', () => {
  const qs = makeMockQuestions(4, 1);
  const exam: LoadedExam = {
    exam_id: 'nbme_26',
    title: 'NBME 26',
    source: 'local',
    questions: qs,
    sections: [1],
  };
  const cfg = {
    ...createDefaultExamConfig(qs, 'all'),
    questionsPerBlock: 2,
    totalBlocks: 2,
    timePerBlockSeconds: 180,
  };
  let session = createExamSession(exam, cfg, 1000);
  assert.equal(session.blocks.length, 2);
  assert.equal(session.phase, 'exam');

  // Complete Block 1 -> Break Screen
  session = completeCurrentBlock(session, false, 2000);
  assert.equal(session.phase, 'break');
  assert.equal(session.blocks[0].status, 'completed');

  // Tick shared break pool
  const br1 = tickBreakTimer(1, 0, 'overrun');
  assert.equal(br1.remainingBreakSeconds, 0);
  assert.equal(br1.poolExhausted, true);
  const br2 = tickBreakTimer(0, 0, 'overrun');
  assert.equal(br2.breakOvertimeSeconds, 1);

  // Begin Block 2
  session = startNextBlock(session, 3000);
  assert.equal(session.phase, 'exam');
  assert.equal(session.currentBlockIndex, 1);
  assert.equal(session.blocks[1].status, 'in_progress');

  // Complete Block 2 -> Summary Screen
  session = completeCurrentBlock(session, false, 4000);
  assert.equal(session.phase, 'summary');
  assert.equal(session.blocks[1].status, 'completed');
});

test('computeExamSummary computes overall score, per-block breakdown, and overtime', () => {
  const qs = makeMockQuestions(4, 1);
  const exam: LoadedExam = {
    exam_id: 'nbme_26',
    title: 'NBME 26',
    source: 'local',
    questions: qs,
    sections: [1],
  };
  const cfg = {
    ...createDefaultExamConfig(qs, 'all'),
    questionsPerBlock: 2,
    totalBlocks: 2,
  };
  const session = createExamSession(exam, cfg);
  session.answers[qs[0].id] = 'A'; // correct
  session.answers[qs[1].id] = 'A'; // incorrect (correct is B)
  session.answers[qs[2].id] = 'A'; // correct
  // qs[3] unanswered
  session.blocks[0].overtimeSeconds = 45;
  session.blocks[1].overtimeSeconds = 15;

  const qMap = new Map(qs.map((q) => [q.id, q]));
  const summary = computeExamSummary(session, qMap);

  assert.equal(summary.totalQuestions, 4);
  assert.equal(summary.correct, 2);
  assert.equal(summary.incorrect, 1);
  assert.equal(summary.unanswered, 1);
  assert.equal(summary.percent, 50);
  assert.equal(summary.totalOvertimeSeconds, 60);
  assert.equal(summary.blockStats[0].overtimeSeconds, 45);
});

test('parseQuestionBankEntries parses manifest, exam JSON, and maps image blob URLs', () => {
  assert.equal(
    normalizeFolderPath('nbme_bank/images/nbme_26/s1_q07_fig1.png'),
    'images/nbme_26/s1_q07_fig1.png'
  );

  const parsed = parseQuestionBankEntries([
    {
      relativePath: 'manifest.json',
      text: JSON.stringify([
        { exam_id: 'nbme_26', file: 'exams/nbme_26.json', count: 1 },
      ]),
    },
    {
      relativePath: 'exams/nbme_26.json',
      text: JSON.stringify([
        {
          id: 'nbme_26_s1_q07',
          exam_id: 'nbme_26',
          page: 7,
          section_number: 1,
          item_number: 7,
          stem: 'Clinical vignette',
          choices: [{ letter: 'A', text: 'Answer A' }],
          correct_answer: 'A',
          explanation: 'Full explanation',
          educational_objective: 'Key objective',
          images: [
            { file: 'images/nbme_26/s1_q07_fig1.png', label: 'Left hand photo' },
          ],
        },
      ]),
    },
    {
      relativePath: 'images/nbme_26/s1_q07_fig1.png',
      objectUrl: 'blob:http://localhost/fig1',
    },
  ]);

  assert.equal(parsed.exams.length, 1);
  assert.equal(parsed.exams[0].title, 'NBME 26');
  assert.equal(
    parsed.exams[0].questions[0].images?.[0].file,
    'blob:http://localhost/fig1'
  );
});

test('highlight engine merges overlapping ranges, segments text, and removes clicked highlights', () => {
  let ranges = addHighlightRange([], { blockId: 'p-0', start: 2, end: 8 });
  ranges = addHighlightRange(ranges, { blockId: 'p-0', start: 6, end: 12 });
  assert.equal(ranges.length, 1);
  assert.deepEqual(ranges[0], { blockId: 'p-0', start: 2, end: 12 });

  const segs = segmentTextWithHighlights('0123456789ABCDEF', ranges, 'p-0');
  assert.equal(segs.length, 3);
  assert.equal(segs[0].highlighted, false);
  assert.equal(segs[1].text, '23456789AB');
  assert.equal(segs[1].highlighted, true);

  const afterRemove = removeHighlightRange(ranges, ranges[0]);
  assert.equal(afterRemove.length, 0);
});

test('markdown parser extracts GFM tables, lists, paragraphs, and inline bold/italic', () => {
  const md = `Patient labs:

| Test | Value |
| --- | --- |
| Na+ | 131 |
| K+ | 5.6 |

- Bullet **one**
- Bullet *two*`;

  const blocks = parseMarkdownBlocks(md);
  assert.equal(blocks.length, 3);
  assert.equal(blocks[0].type, 'paragraph');
  assert.equal(blocks[1].type, 'table');
  if (blocks[1].type === 'table') {
    assert.deepEqual(blocks[1].headers, ['Test', 'Value']);
    assert.equal(blocks[1].rows.length, 2);
  }
  assert.equal(blocks[2].type, 'list');

  const inline = parseInlineFormatting('Value is **high** and *critical*.');
  assert.equal(inline.some((t) => t.bold && t.text === 'high'), true);
  assert.equal(inline.some((t) => t.italic && t.text === 'critical'), true);
  assert.equal(formatTime(4500), '1:15:00');
  assert.equal(formatTime(1800), '30:00');
});

test('parseInlineFormatting turns [[term]] and [[term|label]] into glossary tokens', () => {
  const tokens = parseInlineFormatting('See [[Hypertrophic cardiomyopathy]] and [[Cardiac amyloidosis|amyloid]] **now**.');
  const terms = tokens.filter((t) => t.term);
  assert.deepEqual(
    terms.map((t) => [t.term, t.text]),
    [
      ['hypertrophic cardiomyopathy', 'Hypertrophic cardiomyopathy'],
      ['cardiac amyloidosis', 'amyloid'],
    ]
  );
  assert.ok(tokens.some((t) => t.bold && t.text === 'now'));
});

test('table rows do not split on the pipe inside [[term|label]] links', () => {
  const blocks = parseMarkdownBlocks(
    '| Cause | Tell |\n| --- | --- |\n| [[Bicuspid aortic valve|Bicuspid]] | Turner syndrome |'
  );
  assert.equal(blocks[0].type, 'table');
  if (blocks[0].type === 'table') {
    assert.deepEqual(blocks[0].rows[0], ['[[Bicuspid aortic valve|Bicuspid]]', 'Turner syndrome']);
  }
});

test('ended-early exam excludes never-started blocks from computeExamSummary and computeProgressBadge', () => {
  const qs = makeMockQuestions(4, 1);
  const exam: LoadedExam = {
    exam_id: 'nbme_26',
    title: 'NBME 26',
    source: 'local',
    questions: qs,
    sections: [1],
  };
  const cfg = {
    ...createDefaultExamConfig(qs, 'all'),
    questionsPerBlock: 2,
    totalBlocks: 2,
  };
  let session = createExamSession(exam, cfg, 1000);
  session.answers[qs[0].id] = 'A'; // correct
  session.answers[qs[1].id] = 'B'; // correct
  session = completeCurrentBlock(session, false, 2000); // Block 1 completed, Block 2 not_started
  session = { ...session, phase: 'summary', completedAt: 3000 };

  const qMap = new Map(qs.map((q) => [q.id, q]));
  const summary = computeExamSummary(session, qMap);
  assert.equal(summary.totalQuestions, 2);
  assert.equal(summary.correct, 2);
  assert.equal(summary.unanswered, 0);
  assert.equal(summary.percent, 100);

  const badge = computeProgressBadge(session, qMap)!;
  assert.equal(badge.status, 'completed');
  assert.equal(badge.totalCount, 2);
  assert.equal(badge.scorePercent, 100);
});

test('computeProgressBadge preserves active block index during mid-exam review', () => {
  const qs = makeMockQuestions(4, 1);
  const exam: LoadedExam = {
    exam_id: 'nbme_26',
    title: 'NBME 26',
    source: 'local',
    questions: qs,
    sections: [1],
  };
  const cfg = {
    ...createDefaultExamConfig(qs, 'all'),
    questionsPerBlock: 2,
    totalBlocks: 2,
  };
  let session = createExamSession(exam, cfg, 1000);
  session = completeCurrentBlock(session, false, 2000);
  session = startNextBlock(session, 2500); // now on block 1 (Block 2)
  session = {
    ...session,
    phase: 'review',
    currentBlockIndex: 0,
    currentItemIndex: 0,
    midReview: { resumePhase: 'exam', blockIndex: 1, itemIndex: 0 },
  };
  const qMap = new Map(qs.map((q) => [q.id, q]));
  const badge = computeProgressBadge(session, qMap)!;
  assert.equal(badge.status, 'in_progress');
  assert.equal(badge.currentBlockIndex, 1);
});

test('mid-exam review opened from a break points the badge at the next block', () => {
  const qs = makeMockQuestions(4, 1);
  const exam: LoadedExam = { exam_id: 'nbme_26', title: 'NBME 26', source: 'local', questions: qs, sections: [1] };
  const cfg = { ...createDefaultExamConfig(qs, 'all'), questionsPerBlock: 2, totalBlocks: 2 };
  let session = createExamSession(exam, cfg, 1000);
  session = completeCurrentBlock(session, false, 2000); // break after block 1
  session = { ...session, phase: 'interim', midReview: { resumePhase: 'break', blockIndex: 0, itemIndex: 0 } };
  const badge = computeProgressBadge(session, new Map(qs.map((q) => [q.id, q])))!;
  assert.equal(badge.currentBlockIndex, 1);
});

test('glossary First Aid figures are loaded from the bank folder like question images', () => {
  const parsed = parseQuestionBankEntries([
    {
      relativePath: 'manifest.json',
      text: JSON.stringify([{ exam_id: 'nbme_31', file: 'exams/nbme_31.json', count: 1 }]),
    },
    {
      relativePath: 'exams/nbme_31.json',
      text: JSON.stringify([
        {
          id: 'nbme_31_s1_q01',
          exam_id: 'nbme_31',
          section_number: 1,
          item_number: 1,
          stem: 'Stem',
          choices: [
            { letter: 'A', text: 'A' },
            { letter: 'B', text: 'B' },
          ],
          correct_answer: 'A',
          explanation: 'Because.',
          glossary: {
            'graves disease': {
              term: 'Graves disease',
              blurb: 'TSH receptor antibodies.',
              fa_page: 346,
              fa_figure: '/images/fa/graves_disease.jpg',
            },
            scurvy: { term: 'Scurvy', blurb: 'Vitamin C.', fa_figure: 'images/fa/missing.jpg' },
            other: { term: 'Other', blurb: 'No figure.' },
          },
        },
      ]),
    },
    { relativePath: 'images/fa/graves_disease.jpg', objectUrl: 'blob:fa-graves' },
  ]);

  const q = parsed.exams[0].questions[0];
  assert.equal(q.glossary?.['graves disease'].fa_figure, 'blob:fa-graves');
  // A figure missing from the folder keeps its (cleaned) relative path, which the panel hides.
  assert.equal(q.glossary?.scurvy.fa_figure, 'images/fa/missing.jpg');
  assert.equal(q.glossary?.other.fa_figure, undefined);
  assert.equal(q.images, undefined);

  // The copy saved to the vault keeps bank-relative paths so figures can be stored with the exam.
  const raw = parsed.rawExams[0].questions[0];
  assert.equal(raw.glossary?.['graves disease'].fa_figure, 'images/fa/graves_disease.jpg');
  assert.deepEqual(questionMediaPaths(raw), ['images/fa/graves_disease.jpg', 'images/fa/missing.jpg']);
});

test('parseInlineFormatting keeps [[term]] links clickable inside bold text', () => {
  const tokens = parseInlineFormatting('The **[[pyramidal lobe]] remnant**, a *[[thyroglossal duct|duct]]* sign.');
  const term = tokens.find(t => t.term === 'pyramidal lobe');
  assert.ok(term);
  assert.equal(term.text, 'pyramidal lobe');
  assert.equal(term.bold, true);
  assert.ok(tokens.some(t => t.text === ' remnant' && t.bold && !t.term));
  const duct = tokens.find(t => t.term === 'thyroglossal duct');
  assert.equal(duct?.text, 'duct');
  assert.equal(duct?.italic, true);
  assert.ok(!tokens.some(t => t.text.includes('[[')));
});
