import { LoadedExam, Question } from '../types/exam';

export const ISSUE_REPO = 'ic8221/usmle1-bldr';

export const ISSUE_KINDS = [
  'Image missing, wrong, or cropped badly',
  'Stem or answer choices garbled / incomplete',
  'Answer key looks wrong',
  'Explanation does not match the question',
  'Tags, AnKing cards, or video link are off',
  'Other',
] as const;

export function isSafeExternalUrl(url?: string | null): url is string {
  return Boolean(url && /^https?:\/\//i.test(url.trim()));
}

/**
 * Prefilled GitHub "new issue" link for a question that converted badly from
 * the PDFs (image, stem, key, explanation, tags). Opens in a new tab; the
 * reporter only adds a sentence and submits.
 */
export function buildIssueUrl(
  exam: LoadedExam,
  q: Question,
  opts: {
    kind?: string;
    userAnswer?: string;
    location?: string;
    includeKey?: boolean;
  } = {}
): string {
  const kind = opts.kind ?? 'Other';
  const title = `[${q.id}] ${kind}`;
  const stem = q.stem.replace(/\s+/g, ' ').slice(0, 400);
  const answerLine = opts.includeKey
    ? `Key in JSON: ${q.correct_answer}${opts.userAnswer ? ` · I picked: ${opts.userAnswer}` : ''}`
    : opts.userAnswer
    ? `I picked: ${opts.userAnswer}`
    : '';
  const lines = [
    `**Question:** \`${q.id}\` (${exam.title}, section ${q.section_number}, item ${q.item_number}${q.page ? `, PDF page ${q.page}` : ''})`,
    opts.location ? `**Where in the app:** ${opts.location}` : '',
    `**Problem type:** ${kind}`,
    '',
    '**What looks wrong (describe):**',
    '',
    '',
    '---',
    answerLine,
    `Images: ${
      (q.images ?? [])
        .map((i) => (i.file.startsWith('blob:') || i.file.startsWith('data:') ? i.label || 'image' : i.file))
        .join('; ') || 'none'
    }`,
    `Stem starts: "${stem}${q.stem.length > 400 ? '…' : ''}"`,
    q.tags?.topic ? `Tags: ${q.tags.system ?? ''} · ${q.tags.discipline ?? ''} · ${q.tags.topic}` : '',
  ].filter((l, i, arr) => l !== '' || arr[i - 1] !== '');
  const params = new URLSearchParams({
    title,
    body: lines.join('\n'),
    labels: 'question-issue',
  });
  return `https://github.com/${ISSUE_REPO}/issues/new?${params.toString()}`;
}

/** Copies text to the clipboard, with a fallback for non-secure contexts. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the textarea fallback
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
