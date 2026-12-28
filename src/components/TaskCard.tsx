import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Copy,
  CopyPlus,
  ListChecks,
  Pencil,
} from 'lucide-react';
import { memo, useEffect, useRef, useState, type DragEvent } from 'react';
import type { BoardTask, TaskPriority, TaskStatus } from '../types/board';
import { FIELD_LIMITS } from '../types/board';
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  formatShortDueDate,
  getAdjacentStatus,
  getSubtaskProgress,
  isOverdue,
} from '../utils/boardLogic';

interface TaskCardProps {
  task: BoardTask;
  isDragging: boolean;
  isDropTargetBefore: boolean;
  isSelected?: boolean;
  hasAnySelection?: boolean;
  onToggleSelect?: (taskId: string) => void;
  onInlineUpdate?: (
    task: BoardTask,
    patch: { title?: string; dueDate?: string }
  ) => Promise<void> | void;
  onDragStart: (taskId: string, e: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
  onDragOverCard: (taskId: string, e: DragEvent<HTMLElement>) => void;
  onDropOnCard: (taskId: string, e: DragEvent<HTMLElement>) => void;
  onOpenDetail: (task: BoardTask) => void;
  onQuickMove: (taskId: string, targetStatus: TaskStatus) => void;
  onQuickArchive?: (task: BoardTask) => void;
  onCopyTask?: (task: BoardTask) => void;
  onDuplicateTask?: (task: BoardTask) => void;
}

const PRIORITY_TEXT_CLASS: Record<TaskPriority, string> = {
  high: 'text-red-700 font-semibold',
  medium: 'text-amber-700 font-medium',
  low: 'text-slate-500',
};

export const TaskCard = memo(function TaskCard({
  task,
  isDragging,
  isDropTargetBefore,
  isSelected = false,
  hasAnySelection = false,
  onToggleSelect,
  onInlineUpdate,
  onDragStart,
  onDragEnd,
  onDragOverCard,
  onDropOnCard,
  onOpenDetail,
  onQuickMove,
  onQuickArchive,
  onCopyTask,
  onDuplicateTask,
}: TaskCardProps) {
  const [justCopied, setJustCopied] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(task.title);
  const [editingDate, setEditingDate] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setTitleDraft(task.title);
  }, [task.title]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const prevStatus = getAdjacentStatus(task.status, 'prev');
  const nextStatus = getAdjacentStatus(task.status, 'next');
  const overdue = isOverdue(task.dueDate, task.status);
  const dueLabel = formatShortDueDate(task.dueDate);
  const subtasks = getSubtaskProgress(task.subtasks ?? []);

  const handleCopyClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onCopyTask?.(task);
    setJustCopied(true);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setJustCopied(false), 1600);
  };

  const commitTitleEdit = async () => {
    const trimmed = titleDraft.trim();
    setEditingTitle(false);
    if (!trimmed || trimmed === task.title) {
      setTitleDraft(task.title);
      return;
    }
    await onInlineUpdate?.(task, { title: trimmed.slice(0, FIELD_LIMITS.taskTitleMax) });
  };

  const handleDateChange = async (nextDate: string) => {
    setEditingDate(false);
    if (nextDate === task.dueDate) return;
    await onInlineUpdate?.(task, { dueDate: nextDate });
  };

  return (
    <div className="relative">
      {isDropTargetBefore && (
        <div
          aria-hidden="true"
          className="absolute -top-1.5 inset-x-1 h-0.5 rounded-full bg-[#2563EB]"
        />
      )}
      <article
        draggable={!editingTitle && !editingDate}
        data-testid={`task-card-${task.id}`}
        onDragStart={(e) => onDragStart(task.id, e)}
        onDragEnd={onDragEnd}
        onDragOver={(e) => onDragOverCard(task.id, e)}
        onDrop={(e) => onDropOnCard(task.id, e)}
        className={`group rb-card rb-card-${task.status} relative rounded-xl border bg-white p-3.5 cursor-grab active:cursor-grabbing ${
          isDragging
            ? 'border-[#2563EB] opacity-50 scale-[0.98] will-change-transform'
            : isSelected
              ? 'border-[#2563EB] ring-2 ring-[#2563EB]/30'
              : task.blocked && task.status !== 'done'
                ? 'border-amber-300 hover:border-amber-400'
                : 'border-slate-200 hover:border-slate-300'
        }`}
      >
        {/* Auto-revealing micro-toolbar (Quick Edit / Copy / Duplicate) */}
        {(onInlineUpdate || onCopyTask || onDuplicateTask) && !editingTitle && (
          <div className="absolute right-2 top-2 z-10 flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5 shadow-sm opacity-0 transition-opacity duration-100 group-hover:opacity-100 focus-within:opacity-100">
            {onInlineUpdate && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setTitleDraft(task.title);
                  setEditingTitle(true);
                }}
                aria-label={`Quick edit "${task.title}"`}
                title="Quick edit title"
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <Pencil className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
            {onCopyTask && (
              <button
                type="button"
                onClick={handleCopyClick}
                aria-label={`Copy "${task.title}"`}
                title={justCopied ? 'Copied to clipboard' : 'Copy task (paste with V)'}
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
              >
                {justCopied ? (
                  <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="h-3 w-3" aria-hidden="true" />
                )}
              </button>
            )}
            {onDuplicateTask && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDuplicateTask(task);
                }}
                aria-label={`Duplicate "${task.title}"`}
                title="Duplicate task"
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <CopyPlus className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* Metadata line + multi-select checkbox */}
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 pr-0 group-hover:pr-20">
          <div className="flex items-center gap-1.5 min-w-0 truncate">
            {onToggleSelect && (
              <button
                type="button"
                role="checkbox"
                aria-checked={isSelected}
                aria-label={`Select "${task.title}"`}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSelect(task.id);
                }}
                className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-all cursor-pointer ${
                  isSelected
                    ? 'border-[#2563EB] bg-[#2563EB] text-white opacity-100'
                    : hasAnySelection
                      ? 'border-slate-300 bg-white opacity-100 hover:border-[#2563EB]'
                      : 'border-slate-300 bg-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
                }`}
              >
                {isSelected && <Check className="h-2.5 w-2.5" aria-hidden="true" />}
              </button>
            )}
            <span className={PRIORITY_TEXT_CLASS[task.priority]}>
              {PRIORITY_LABELS[task.priority]}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="truncate">{task.category}</span>
          </div>

          {editingDate ? (
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1 shrink-0"
            >
              <input
                type="date"
                autoFocus
                aria-label={`Set due date for "${task.title}"`}
                defaultValue={task.dueDate}
                onBlur={(e) => void handleDateChange(e.target.value)}
                onChange={(e) => void handleDateChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setEditingDate(false);
                }}
                className="h-6 rounded border border-[#2563EB] bg-white px-1 text-[11px] font-mono text-slate-800 focus:outline-none"
              />
            </div>
          ) : dueLabel ? (
            <button
              type="button"
              onClick={(e) => {
                if (!onInlineUpdate) return;
                e.stopPropagation();
                setEditingDate(true);
              }}
              title={onInlineUpdate ? 'Click to change due date' : undefined}
              className={`inline-flex items-center gap-1 font-mono tabular-nums whitespace-nowrap shrink-0 rounded px-1 py-0.5 hover:bg-slate-100 transition-colors cursor-pointer ${
                overdue ? 'text-red-700 font-medium' : 'text-slate-500'
              }`}
            >
              <Calendar className="h-3 w-3" aria-hidden="true" />
              {dueLabel}
            </button>
          ) : onInlineUpdate ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setEditingDate(true);
              }}
              aria-label={`Set due date for "${task.title}"`}
              title="Set due date"
              className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-400 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-[#2563EB] transition-opacity cursor-pointer"
            >
              <Calendar className="h-3 w-3" aria-hidden="true" />
              Date
            </button>
          ) : null}
        </div>

        {/* Task title (double-click or pencil button for inline quick-edit) */}
        {editingTitle ? (
          <input
            type="text"
            autoFocus
            maxLength={FIELD_LIMITS.taskTitleMax}
            value={titleDraft}
            aria-label="Edit task title"
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={() => void commitTitleEdit()}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void commitTitleEdit();
              } else if (e.key === 'Escape') {
                setTitleDraft(task.title);
                setEditingTitle(false);
              }
            }}
            className="mt-1.5 block w-full rounded-md border border-[#2563EB] bg-white px-2 py-1 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25"
          />
        ) : (
          <button
            type="button"
            onClick={() => onOpenDetail(task)}
            onDoubleClick={(e) => {
              if (!onInlineUpdate) return;
              e.stopPropagation();
              setTitleDraft(task.title);
              setEditingTitle(true);
            }}
            className="mt-1.5 block w-full text-left text-sm font-semibold leading-snug text-slate-900 hover:text-[#2563EB] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-sm"
          >
            {task.title}
          </button>
        )}

        {/* Blocked notice (unboxed text + icon, never color-only) */}
        {task.blocked && task.status !== 'done' && (
          <p className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-amber-800">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
            <span className="leading-snug">
              Blocked{task.blockedReason ? ` · ${task.blockedReason}` : ''}
            </span>
          </p>
        )}

        {task.description && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">
            {task.description}
          </p>
        )}

        {/* Footer: assignee + checklist ratio + move/archive controls */}
        <div className="mt-3 flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs text-slate-600 truncate">
              {task.assigneeName || 'Unassigned'}
            </span>
            {subtasks.total > 0 && (
              <span
                aria-label={`${subtasks.completed} of ${subtasks.total} subtasks completed`}
                className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500 tabular-nums shrink-0"
              >
                <ListChecks className="h-3 w-3 text-slate-400" aria-hidden="true" />
                {subtasks.completed}/{subtasks.total}
              </span>
            )}
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            {task.status === 'done' && onQuickArchive && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickArchive(task);
                }}
                aria-label={`Archive "${task.title}"`}
                title="Archive task"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {prevStatus && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickMove(task.id, prevStatus);
                }}
                aria-label={`Move "${task.title}" to ${STATUS_LABELS[prevStatus]}`}
                title={`Move to ${STATUS_LABELS[prevStatus]}`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {nextStatus && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickMove(task.id, nextStatus);
                }}
                aria-label={`Move "${task.title}" to ${STATUS_LABELS[nextStatus]}`}
                title={`Move to ${STATUS_LABELS[nextStatus]}`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </article>
    </div>
  );
});
