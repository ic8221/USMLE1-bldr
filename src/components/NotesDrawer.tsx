import React, { useState } from 'react';
import { Pencil, Trash2, X } from 'lucide-react';

interface NotesDrawerProps {
  isOpen: boolean;
  examTitle: string;
  currentItemNumber: number;
  itemNote: string;
  onChangeItemNote: (next: string) => void;
  notes: string;
  onChangeNotes: (next: string) => void;
  onClose: () => void;
}

export const NotesDrawer: React.FC<NotesDrawerProps> = ({
  isOpen,
  examTitle,
  currentItemNumber,
  itemNote,
  onChangeItemNote,
  notes,
  onChangeNotes,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'item' | 'exam'>('item');
  const [confirmClear, setConfirmClear] = useState(false);

  if (!isOpen) return null;

  const activeText = activeTab === 'item' ? itemNote : notes;
  const handleActiveChange = (next: string) => {
    if (activeTab === 'item') onChangeItemNote(next);
    else onChangeNotes(next);
  };

  return (
    <aside
      aria-label="Exam Notes"
      className="fixed lg:static inset-y-0 right-0 z-30 w-full sm:w-[360px] shrink-0 flex flex-col border-l-2 border-[#b5c4d4] dark:border-slate-700 bg-white dark:bg-[#111c2b] shadow-xl lg:shadow-none"
    >
      {/* Header */}
      <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111c2b] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[#1c4872] dark:text-sky-300 min-w-0">
          <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <h2 className="text-xs font-bold uppercase tracking-wide truncate">Notes</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Notes Drawer"
          className="w-6 h-6 flex items-center justify-center rounded-[2px] border border-[#1c4872] dark:border-sky-400 text-[#1c4872] dark:text-sky-300 hover:bg-[#1c4872] hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* USMLE Tabs: Item Note (places pencil in Question Status sidebar) vs Exam Scratchpad */}
      <div
        role="tablist"
        aria-label="Note Scope"
        className="px-3 pt-2 flex items-end gap-1 border-b border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'item'}
          onClick={() => {
            setActiveTab('item');
            setConfirmClear(false);
          }}
          className={`px-3 py-1.5 text-xs font-semibold rounded-t-[2px] border border-b-0 transition-colors cursor-pointer -mb-px ${
            activeTab === 'item'
              ? 'bg-white dark:bg-[#111c2b] border-slate-300 dark:border-slate-700 text-[#1c4872] dark:text-sky-300'
              : 'bg-[#e7eef5] dark:bg-slate-800/80 border-slate-300/70 dark:border-slate-700 text-slate-700 dark:text-slate-300'
          }`}
        >
          Item {currentItemNumber} Note
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'exam'}
          onClick={() => {
            setActiveTab('exam');
            setConfirmClear(false);
          }}
          className={`px-3 py-1.5 text-xs font-semibold rounded-t-[2px] border border-b-0 transition-colors cursor-pointer -mb-px ${
            activeTab === 'exam'
              ? 'bg-white dark:bg-[#111c2b] border-slate-300 dark:border-slate-700 text-[#1c4872] dark:text-sky-300'
              : 'bg-[#e7eef5] dark:bg-slate-800/80 border-slate-300/70 dark:border-slate-700 text-slate-700 dark:text-slate-300'
          }`}
        >
          Exam Scratchpad
        </button>
      </div>

      <div className="px-3 py-2 text-[11px] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 truncate">
        {activeTab === 'item'
          ? `Attached to Item ${currentItemNumber} (shows pencil icon in Question Status)`
          : `Shared scratchpad for ${examTitle}`}
      </div>

      <div className="flex-1 p-3 flex flex-col">
        <label htmlFor="exam-scratchpad" className="sr-only">
          {activeTab === 'item' ? `Item ${currentItemNumber} Note` : 'Exam Scratchpad'}
        </label>
        <textarea
          id="exam-scratchpad"
          value={activeText}
          onChange={(e) => handleActiveChange(e.target.value)}
          placeholder={
            activeTab === 'item'
              ? `Add a note for Item ${currentItemNumber} (differentials, calculations, reminders)...`
              : 'Jot down formulas, lab calculations, or cross-block notes...'
          }
          className="flex-1 w-full resize-none p-3 text-sm leading-relaxed rounded-[2px] border border-slate-300 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-900/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#1c4872] dark:focus:ring-sky-400"
        />
      </div>

      <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span className="tabular-nums">{activeText.length} characters</span>

        {activeText.length > 0 &&
          (confirmClear ? (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  handleActiveChange('');
                  setConfirmClear(false);
                }}
                className="px-2 py-1 rounded-[2px] bg-red-600 text-white text-[11px] font-semibold cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-2 py-1 rounded-[2px] border border-slate-300 dark:border-slate-600 text-[11px] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Clear
            </button>
          ))}
      </div>
    </aside>
  );
};
