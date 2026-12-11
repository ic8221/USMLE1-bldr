import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_EXAM } from '../data/demoExam.ts';
import { buildAttemptSnapshot } from './analyticsEngine.ts';
import {
  buildBackupArchive,
  mergeBackupWithLocal,
  parseAndValidateBackup,
} from './backupEngine.ts';
import {
  completeCurrentBlock,
  createDefaultExamConfig,
  createExamSession,
} from './examEngine.ts';

test('buildBackupArchive and parseAndValidateBackup round-trip sessions, notes, and analytics', () => {
  let sess = createExamSession(
    DEMO_EXAM,
    createDefaultExamConfig(DEMO_EXAM.questions, 'all'),
    1000
  );
  sess = {
    ...sess,
    answers: { [DEMO_EXAM.questions[0].id]: 'C' },
    updatedAt: 2000,
  };
  const completed = completeCurrentBlock(sess, false, 3000);
  const attempt = buildAttemptSnapshot(DEMO_EXAM, completed);

  const archive = buildBackupArchive({
    sessions: [completed],
    notes: { [DEMO_EXAM.exam_id]: 'Remember K+ < 5.2 rule' },
    analyticsHistory: [attempt],
    preferences: { darkMode: true, textScale: 125, showStrikeoutButton: false },
  });

  const parsed = parseAndValidateBackup(JSON.stringify(archive));
  assert.equal(parsed.format, 'nbme_portal_backup');
  assert.equal(parsed.sessions.length, 1);
  assert.equal(parsed.analyticsHistory.length, 1);
  assert.equal(parsed.notes[DEMO_EXAM.exam_id], 'Remember K+ < 5.2 rule');
  assert.equal(parsed.preferences?.textScale, 125);
});

test('parseAndValidateBackup rejects invalid JSON and wrong format', () => {
  assert.throws(() => parseAndValidateBackup('{bad json'), /not valid JSON/i);
  assert.throws(
    () => parseAndValidateBackup(JSON.stringify({ format: 'other', version: 1 })),
    /Unrecognized backup format/i
  );
});

test('mergeBackupWithLocal keeps newer session timestamps and merges distinct attempts without loss', () => {
  const older = createExamSession(
    DEMO_EXAM,
    createDefaultExamConfig(DEMO_EXAM.questions, 'all'),
    1000
  );
  const newer = {
    ...older,
    answers: { [DEMO_EXAM.questions[0].id]: 'C' },
    updatedAt: 5000,
  };

  const incoming = buildBackupArchive({
    sessions: [{ ...older, updatedAt: 2000 }],
    notes: { nbme_26: 'Cardio pearls' },
    analyticsHistory: [buildAttemptSnapshot(DEMO_EXAM, completeCurrentBlock(newer, false, 6000))],
  });

  const merged = mergeBackupWithLocal(
    {
      sessions: [newer],
      notes: { [DEMO_EXAM.exam_id]: 'Existing note' },
      analyticsHistory: [],
    },
    incoming
  );

  // Newer local session (5000) beats older incoming session (2000)
  assert.equal(merged.mergedSessions[0].updatedAt, 5000);
  assert.equal(merged.importedSessionsCount, 0);
  // Distinct notes preserved & merged
  assert.equal(merged.mergedNotes[DEMO_EXAM.exam_id], 'Existing note');
  assert.equal(merged.mergedNotes['nbme_26'], 'Cardio pearls');
  assert.equal(merged.importedNotesCount, 1);
  // New attempt merged
  assert.equal(merged.mergedHistory.length, 1);
  assert.equal(merged.importedAttemptsCount, 1);
});
