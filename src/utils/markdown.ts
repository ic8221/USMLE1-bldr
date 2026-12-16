export type MarkdownBlock =
  | { type: 'paragraph'; id: string; text: string }
  | { type: 'heading'; id: string; level: number; text: string }
  | { type: 'list'; id: string; ordered: boolean; items: string[] }
  | {
      type: 'table';
      id: string;
      headers: string[];
      rows: string[][];
    };

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|') && !trimmed.includes('-')) return false;
  const cells = splitTableRow(trimmed);
  if (cells.length === 0) return false;
  return cells.every((cell) => /^:?-{2,}:?$/.test(cell.trim()));
}

function splitTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
  // Split on '|' but not inside [[glossary term|label]] links.
  const cells: string[] = [];
  let current = '';
  let depth = 0;
  for (let i = 0; i < trimmed.length; i++) {
    const two = trimmed.slice(i, i + 2);
    if (two === '[[') {
      depth++;
      current += two;
      i++;
      continue;
    }
    if (two === ']]' && depth > 0) {
      depth--;
      current += two;
      i++;
      continue;
    }
    if (trimmed[i] === '|' && depth === 0) {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += trimmed[i];
  }
  cells.push(current.trim());
  return cells;
}

/**
 * Safely parses Markdown into structured blocks (paragraphs, headings, lists, and GFM tables).
 * No raw HTML is ever injected.
 */
export function parseMarkdownBlocks(input: string): MarkdownBlock[] {
  const lines = input.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;
  let blockCounter = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed === '') {
      i++;
      continue;
    }

    // Check for GFM Table: current line has pipes and next line is separator
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim() !== '' && lines[i].includes('|')) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      blocks.push({
        type: 'table',
        id: `tbl-${blockCounter++}`,
        headers,
        rows,
      });
      continue;
    }

    // Check for heading
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        id: `hd-${blockCounter++}`,
        level: headingMatch[1].length,
        text: headingMatch[2],
      });
      i++;
      continue;
    }

    // Check for unordered list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      blocks.push({
        type: 'list',
        id: `ul-${blockCounter++}`,
        ordered: false,
        items,
      });
      continue;
    }

    // Check for ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push({
        type: 'list',
        id: `ol-${blockCounter++}`,
        ordered: true,
        items,
      });
      continue;
    }

    // Accumulate paragraph lines until blank line or block start
    const paraLines: string[] = [trimmed];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !(
        lines[i].trim().includes('|') &&
        i + 1 < lines.length &&
        isTableSeparatorLine(lines[i + 1])
      ) &&
      !/^(#{1,4})\s+/.test(lines[i].trim()) &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }

    blocks.push({
      type: 'paragraph',
      id: `p-${blockCounter++}`,
      text: paraLines.join(' '),
    });
  }

  return blocks;
}

export interface InlineToken {
  text: string;
  bold?: boolean;
  italic?: boolean;
  /** Glossary key (lower-case) when the token came from a [[term]] or [[term|label]] link. */
  term?: string;
}

/** Normalizes a glossary term to the key used in glossary maps. */
export function glossaryKey(term: string): string {
  return term.trim().toLowerCase();
}

/** Replaces [[term|label]] / [[term]] links with their display text. */
export function stripGlossaryLinks(text: string): string {
  return text.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, term: string, label?: string) =>
    (label ?? term).trim()
  );
}

/** Splits bold/italic text so [[term]] links inside it stay clickable and keep the style. */
function withGlossaryLinks(text: string, style: { bold?: boolean; italic?: boolean }): InlineToken[] {
  const out: InlineToken[] = [];
  const re = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), ...style });
    out.push({ text: (m[2] ?? m[1]).trim(), term: glossaryKey(m[1]), ...style });
    last = re.lastIndex;
  }
  if (last < text.length) out.push({ text: text.slice(last), ...style });
  return out.length > 0 ? out : [{ text, ...style }];
}

/**
 * Parses simple inline **bold**, *italic* and [[glossary term|label]] formatting safely into tokens.
 */
export function parseInlineFormatting(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const regex = /(\[\[[^\]]+\]\]|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ text: text.slice(lastIndex, match.index) });
    }
    const raw = match[0];
    if (raw.startsWith('[[') && raw.endsWith(']]')) {
      const inner = raw.slice(2, -2);
      const pipe = inner.indexOf('|');
      const term = pipe >= 0 ? inner.slice(0, pipe) : inner;
      const label = pipe >= 0 ? inner.slice(pipe + 1) : inner;
      tokens.push({ text: label.trim(), term: glossaryKey(term) });
    } else if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push(...withGlossaryLinks(raw.slice(2, -2), { bold: true }));
    } else if (raw.startsWith('*') && raw.endsWith('*')) {
      tokens.push(...withGlossaryLinks(raw.slice(1, -1), { italic: true }));
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({ text: text.slice(lastIndex) });
  }

  return tokens.length > 0 ? tokens : [{ text }];
}
