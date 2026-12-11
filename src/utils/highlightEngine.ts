import { HighlightRange } from '../types/exam';

export interface TextSegment {
  text: string;
  highlighted: boolean;
  range?: HighlightRange;
}

/**
 * Adds a new highlight range for a given blockId, merging overlapping or touching ranges.
 */
export function addHighlightRange(
  existing: HighlightRange[],
  incoming: HighlightRange
): HighlightRange[] {
  const start = Math.min(incoming.start, incoming.end);
  const end = Math.max(incoming.start, incoming.end);
  if (end <= start) return existing;

  const others = existing.filter((r) => r.blockId !== incoming.blockId);
  const sameBlock = existing
    .filter((r) => r.blockId === incoming.blockId)
    .concat([{ blockId: incoming.blockId, start, end }])
    .sort((a, b) => a.start - b.start);

  const merged: HighlightRange[] = [];
  for (const r of sameBlock) {
    const prev = merged[merged.length - 1];
    if (prev && r.start <= prev.end) {
      prev.end = Math.max(prev.end, r.end);
    } else {
      merged.push({ ...r });
    }
  }

  return [...others, ...merged];
}

/**
 * Removes a specific highlight range when the user clicks an existing highlight.
 */
export function removeHighlightRange(
  existing: HighlightRange[],
  target: HighlightRange
): HighlightRange[] {
  return existing.filter(
    (r) =>
      !(
        r.blockId === target.blockId &&
        r.start === target.start &&
        r.end === target.end
      )
  );
}

/**
 * Splits a block's plain text into highlighted and non-highlighted segments.
 */
export function segmentTextWithHighlights(
  text: string,
  ranges: HighlightRange[],
  blockId: string
): TextSegment[] {
  const blockRanges = ranges
    .filter((r) => r.blockId === blockId)
    .map((r) => ({
      blockId: r.blockId,
      start: Math.max(0, Math.min(r.start, text.length)),
      end: Math.max(0, Math.min(r.end, text.length)),
    }))
    .filter((r) => r.end > r.start)
    .sort((a, b) => a.start - b.start);

  if (blockRanges.length === 0) {
    return [{ text, highlighted: false }];
  }

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const r of blockRanges) {
    if (r.start > cursor) {
      segments.push({ text: text.slice(cursor, r.start), highlighted: false });
    }
    const segStart = Math.max(cursor, r.start);
    if (r.end > segStart) {
      segments.push({
        text: text.slice(segStart, r.end),
        highlighted: true,
        range: r,
      });
      cursor = r.end;
    }
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), highlighted: false });
  }

  return segments;
}
