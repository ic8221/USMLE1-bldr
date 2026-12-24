import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { GlossaryEntry, Question, QuestionImage } from '../types/exam';
import { ImageLightbox } from './ImageLightbox';
import { InlineText, MarkdownRenderer } from './MarkdownRenderer';
import { choiceLabel, glossaryKey } from '../utils/markdown';

interface ExplanationPanelProps {
  question: Question;
  /** The letter the student picked, if any. */
  currentAnswer?: string;
}

interface OpenTerm {
  key: string;
  label: string;
  entry?: GlossaryEntry;
  top: number;
  left: number;
}

const POPOVER_WIDTH = 320;

/** A glossary figure is shown only once the bank file has been resolved to a loadable URL. */
function loadableFigure(entry: GlossaryEntry | undefined): string | undefined {
  const src = entry?.fa_figure;
  if (!src) return undefined;
  return /^(blob:|data:|https?:|\/)/.test(src) ? src : undefined;
}

/**
 * Layered explanation: bottom line, stem clues, one line per wrong choice (the student's own
 * pick first), an optional high-yield table, and a collapsed "Go deeper" section. Glossary
 * terms written as [[term]] open a short blurb when clicked. Questions without
 * `explanation_v2` fall back to the original explanation text.
 */
export const ExplanationPanel: React.FC<ExplanationPanelProps> = ({ question, currentAnswer }) => {
  const v2 = question.explanation_v2;
  // Keys are matched case- and space-insensitively, the same way the parser normalizes [[Term]].
  const glossary = useMemo(() => {
    const map: Record<string, GlossaryEntry> = {};
    for (const [k, entry] of Object.entries(question.glossary ?? {})) {
      if (entry) map[glossaryKey(k)] = entry;
    }
    return map;
  }, [question.glossary]);
  const [openTerm, setOpenTerm] = useState<OpenTerm | null>(null);
  const [figure, setFigure] = useState<QuestionImage | null>(null);
  const closeFigure = useCallback(() => setFigure(null), []);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const closeTerm = useCallback(() => setOpenTerm(null), []);

  useEffect(() => {
    if (!openTerm) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeTerm();
    };
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (popoverRef.current?.contains(target)) return;
      if (target?.closest('[data-glossary-term]')) return;
      closeTerm();
    };
    // The blurb is fixed-position, so close it rather than let it drift when the page scrolls.
    const onScroll = () => closeTerm();
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [openTerm, closeTerm]);

  // Close the blurb when moving to another question.
  useEffect(() => {
    setOpenTerm(null);
  }, [question.id]);

  const renderTerm = useCallback(
    (termKey: string, label: string, reactKey: string) => {
      const entry = glossary[termKey];
      if (!entry) {
        return <React.Fragment key={reactKey}>{label}</React.Fragment>;
      }
      return (
        <button
          key={reactKey}
          type="button"
          data-glossary-term={termKey}
          aria-haspopup="dialog"
          aria-expanded={openTerm?.key === termKey}
          onClick={(e) => {
            if (openTerm?.key === termKey) {
              closeTerm();
              return;
            }
            const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
            const left = Math.max(
              8,
              Math.min(rect.left, window.innerWidth - POPOVER_WIDTH - 8)
            );
            setOpenTerm({ key: termKey, label, entry, top: rect.bottom + 6, left });
          }}
          className="inline p-0 m-0 bg-transparent border-0 font-[inherit] text-[inherit] text-left underline decoration-dotted decoration-[#1a73b8] underline-offset-[3px] hover:text-[#1a73b8] dark:hover:text-sky-300 cursor-help"
        >
          {label}
        </button>
      );
    },
    [glossary, openTerm, closeTerm]
  );

  if (!v2) {
    return (
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Explanation</h3>
        <MarkdownRenderer content={question.explanation} renderTerm={renderTerm} />
      </div>
    );
  }

  const wrongLetters = question.choices
    .map((c) => c.letter)
    .filter((l) => l !== question.correct_answer && v2.why_not[l]);
  const pickedWrong =
    currentAnswer && currentAnswer !== question.correct_answer && v2.why_not[currentAnswer]
      ? currentAnswer
      : undefined;
  const orderedWrong = pickedWrong
    ? [pickedWrong, ...wrongLetters.filter((l) => l !== pickedWrong)]
    : wrongLetters;
  const choiceText = (letter: string) =>
    choiceLabel(question, letter);

  return (
    <div className="space-y-5" data-testid="explanation-v2">
      {/* 1. Bottom line */}
      <div className="px-4 py-3 rounded-[2px] border-l-4 border-[#1c4872] dark:border-sky-400 bg-[#eef5fa] dark:bg-[#132338]">
        <h3 className="text-xs font-bold tracking-wide uppercase text-[#1c4872] dark:text-sky-300 mb-1">
          Bottom line
        </h3>
        <MarkdownRenderer content={v2.bottom_line} renderTerm={renderTerm} />
      </div>

      {/* 2. Clues */}
      {v2.clues.length > 0 && (
        <div className="space-y-1.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Clues in the stem
          </h3>
          <MarkdownRenderer
            content={v2.clues.map((c) => `- ${c}`).join('\n')}
            renderTerm={renderTerm}
          />
        </div>
      )}

      {/* 3. Why not the others */}
      {orderedWrong.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Why not the others
          </h3>
          <ul className="space-y-2">
            {orderedWrong.map((letter) => {
              const isPicked = letter === pickedWrong;
              return (
                <li
                  key={letter}
                  data-testid={`why-not-${letter}`}
                  className={`px-3 py-2 rounded-[2px] border ${
                    isPicked
                      ? 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-0.5">
                    {letter}. <InlineText text={choiceText(letter)} />
                    {isPicked && (
                      <span className="ml-2 text-red-700 dark:text-red-400">Your answer</span>
                    )}
                  </div>
                  <MarkdownRenderer content={v2.why_not[letter]} renderTerm={renderTerm} />
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* 4. High-yield table */}
      {v2.table && (
        <div className="space-y-1.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">High-yield comparison</h3>
          <MarkdownRenderer content={v2.table} renderTerm={renderTerm} />
        </div>
      )}

      {/* 5. Go deeper + next ask (collapsed) */}
      {(v2.deeper || (v2.next_ask && v2.next_ask.length > 0)) && (
        <details className="group rounded-[2px] border border-slate-200 dark:border-slate-800">
          <summary className="flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-slate-900 dark:text-white cursor-pointer select-none list-none">
            <ChevronRight
              className="w-4 h-4 transition-transform group-open:rotate-90"
              aria-hidden="true"
            />
            Go deeper{v2.next_ask && v2.next_ask.length > 0 ? ' and how else NBME asks it' : ''}
          </summary>
          <div className="px-4 pb-3 space-y-3">
            {v2.deeper && <MarkdownRenderer content={v2.deeper} renderTerm={renderTerm} />}
            {v2.next_ask && v2.next_ask.length > 0 && (
              <div className="space-y-1">
                <h4 className="text-xs font-bold tracking-wide uppercase text-slate-500 dark:text-slate-400">
                  Next ask
                </h4>
                <MarkdownRenderer
                  content={v2.next_ask.map((n) => `- ${n}`).join('\n')}
                  renderTerm={renderTerm}
                />
              </div>
            )}
          </div>
        </details>
      )}

      {/* Original explanation as a fallback */}
      {question.explanation && (
        <details className="group rounded-[2px] border border-slate-200 dark:border-slate-800">
          <summary className="flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-slate-600 dark:text-slate-400 cursor-pointer select-none list-none">
            <ChevronRight
              className="w-4 h-4 transition-transform group-open:rotate-90"
              aria-hidden="true"
            />
            Original explanation
          </summary>
          <div className="px-4 pb-3">
            <MarkdownRenderer content={question.explanation} renderTerm={renderTerm} />
          </div>
        </details>
      )}

      {openTerm && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label={openTerm.entry?.term ?? openTerm.label}
          data-testid="glossary-popover"
          style={{ position: 'fixed', top: openTerm.top, left: openTerm.left, width: POPOVER_WIDTH }}
          className="z-50 p-3 rounded-[3px] border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 shadow-lg text-[0.9em]"
        >
          <div className="flex items-start justify-between gap-2 mb-1">
            <span className="font-semibold text-slate-900 dark:text-white">
              {openTerm.entry?.term ?? openTerm.label}
            </span>
            <button
              type="button"
              onClick={closeTerm}
              aria-label="Close"
              className="p-0.5 rounded-sm text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <MarkdownRenderer
            content={openTerm.entry?.blurb ?? ''}
            className="text-slate-700 dark:text-slate-300 leading-snug"
          />
          {loadableFigure(openTerm.entry) && (
            <button
              type="button"
              onClick={() =>
                setFigure({
                  file: loadableFigure(openTerm.entry) as string,
                  label: `First Aid 2026${
                    openTerm.entry?.fa_page ? `, p. ${openTerm.entry.fa_page}` : ''
                  }: ${openTerm.entry?.term ?? openTerm.label}`,
                })
              }
              aria-label="Open the First Aid excerpt full size"
              data-testid="glossary-figure"
              className="mt-2 block w-full p-0 border border-slate-200 dark:border-slate-700 rounded-[2px] bg-white cursor-zoom-in overflow-hidden"
            >
              <img
                src={loadableFigure(openTerm.entry)}
                alt={`First Aid excerpt: ${openTerm.entry?.term ?? openTerm.label}`}
                className="block w-full max-h-40 object-cover object-top"
              />
            </button>
          )}
          {openTerm.entry?.fa_page && (
            <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              First Aid 2026, p. {openTerm.entry.fa_page}
              {loadableFigure(openTerm.entry) ? ' (click the excerpt to enlarge)' : ''}
            </div>
          )}
        </div>
      )}

      <ImageLightbox image={figure} onClose={closeFigure} />
    </div>
  );
};

