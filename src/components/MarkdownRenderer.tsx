import React, { useCallback } from 'react';
import { HighlightRange } from '../types/exam';
import {
  addHighlightRange,
  removeHighlightRange,
  segmentTextWithHighlights,
} from '../utils/highlightEngine';
import {
  InlineToken,
  normalizeNotation,
  parseInlineFormatting,
  parseMarkdownBlocks,
} from '../utils/markdown';

interface MarkdownRendererProps {
  content: string;
  enableHighlighting?: boolean;
  highlights?: HighlightRange[];
  onHighlightsChange?: (next: HighlightRange[]) => void;
  className?: string;
  /** Renders a [[glossary term|label]] link; without it the label shows as plain text. */
  renderTerm?: (termKey: string, label: string, reactKey: string) => React.ReactNode;
}

/** Applies a token's sub/superscript, bold and italic styling around its content. */
function styleToken(tok: InlineToken, key: React.Key, content: React.ReactNode): React.ReactNode {
  let node = content;
  if (tok.script === 'sub') node = <sub>{node}</sub>;
  else if (tok.script === 'sup') node = <sup>{node}</sup>;
  if (tok.bold) {
    return (
      <strong key={key} className={`font-semibold ${tok.italic ? 'italic' : ''}`}>
        {node}
      </strong>
    );
  }
  if (tok.italic) {
    return (
      <em key={key} className="italic">
        {node}
      </em>
    );
  }
  return <React.Fragment key={key}>{node}</React.Fragment>;
}

/**
 * One line of formatted text (answer choices, table cells) without block parsing.
 *
 * Browser extensions such as AMBOSS, and page translators, split and replace the text nodes React
 * created. React then updates nodes that are no longer on the page and the old text stays behind.
 * Keying an element by its text makes React swap the whole element instead, extension nodes included.
 */
export const InlineText: React.FC<{ text: string }> = ({ text }) => (
  <span key={text}>
    {parseInlineFormatting(normalizeNotation(text)).map((tok, idx) =>
      styleToken(tok, idx, tok.text)
    )}
  </span>
);

/**
 * Character offset of (node, offset) within a container, measured on its text so that wrapper
 * elements added by browser extensions do not shift it.
 */
function getCharacterOffsetWithin(
  container: HTMLElement,
  targetNode: Node,
  targetOffset: number
): number | null {
  if (!container.contains(targetNode)) return null;
  const range = document.createRange();
  range.selectNodeContents(container);
  range.setEnd(targetNode, targetOffset);
  return range.toString().length;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  enableHighlighting = false,
  highlights = [],
  onHighlightsChange,
  className = '',
  renderTerm,
}) => {
  const blocks = parseMarkdownBlocks(content);

  const handleRemoveHighlight = useCallback(
    (range: HighlightRange, e: React.MouseEvent) => {
      if (!enableHighlighting || !onHighlightsChange) return;
      e.stopPropagation();
      onHighlightsChange(removeHighlightRange(highlights, range));
    },
    [enableHighlighting, highlights, onHighlightsChange]
  );

  const handleMouseUp = useCallback(() => {
    if (!enableHighlighting || !onHighlightsChange) return;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
      return;
    }

    const domRange = selection.getRangeAt(0);
    const startEl =
      domRange.startContainer.nodeType === Node.ELEMENT_NODE
        ? (domRange.startContainer as HTMLElement)
        : domRange.startContainer.parentElement;
    const endEl =
      domRange.endContainer.nodeType === Node.ELEMENT_NODE
        ? (domRange.endContainer as HTMLElement)
        : domRange.endContainer.parentElement;

    const startBlockEl = startEl?.closest<HTMLElement>('[data-hl-block]');
    const endBlockEl = endEl?.closest<HTMLElement>('[data-hl-block]');

    if (!startBlockEl || !endBlockEl) {
      return;
    }

    // Single-block selection (most common)
    if (startBlockEl === endBlockEl) {
      const blockId = startBlockEl.dataset.hlBlock!;
      const startOff = getCharacterOffsetWithin(
        startBlockEl,
        domRange.startContainer,
        domRange.startOffset
      );
      const endOff = getCharacterOffsetWithin(
        startBlockEl,
        domRange.endContainer,
        domRange.endOffset
      );

      if (startOff !== null && endOff !== null && endOff > startOff) {
        const next = addHighlightRange(highlights, {
          blockId,
          start: startOff,
          end: endOff,
        });
        onHighlightsChange(next);
        selection.removeAllRanges();
      }
      return;
    }

    // Multi-block selection: highlight from startOff to end of first block, and 0 to endOff in last block
    const startBlockId = startBlockEl.dataset.hlBlock!;
    const endBlockId = endBlockEl.dataset.hlBlock!;
    const startOff = getCharacterOffsetWithin(
      startBlockEl,
      domRange.startContainer,
      domRange.startOffset
    );
    const endOff = getCharacterOffsetWithin(
      endBlockEl,
      domRange.endContainer,
      domRange.endOffset
    );
    const startLen = startBlockEl.textContent?.length ?? 0;

    let next = highlights;
    if (startOff !== null && startLen > startOff) {
      next = addHighlightRange(next, {
        blockId: startBlockId,
        start: startOff,
        end: startLen,
      });
    }
    if (endOff !== null && endOff > 0) {
      next = addHighlightRange(next, {
        blockId: endBlockId,
        start: 0,
        end: endOff,
      });
    }
    if (next !== highlights) {
      onHighlightsChange(next);
      selection.removeAllRanges();
    }
  }, [enableHighlighting, highlights, onHighlightsChange]);

  // Remounts a highlightable block when its highlights change; see InlineText for why.
  const highlightKey = (blockId: string) =>
    `${blockId}|${highlights
      .filter((r) => r.blockId === blockId)
      .map((r) => `${r.start}-${r.end}`)
      .join(',')}`;

  const renderTextWithFormattingAndHighlights = (
    rawText: string,
    blockId: string
  ) => {
    const tokens = parseInlineFormatting(rawText);

    if (!enableHighlighting) {
      return tokens.map((tok, idx) =>
        styleToken(
          tok,
          idx,
          tok.term && renderTerm
            ? renderTerm(tok.term, tok.text, `${blockId}-t${idx}`)
            : tok.text
        )
      );
    }

    // Flatten formatted tokens while tracking character offsets so highlight ranges align 1:1 with DOM textContent
    let cursor = 0;
    return tokens.map((tok, tokIdx) => {
      const tokStart = cursor;
      const tokEnd = cursor + tok.text.length;
      cursor = tokEnd;

      const localRanges: HighlightRange[] = highlights
        .filter(
          (r) =>
            r.blockId === blockId && r.end > tokStart && r.start < tokEnd
        )
        .map((r) => ({
          blockId: r.blockId,
          start: Math.max(0, r.start - tokStart),
          end: Math.min(tok.text.length, r.end - tokStart),
        }));

      const originalMap = new Map<string, HighlightRange>();
      for (const r of highlights) {
        if (r.blockId === blockId && r.end > tokStart && r.start < tokEnd) {
          const k = `${Math.max(0, r.start - tokStart)}-${Math.min(
            tok.text.length,
            r.end - tokStart
          )}`;
          originalMap.set(k, r);
        }
      }

      const segments = segmentTextWithHighlights(tok.text, localRanges, blockId);
      const renderedSegments = segments.map((seg, segIdx) => {
        if (seg.highlighted && seg.range) {
          const origRange =
            originalMap.get(`${seg.range.start}-${seg.range.end}`) ?? {
              blockId,
              start: seg.range.start + tokStart,
              end: seg.range.end + tokStart,
            };
          return (
            <mark
              key={segIdx}
              className="nbme-highlight"
              title="Click to remove highlight"
              onClick={(e) => handleRemoveHighlight(origRange, e)}
            >
              {seg.text}
            </mark>
          );
        }
        return <React.Fragment key={segIdx}>{seg.text}</React.Fragment>;
      });

      return styleToken(
        tok,
        tokIdx,
        tok.term && renderTerm
          ? renderTerm(tok.term, tok.text, `${blockId}-t${tokIdx}`)
          : renderedSegments
      );
    });
  };

  return (
    <div
      key={content}
      onMouseUp={enableHighlighting ? handleMouseUp : undefined}
      className={`space-y-4 leading-relaxed ${className}`}
    >
      {blocks.map((block) => {
        if (block.type === 'paragraph') {
          return (
            <p
              key={highlightKey(block.id)}
              data-hl-block={enableHighlighting ? block.id : undefined}
              className="text-slate-900 dark:text-slate-100"
            >
              {renderTextWithFormattingAndHighlights(block.text, block.id)}
            </p>
          );
        }

        if (block.type === 'heading') {
          return (
            <h4
              key={highlightKey(block.id)}
              data-hl-block={enableHighlighting ? block.id : undefined}
              className="font-semibold text-slate-900 dark:text-slate-50 pt-1"
            >
              {renderTextWithFormattingAndHighlights(block.text, block.id)}
            </h4>
          );
        }

        if (block.type === 'list') {
          const ListTag = block.ordered ? 'ol' : 'ul';
          return (
            <ListTag
              key={block.id}
              className={`space-y-1.5 pl-6 text-slate-900 dark:text-slate-100 ${
                block.ordered ? 'list-decimal' : 'list-disc'
              }`}
            >
              {block.items.map((item, idx) => {
                const itemId = `${block.id}-i${idx}`;
                return (
                  <li
                    key={highlightKey(itemId)}
                    data-hl-block={enableHighlighting ? itemId : undefined}
                  >
                    {renderTextWithFormattingAndHighlights(item, itemId)}
                  </li>
                );
              })}
            </ListTag>
          );
        }

        if (block.type === 'table') {
          return (
            <div
              key={block.id}
              className="my-4 overflow-x-auto border border-slate-300 dark:border-slate-700 rounded-sm bg-white dark:bg-slate-900/70"
            >
              <table className="w-full border-collapse text-left tabular-nums text-[0.92em]">
                {block.headers.some((header) => header !== '') && (
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700">
                    {block.headers.map((header, hIdx) => {
                      const cellId = `${block.id}-h${hIdx}`;
                      return (
                        <th
                          key={highlightKey(cellId)}
                          data-hl-block={enableHighlighting ? cellId : undefined}
                          className="px-3.5 py-2 font-semibold text-slate-800 dark:text-slate-100 border-r last:border-r-0 border-slate-200 dark:border-slate-700"
                        >
                          {renderTextWithFormattingAndHighlights(header, cellId)}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                )}
                <tbody>
                  {block.rows.map((row, rIdx) => (
                    <tr
                      key={`${block.id}-r${rIdx}`}
                      className="border-b last:border-b-0 border-slate-200 dark:border-slate-800 odd:bg-white even:bg-slate-50/70 dark:odd:bg-slate-900/40 dark:even:bg-slate-800/30"
                    >
                      {row.map((cell, cIdx) => {
                        const cellId = `${block.id}-r${rIdx}-c${cIdx}`;
                        return (
                          <td
                            key={highlightKey(cellId)}
                            data-hl-block={enableHighlighting ? cellId : undefined}
                            className="px-3.5 py-2 text-slate-800 dark:text-slate-200 border-r last:border-r-0 border-slate-200 dark:border-slate-800"
                          >
                            {renderTextWithFormattingAndHighlights(cell, cellId)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        return null;
      })}
    </div>
  );
};
