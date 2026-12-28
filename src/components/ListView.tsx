import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Check,
  ChevronDown,
  ChevronRight,
  ListChecks,
} from 'lucide-react';
import { useState } from 'react';
import type { BoardTask, TaskPriority, TaskStatus } from '../types/board';
import { BOARD_COLUMNS } from '../types/board';
import {
  PRIORITY_LABELS,
  formatShortDueDate,
  getSubtaskProgress,
  isOverdue,
} from '../utils/boardLogic';

interface ListViewProps {
  tasks: BoardTask[];
  archivedTasks: BoardTask[];
  isFilteredEmpty: boolean;
  selectedTaskIds?: Set<string>;
  onToggleSelectTask?: (taskId: string) => void;
  onToggleSelectAll?: (taskIds: string[]) => void;
  onOpenDetail: (task: BoardTask) => void;
  onChangeStatus: (taskId: string, targetStatus: TaskStatus) => void;
  onToggleArchive: (task: BoardTask, archived: boolean) => void;
}

const PRIORITY_TEXT: Record<TaskPriority, string> = {
  high: 'text-red-700 font-semibold',
  medium: 'text-amber-700 font-medium',
  low: 'text-slate-500',
};

export function ListView({
  tasks,
  archivedTasks,
  isFilteredEmpty,
  selectedTaskIds,
  onToggleSelectTask,
  onToggleSelectAll,
  onOpenDetail,
  onChangeStatus,
  onToggleArchive,
}: ListViewProps) {
  const [showArchive, setShowArchive] = useState(false);
  const allSelected =
    tasks.length > 0 && tasks.every((t) => selectedTaskIds?.has(t.id) ?? false);

  return (
    <section aria-label="Task list view" className="space-y-4">
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        {tasks.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-700">
              {isFilteredEmpty ? 'No tasks match your current filters' : 'No active tasks yet'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {isFilteredEmpty
                ? 'Try clearing a filter or broadening your search.'
                : 'Switch to Board view to add your first task.'}
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[720px]">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                {onToggleSelectTask && (
                  <th className="py-3 pl-4 pr-1 w-9">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={allSelected}
                      aria-label="Select all visible tasks"
                      onClick={() => onToggleSelectAll?.(tasks.map((t) => t.id))}
                      className={`inline-flex h-4 w-4 items-center justify-center rounded border transition-colors cursor-pointer ${
                        allSelected
                          ? 'border-[#2563EB] bg-[#2563EB] text-white'
                          : 'border-slate-300 bg-white hover:border-[#2563EB]'
                      }`}
                    >
                      {allSelected && <Check className="h-2.5 w-2.5" aria-hidden="true" />}
                    </button>
                  </th>
                )}
                <th className={`py-3 pr-4 ${onToggleSelectTask ? 'pl-2' : 'pl-5'}`}>Task</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Priority</th>
                <th className="py-3 px-3">Area</th>
                <th className="py-3 px-3">Assignee</th>
                <th className="py-3 px-3 text-right">Checklist</th>
                <th className="py-3 px-3 text-right">Due</th>
                <th className="py-3 pl-3 pr-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {tasks.map((task) => {
                const sub = getSubtaskProgress(task.subtasks ?? []);
                const overdue = isOverdue(task.dueDate, task.status);
                const dueLabel = formatShortDueDate(task.dueDate);
                const isSelected = selectedTaskIds?.has(task.id) ?? false;
                return (
                  <tr
                    key={task.id}
                    className={`transition-colors ${
                      isSelected ? 'bg-blue-50/40' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    {onToggleSelectTask && (
                      <td className="py-2.5 pl-4 pr-1 w-9">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={isSelected}
                          aria-label={`Select "${task.title}"`}
                          onClick={() => onToggleSelectTask(task.id)}
                          className={`inline-flex h-4 w-4 items-center justify-center rounded border transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-[#2563EB] bg-[#2563EB] text-white'
                              : 'border-slate-300 bg-white hover:border-[#2563EB]'
                          }`}
                        >
                          {isSelected && <Check className="h-2.5 w-2.5" aria-hidden="true" />}
                        </button>
                      </td>
                    )}
                    <td className={`py-2.5 pr-4 max-w-sm ${onToggleSelectTask ? 'pl-2' : 'pl-5'}`}>
                      <button
                        type="button"
                        onClick={() => onOpenDetail(task)}
                        className="block text-left font-medium text-slate-900 hover:text-[#2563EB] truncate cursor-pointer"
                      >
                        {task.title}
                      </button>
                      {task.blocked && task.status !== 'done' && (
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-amber-800">
                          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            Blocked{task.blockedReason ? ` · ${task.blockedReason}` : ''}
                          </span>
                        </p>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="relative inline-block">
                        <select
                          aria-label={`Status for "${task.title}"`}
                          value={task.status}
                          onChange={(e) => onChangeStatus(task.id, e.target.value as TaskStatus)}
                          className="h-8 appearance-none rounded-md border border-slate-200 bg-white pl-2.5 pr-7 text-xs font-medium text-slate-700 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 cursor-pointer"
                        >
                          {BOARD_COLUMNS.map((col) => (
                            <option key={col.id} value={col.id}>
                              {col.title}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                          aria-hidden="true"
                        />
                      </div>
                    </td>
                    <td className={`py-2.5 px-3 text-xs ${PRIORITY_TEXT[task.priority]}`}>
                      {PRIORITY_LABELS[task.priority]}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">{task.category}</td>
                    <td className="py-2.5 px-3 text-xs text-slate-700 whitespace-nowrap">
                      {task.assigneeName || 'Unassigned'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-500 tabular-nums">
                      {sub.total > 0 ? (
                        <span className="inline-flex items-center gap-1">
                          <ListChecks className="h-3 w-3 text-slate-400" aria-hidden="true" />
                          {sub.completed}/{sub.total}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap ${
                        overdue ? 'text-red-700 font-medium' : 'text-slate-500'
                      }`}
                    >
                      {dueLabel || '—'}
                    </td>
                    <td className="py-2.5 pl-3 pr-5 text-right">
                      {task.status === 'done' ? (
                        <button
                          type="button"
                          onClick={() => onToggleArchive(task, true)}
                          aria-label={`Archive "${task.title}"`}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                        >
                          <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                          Archive
                        </button>
                      ) : (
                        <span className="text-xs text-slate-300">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Collapsible archive rows */}
      {archivedTasks.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white">
          <button
            type="button"
            aria-expanded={showArchive}
            onClick={() => setShowArchive((prev) => !prev)}
            className="flex w-full items-center justify-between px-5 py-3 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer rounded-xl"
          >
            <span className="inline-flex items-center gap-2">
              {showArchive ? (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              )}
              Archived tasks
            </span>
            <span className="font-mono tabular-nums text-slate-500">
              {archivedTasks.length}
            </span>
          </button>

          {showArchive && (
            <ul className="divide-y divide-slate-100 border-t border-slate-200">
              {archivedTasks.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm"
                >
                  <button
                    type="button"
                    onClick={() => onOpenDetail(item)}
                    className="min-w-0 flex-1 truncate text-left text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    {item.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleArchive(item, false)}
                    className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer shrink-0"
                  >
                    <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                    Restore
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
