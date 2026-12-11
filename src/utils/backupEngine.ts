import {
  CompletedAttemptRecord,
  ExamSessionState,
  UIPreferences,
} from '../types/exam';

export const BACKUP_FORMAT_VERSION = 1;

export interface PortalBackupArchive {
  format: 'nbme_portal_backup';
  version: number;
  exportedAt: string;
  sessions: ExamSessionState[];
  notes: Record<string, string>;
  analyticsHistory: CompletedAttemptRecord[];
  preferences?: UIPreferences;
}

export interface BackupMergeResult {
  mergedSessions: ExamSessionState[];
  mergedNotes: Record<string, string>;
  mergedHistory: CompletedAttemptRecord[];
  importedSessionsCount: number;
  importedNotesCount: number;
  importedAttemptsCount: number;
}

export function buildBackupArchive(params: {
  sessions: ExamSessionState[];
  notes: Record<string, string>;
  analyticsHistory: CompletedAttemptRecord[];
  preferences?: UIPreferences;
  now?: Date;
}): PortalBackupArchive {
  return {
    format: 'nbme_portal_backup',
    version: BACKUP_FORMAT_VERSION,
    exportedAt: (params.now ?? new Date()).toISOString(),
    sessions: params.sessions,
    notes: params.notes,
    analyticsHistory: params.analyticsHistory,
    preferences: params.preferences,
  };
}

export function parseAndValidateBackup(rawJson: string): PortalBackupArchive {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Backup file must be a JSON object.');
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.format !== 'nbme_portal_backup') {
    throw new Error(
      'Unrecognized backup format. Please select an exported NBME Portal backup JSON file.'
    );
  }

  if (typeof obj.version !== 'number' || obj.version > BACKUP_FORMAT_VERSION) {
    throw new Error(
      `Unsupported backup version (${String(obj.version)}).`
    );
  }

  const rawSessions = Array.isArray(obj.sessions) ? obj.sessions : [];
  const validSessions: ExamSessionState[] = [];
  for (const item of rawSessions) {
    if (
      item &&
      typeof item === 'object' &&
      typeof (item as ExamSessionState).examId === 'string' &&
      Array.isArray((item as ExamSessionState).blocks) &&
      typeof (item as ExamSessionState).startedAt === 'number'
    ) {
      validSessions.push(item as ExamSessionState);
    }
  }

  const validNotes: Record<string, string> = {};
  if (obj.notes && typeof obj.notes === 'object' && !Array.isArray(obj.notes)) {
    for (const [k, v] of Object.entries(obj.notes as Record<string, unknown>)) {
      if (typeof k === 'string' && typeof v === 'string') {
        validNotes[k] = v.slice(0, 50000);
      }
    }
  }

  const rawHistory = Array.isArray(obj.analyticsHistory)
    ? obj.analyticsHistory
    : [];
  const validHistory: CompletedAttemptRecord[] = [];
  for (const att of rawHistory) {
    if (
      att &&
      typeof att === 'object' &&
      typeof (att as CompletedAttemptRecord).attemptId === 'string' &&
      typeof (att as CompletedAttemptRecord).examId === 'string' &&
      Array.isArray((att as CompletedAttemptRecord).items) &&
      Array.isArray((att as CompletedAttemptRecord).blocks)
    ) {
      validHistory.push(att as CompletedAttemptRecord);
    }
  }

  let preferences: UIPreferences | undefined;
  if (
    obj.preferences &&
    typeof obj.preferences === 'object' &&
    !Array.isArray(obj.preferences)
  ) {
    const p = obj.preferences as Partial<UIPreferences>;
    preferences = {
      darkMode: Boolean(p.darkMode),
      textScale:
        typeof p.textScale === 'number' &&
        p.textScale >= 100 &&
        p.textScale <= 200
          ? p.textScale
          : 100,
      showStrikeoutButton:
        typeof p.showStrikeoutButton === 'boolean'
          ? p.showStrikeoutButton
          : true,
    };
  }

  return {
    format: 'nbme_portal_backup',
    version: obj.version,
    exportedAt:
      typeof obj.exportedAt === 'string'
        ? obj.exportedAt
        : new Date().toISOString(),
    sessions: validSessions,
    notes: validNotes,
    analyticsHistory: validHistory,
    preferences,
  };
}

/**
 * Merges imported backup data with existing local data safely (newer timestamp wins
 * per exam session and per attempt; non-empty notes are preserved without clobbering).
 */
export function mergeBackupWithLocal(
  existing: {
    sessions: ExamSessionState[];
    notes: Record<string, string>;
    analyticsHistory: CompletedAttemptRecord[];
  },
  incoming: PortalBackupArchive
): BackupMergeResult {
  const sessionMap = new Map<string, ExamSessionState>();
  for (const s of existing.sessions) {
    sessionMap.set(s.examId, s);
  }
  let importedSessionsCount = 0;
  for (const inc of incoming.sessions) {
    const curr = sessionMap.get(inc.examId);
    if (!curr || inc.updatedAt >= curr.updatedAt) {
      sessionMap.set(inc.examId, inc);
      importedSessionsCount++;
    }
  }

  const mergedNotes: Record<string, string> = { ...existing.notes };
  let importedNotesCount = 0;
  for (const [examId, noteText] of Object.entries(incoming.notes)) {
    if (noteText.trim().length > 0 && noteText !== mergedNotes[examId]) {
      mergedNotes[examId] = noteText;
      importedNotesCount++;
    }
  }

  const attemptMap = new Map<string, CompletedAttemptRecord>();
  for (const att of existing.analyticsHistory) {
    attemptMap.set(att.attemptId, att);
  }
  let importedAttemptsCount = 0;
  for (const incAtt of incoming.analyticsHistory) {
    const curr = attemptMap.get(incAtt.attemptId);
    if (!curr || incAtt.updatedAt >= curr.updatedAt) {
      attemptMap.set(incAtt.attemptId, incAtt);
      importedAttemptsCount++;
    }
  }

  return {
    mergedSessions: Array.from(sessionMap.values()),
    mergedNotes,
    mergedHistory: Array.from(attemptMap.values()).sort(
      (a, b) => a.startedAt - b.startedAt
    ),
    importedSessionsCount,
    importedNotesCount,
    importedAttemptsCount,
  };
}
