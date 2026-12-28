import { AnimatePresence, motion } from 'framer-motion';
import { Keyboard, X } from 'lucide-react';
import { useEffect } from 'react';

interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

interface ShortcutRow {
  keys: string[];
  label: string;
}

const SHORTCUT_GROUPS: { title: string; items: ShortcutRow[] }[] = [
  {
    title: 'Actions & Clipboard',
    items: [
      { keys: ['Ctrl', 'K'], label: 'Open command palette & quick search' },
      { keys: ['N'], label: 'New task in focused column' },
      { keys: ['/'], label: 'Focus search & filter bar' },
      { keys: ['V'], label: 'Paste copied task into focused column' },
      { keys: ['S'], label: 'Open share & link modal' },
      { keys: ['D'], label: 'Toggle Day / Night neon mode' },
      { keys: [','], label: 'Open board settings & themes' },
    ],
  },
  {
    title: 'Columns & Navigation',
    items: [
      { keys: ['1'], label: 'Focus To Do column' },
      { keys: ['2'], label: 'Focus In Progress column' },
      { keys: ['3'], label: 'Focus Done column' },
      { keys: ['B'], label: 'Switch to Board view' },
      { keys: ['L'], label: 'Switch to List view' },
      { keys: ['C'], label: 'Switch to Calendar view' },
      { keys: ['A'], label: 'Switch to Activity view' },
      { keys: ['M'], label: 'Switch to Members view' },
      { keys: ['W'], label: 'Switch to Widget preview' },
    ],
  },
  {
    title: 'General',
    items: [
      { keys: ['?'], label: 'Show or hide keyboard shortcuts' },
      { keys: ['Esc'], label: 'Close open modal, drawer, or composer' },
    ],
  },
];

export function KeyboardShortcutsModal({ open, onClose }: KeyboardShortcutsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="shortcuts-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 backdrop-blur-[2px] p-4"
        >
          <motion.div
            key="shortcuts-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="shortcuts-modal-title"
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white rb-surface-elevated overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB] rb-accent-badge">
                  <Keyboard className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="shortcuts-modal-title" className="text-base font-semibold text-slate-900">
                    Keyboard shortcuts
                  </h2>
                  <p className="text-xs text-slate-500">
                    Navigate columns, create tasks, and paste faster.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close keyboard shortcuts"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Groups */}
            <div className="max-h-[70vh] overflow-y-auto px-6 py-5 space-y-5">
              {SHORTCUT_GROUPS.map((group) => (
                <div key={group.title}>
                  <h3 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {group.title}
                  </h3>
                  <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 rb-inset-list">
                    {group.items.map((item) => (
                      <li
                        key={item.label}
                        className="flex items-center justify-between gap-4 px-3.5 py-2.5 text-sm"
                      >
                        <span className="text-slate-700">{item.label}</span>
                        <span className="flex items-center gap-1 shrink-0">
                          {item.keys.map((k) => (
                            <kbd key={k} className="rb-kbd">
                              {k}
                            </kbd>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 px-6 py-3 text-xs text-slate-500">
              <span>Tip: Hover any card to copy or duplicate, or hover a column to paste.</span>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              >
                Done
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
