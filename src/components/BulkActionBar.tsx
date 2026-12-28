import { AnimatePresence, motion } from 'framer-motion';
import { Archive, ArrowRightLeft, UserCheck, X } from 'lucide-react';
import { useState } from 'react';
import type { BoardMember, TaskStatus } from '../types/board';
import { BOARD_COLUMNS } from '../types/board';

interface BulkActionBarProps {
  selectedCount: number;
  members: BoardMember[];
  onBulkMove: (status: TaskStatus) => void;
  onBulkAssign: (assigneeUid: string, assigneeName: string) => void;
  onBulkArchive: () => void;
  onClear: () => void;
}

export function BulkActionBar({
  selectedCount,
  members,
  onBulkMove,
  onBulkAssign,
  onBulkArchive,
  onClear,
}: BulkActionBarProps) {
  const [assigneeValue, setAssigneeValue] = useState('');

  return (
    <AnimatePresence>
      {selectedCount > 0 && (
        <motion.div
          key="bulk-bar"
          initial={{ opacity: 0, y: 18, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 14, scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
          role="region"
          aria-label="Bulk task actions"
          className="fixed bottom-20 left-1/2 z-40 flex w-[calc(100%-1.5rem)] max-w-2xl -translate-x-1/2 flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 rb-surface-elevated md:bottom-5"
        >
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-[#2563EB] px-1.5 font-mono text-xs font-semibold text-white tabular-nums">
              {selectedCount}
            </span>
            <span className="text-xs font-semibold text-slate-900 whitespace-nowrap">
              selected
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Move group */}
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50/70 p-0.5">
              <ArrowRightLeft className="ml-1.5 h-3 w-3 text-slate-400" aria-hidden="true" />
              {BOARD_COLUMNS.map((col) => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => onBulkMove(col.id)}
                  className="rounded-md px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-white hover:text-[#2563EB] transition-colors whitespace-nowrap cursor-pointer"
                >
                  {col.title}
                </button>
              ))}
            </div>

            {/* Assign dropdown */}
            <label className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1">
              <UserCheck className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <select
                aria-label="Assign selected tasks"
                value={assigneeValue}
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) return;
                  if (val === '__unassigned__') {
                    onBulkAssign('', '');
                  } else {
                    const member = members.find((m) => m.uid === val);
                    if (member) onBulkAssign(member.uid, member.displayName);
                  }
                  setAssigneeValue('');
                }}
                className="bg-transparent text-[11px] font-medium text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="">Assign...</option>
                <option value="__unassigned__">Unassigned</option>
                {members.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.displayName}
                  </option>
                ))}
              </select>
            </label>

            {/* Archive */}
            <button
              type="button"
              onClick={onBulkArchive}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              Archive
            </button>

            <button
              type="button"
              onClick={onClear}
              aria-label="Clear selection"
              title="Clear selection"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
