import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CornerDownLeft,
  FolderKanban,
  LayoutGrid,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  filterCommandItems,
  groupCommandItems,
  type CommandGroup,
  type CommandItem,
} from '../utils/commandPalette';

interface CommandPaletteProps {
  open: boolean;
  items: CommandItem[];
  onClose: () => void;
}

const GROUP_ICON: Record<CommandGroup, typeof Sparkles> = {
  Actions: Sparkles,
  Views: LayoutGrid,
  Tasks: ArrowRight,
  Boards: FolderKanban,
};

export function CommandPalette({ open, items, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => filterCommandItems(items, query), [items, query]);
  const grouped = useMemo(() => groupCommandItems(filtered), [filtered]);
  const flatItems = useMemo(() => grouped.flatMap((g) => g.items), [grouped]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(id);
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) =>
          flatItems.length === 0 ? 0 : (prev + 1) % flatItems.length
        );
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          flatItems.length === 0 ? 0 : (prev - 1 + flatItems.length) % flatItems.length
        );
        return;
      }
      if (e.key === 'Enter' && flatItems[activeIndex]) {
        e.preventDefault();
        const chosen = flatItems[activeIndex];
        onClose();
        chosen.onSelect();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, flatItems, activeIndex, onClose]);

  let runningIndex = -1;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="cmd-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/45 backdrop-blur-[2px] px-4 pt-[12vh]"
        >
          <motion.div
            key="cmd-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ type: 'spring', stiffness: 480, damping: 36 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white rb-surface-elevated"
          >
            {/* Search input */}
            <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a command, jump to a task, or switch views..."
                aria-label="Search commands and tasks"
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close command palette"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Results */}
            <div className="max-h-[52vh] overflow-y-auto p-2 space-y-3">
              {grouped.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-slate-500">
                  No matching commands or tasks for “{query}”.
                </p>
              ) : (
                grouped.map((section) => {
                  const Icon = GROUP_ICON[section.group];
                  return (
                    <div key={section.group}>
                      <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {section.group}
                      </p>
                      <ul role="listbox" className="space-y-0.5">
                        {section.items.map((item) => {
                          runningIndex += 1;
                          const itemIdx = runningIndex;
                          const isSelected = itemIdx === activeIndex;
                          return (
                            <li key={item.id}>
                              <button
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onMouseEnter={() => setActiveIndex(itemIdx)}
                                onClick={() => {
                                  onClose();
                                  item.onSelect();
                                }}
                                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'bg-blue-50 text-[#1D4ED8]'
                                    : 'text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <Icon
                                  className={`h-3.5 w-3.5 shrink-0 ${
                                    isSelected ? 'text-[#2563EB]' : 'text-slate-400'
                                  }`}
                                  aria-hidden="true"
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="truncate font-medium">{item.label}</p>
                                  {item.description && (
                                    <p className="truncate text-[11px] text-slate-500">
                                      {item.description}
                                    </p>
                                  )}
                                </div>
                                {item.shortcut ? (
                                  <kbd className="rb-kbd text-[10px] shrink-0">{item.shortcut}</kbd>
                                ) : isSelected ? (
                                  <CornerDownLeft
                                    className="h-3.5 w-3.5 shrink-0 text-[#2563EB]"
                                    aria-hidden="true"
                                  />
                                ) : null}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-2 text-[11px] text-slate-500">
              <span>Use ↑↓ to navigate · Enter to run</span>
              <span className="font-mono">Ctrl / ⌘ + K</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
