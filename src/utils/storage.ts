import {
  CompletedAttemptRecord,
  ExamSessionState,
  UIPreferences,
} from '../types/exam';

const GUEST_SESSION_PREFIX = 'nbme_portal_session_v2_';
const GUEST_NOTES_PREFIX = 'nbme_portal_notes_v2_';
const PREFS_KEY = 'nbme_portal_ui_prefs_v2';
const GUEST_HISTORY_KEY = 'nbme_portal_analytics_history_v1';

let activeScope = 'guest';

export function setActiveStorageScope(scope: string): void {
  activeScope = scope && scope.trim().length > 0 ? scope : 'guest';
}

export function getActiveStorageScope(): string {
  return activeScope;
}

function getSessionPrefix(scope: string = activeScope): string {
  return scope === 'guest'
    ? GUEST_SESSION_PREFIX
    : `nbme_portal_u_${scope}_session_v2_`;
}

function getNotesPrefix(scope: string = activeScope): string {
  return scope === 'guest'
    ? GUEST_NOTES_PREFIX
    : `nbme_portal_u_${scope}_notes_v2_`;
}

function getHistoryKey(scope: string = activeScope): string {
  return scope === 'guest'
    ? GUEST_HISTORY_KEY
    : `nbme_portal_u_${scope}_analytics_history_v1`;
}

export function getSessionStorageKey(
  examId: string,
  scope: string = activeScope
): string {
  return `${getSessionPrefix(scope)}${examId}`;
}

export function loadExamSession(
  examId: string,
  scope: string = activeScope
): ExamSessionState | null {
  try {
    const raw = localStorage.getItem(getSessionStorageKey(examId, scope));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ExamSessionState;
    if (!parsed || !Array.isArray(parsed.blocks) || parsed.examId !== examId) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function loadAllExamSessions(
  scope: string = activeScope
): ExamSessionState[] {
  const sessions: ExamSessionState[] = [];
  const prefix = getSessionPrefix(scope);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(prefix)) continue;
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as ExamSessionState;
      if (
        parsed &&
        Array.isArray(parsed.blocks) &&
        typeof parsed.examId === 'string'
      ) {
        sessions.push(parsed);
      }
    }
  } catch {
    // ignore storage access issues
  }
  return sessions;
}

export function saveExamSession(
  session: ExamSessionState,
  scope: string = activeScope,
  preserveUpdatedAt = false
): void {
  try {
    localStorage.setItem(
      getSessionStorageKey(session.examId, scope),
      JSON.stringify({
        ...session,
        updatedAt: preserveUpdatedAt ? session.updatedAt : Date.now(),
      })
    );
  } catch {
    // Storage quota exceeded or unavailable
  }
}

export function clearExamSession(
  examId: string,
  scope: string = activeScope
): void {
  try {
    localStorage.removeItem(getSessionStorageKey(examId, scope));
  } catch {
    // ignore
  }
}

export function loadExamNotes(
  examId: string,
  scope: string = activeScope
): string {
  try {
    return localStorage.getItem(`${getNotesPrefix(scope)}${examId}`) ?? '';
  } catch {
    return '';
  }
}

export function loadAllExamNotes(
  scope: string = activeScope
): Record<string, string> {
  const notes: Record<string, string> = {};
  const prefix = getNotesPrefix(scope);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(prefix)) continue;
      const examId = key.slice(prefix.length);
      const val = localStorage.getItem(key);
      if (examId && typeof val === 'string' && val.length > 0) {
        notes[examId] = val;
      }
    }
  } catch {
    // ignore
  }
  return notes;
}

export function saveExamNotes(
  examId: string,
  notes: string,
  scope: string = activeScope
): void {
  try {
    localStorage.setItem(`${getNotesPrefix(scope)}${examId}`, notes);
  } catch {
    // ignore
  }
}

export function loadUIPreferences(): UIPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) {
      return { darkMode: false, textScale: 100, showStrikeoutButton: true };
    }
    const parsed = JSON.parse(raw) as Partial<UIPreferences>;
    const validScale =
      typeof parsed.textScale === 'number' &&
      parsed.textScale >= 100 &&
      parsed.textScale <= 200
        ? parsed.textScale
        : 100;
    return {
      darkMode: Boolean(parsed.darkMode),
      textScale: validScale,
      showStrikeoutButton:
        typeof parsed.showStrikeoutButton === 'boolean'
          ? parsed.showStrikeoutButton
          : true,
    };
  } catch {
    return { darkMode: false, textScale: 100, showStrikeoutButton: true };
  }
}

export function saveUIPreferences(prefs: UIPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function loadAnalyticsHistory(
  scope: string = activeScope
): CompletedAttemptRecord[] {
  try {
    const raw = localStorage.getItem(getHistoryKey(scope));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CompletedAttemptRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function replaceAnalyticsHistory(
  records: CompletedAttemptRecord[],
  scope: string = activeScope
): void {
  try {
    const trimmed =
      records.length > 100 ? records.slice(records.length - 100) : records;
    localStorage.setItem(getHistoryKey(scope), JSON.stringify(trimmed));
  } catch {
    // ignore
  }
}

export function upsertAnalyticsAttempt(
  record: CompletedAttemptRecord,
  scope: string = activeScope
): void {
  try {
    const existing = loadAnalyticsHistory(scope);
    const idx = existing.findIndex((r) => r.attemptId === record.attemptId);
    let next: CompletedAttemptRecord[];
    if (idx >= 0) {
      next = existing.map((r, i) => (i === idx ? record : r));
    } else {
      next = [...existing, record];
    }
    // Keep up to 100 recent attempts so localStorage stays lean
    if (next.length > 100) {
      next = next.slice(next.length - 100);
    }
    localStorage.setItem(getHistoryKey(scope), JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function clearAnalyticsHistory(scope: string = activeScope): void {
  try {
    localStorage.removeItem(getHistoryKey(scope));
  } catch {
    // ignore
  }
}
