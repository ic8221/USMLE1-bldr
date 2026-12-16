import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  LAB_CATEGORIES,
  LabCategory,
  LabEntry,
  NBME_LAB_VALUES,
} from '../data/labValues';

interface LabValuesDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LabValuesDrawer: React.FC<LabValuesDrawerProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<LabCategory>('serum');
  const [query, setQuery] = useState('');
  const [showSI, setShowSI] = useState(false);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length > 0) {
      return NBME_LAB_VALUES.filter(
        (entry) =>
          entry.name.toLowerCase().includes(q) ||
          entry.group.toLowerCase().includes(q) ||
          entry.reference.toLowerCase().includes(q) ||
          (entry.si ? entry.si.toLowerCase().includes(q) : false)
      );
    }
    return NBME_LAB_VALUES.filter((entry) => entry.category === activeTab);
  }, [activeTab, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, LabEntry[]>();
    for (const item of filteredEntries) {
      const existing = map.get(item.group) ?? [];
      existing.push(item);
      map.set(item.group, existing);
    }
    return Array.from(map.entries());
  }, [filteredEntries]);

  if (!isOpen) return null;

  const activeCategoryMeta =
    LAB_CATEGORIES.find((c) => c.id === activeTab) ?? LAB_CATEGORIES[0];

  return (
    <aside
      aria-label="Laboratory Reference Values"
      className="fixed lg:static inset-y-0 right-0 z-30 w-full sm:w-[420px] lg:w-[410px] xl:w-[440px] shrink-0 flex flex-col border-l-2 border-[#b5c4d4] dark:border-slate-700 bg-white dark:bg-[#111c2b] shadow-xl lg:shadow-none"
    >
      {/* Top Row: USMLE Close Button */}
      <div className="px-3 pt-2.5 pb-1.5 flex items-center justify-between gap-2 bg-white dark:bg-[#111c2b]">
        <h2 className="text-xs font-bold tracking-wide text-[#1c4872] dark:text-sky-300 uppercase">
          Lab Values
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Lab Values Drawer"
          className="w-6 h-6 flex items-center justify-center rounded-[2px] border border-[#1c4872] dark:border-sky-400 text-[#1c4872] dark:text-sky-300 hover:bg-[#1c4872] hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Search Input + SI Reference Intervals Checkbox (matching official USMLE UI) */}
      <div className="px-3 pb-2.5 flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          <label
            htmlFor="usmle-lab-search"
            className="text-xs font-medium text-slate-700 dark:text-slate-300 shrink-0"
          >
            Search
          </label>
          <input
            id="usmle-lab-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter tests..."
            className="w-full min-w-0 px-2 py-1 text-xs rounded-[2px] border border-slate-400 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#1c4872] dark:focus:ring-sky-400"
          />
        </div>

        <label className="inline-flex items-center gap-1.5 text-xs text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showSI}
            onChange={(e) => setShowSI(e.target.checked)}
            className="w-3.5 h-3.5 accent-[#1c4872] cursor-pointer"
          />
          <span>SI Reference Intervals</span>
        </label>
      </div>

      {/* Classic USMLE 4-Tab Bar */}
      <div
        role="tablist"
        aria-label="Lab Value Categories"
        className="px-3 pt-2 flex items-end gap-1 border-b border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60"
      >
        {LAB_CATEGORIES.map((cat) => {
          const isSelected = activeTab === cat.id && query.trim() === '';
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => {
                setActiveTab(cat.id);
                setQuery('');
              }}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-t-[2px] border border-b-0 transition-colors truncate cursor-pointer -mb-px ${
                isSelected
                  ? 'bg-white dark:bg-[#111c2b] border-slate-300 dark:border-slate-700 text-[#1c4872] dark:text-sky-300'
                  : 'bg-[#e7eef5] dark:bg-slate-800/80 border-slate-300/70 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Results Table (USMLE Alternating Light Steel-Blue Rows) */}
      <div className="flex-1 overflow-y-auto nbme-scroll p-3">
        {query.trim().length > 0 && (
          <p className="mb-2 text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
            Showing {filteredEntries.length} matches across all categories
          </p>
        )}

        {grouped.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            No laboratory tests matched &ldquo;{query}&rdquo;.
          </div>
        ) : (
          <div className="border border-[#c4d1df] dark:border-slate-700">
            {/* USMLE Table Header */}
            <div className="grid grid-cols-[1.25fr_1fr] bg-[#d8e3ee] dark:bg-[#182c44] border-b border-[#b7c7d8] dark:border-slate-700 px-2.5 py-1.5 text-xs font-bold text-[#143a5e] dark:text-sky-200">
              <span>
                {query.trim().length > 0
                  ? 'MATCHING TESTS'
                  : activeCategoryMeta.headerTitle}
              </span>
              <span className="text-right">
                {showSI ? 'Reference / SI' : 'Reference Range'}
              </span>
            </div>

            {grouped.map(([groupName, items]) => (
              <div key={groupName}>
                <div className="px-2.5 py-1.5 bg-[#f2f6fa] dark:bg-slate-900/90 border-y border-[#d2dce6] dark:border-slate-800 text-xs font-bold italic text-slate-800 dark:text-slate-200">
                  {groupName}
                </div>
                <table className="w-full text-left border-collapse text-xs tabular-nums">
                  <tbody>
                    {items.map((item) => (
                      <tr
                        key={`${item.category}-${item.name}`}
                        className="odd:bg-[#eaf0f6] even:bg-white dark:odd:bg-[#162436] dark:even:bg-[#111c2b] border-b border-[#d9e2ec] dark:border-slate-800/80 last:border-b-0"
                      >
                        <td className="px-2.5 py-1.5 text-slate-900 dark:text-slate-100 font-medium leading-snug">
                          {item.name}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono text-[11px] text-slate-800 dark:text-slate-200 whitespace-nowrap leading-snug">
                          <div>{item.reference}</div>
                          {showSI && item.si && (
                            <div className="text-[10px] text-[#1c4872] dark:text-sky-300">
                              {item.si}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};
