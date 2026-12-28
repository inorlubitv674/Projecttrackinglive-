import { AnimatePresence, motion } from 'framer-motion';
import { ArchiveRestore, ChevronDown, ChevronRight, ClipboardPaste, Plus } from 'lucide-react';
import { useEffect, useState, type DragEvent, type FormEvent } from 'react';
import type { BoardTask, ColumnDef, TaskCategory, TaskPriority, TaskStatus } from '../types/board';
import { FIELD_LIMITS, TASK_CATEGORIES, TASK_PRIORITIES } from '../types/board';
import { validateTaskTitle } from '../utils/boardLogic';
import { TaskCard } from './TaskCard';

interface BoardColumnProps {
  column: ColumnDef;
  tasks: BoardTask[];
  archivedTasks?: BoardTask[];
  wipLimit?: number;
  totalInColumn?: number;
  isFilteredEmpty: boolean;
  draggedTaskId: string | null;
  isColumnDragOver: boolean;
  dropTargetTaskId: string | null;
  onCardDragStart: (taskId: string, e: DragEvent<HTMLElement>) => void;
  onCardDragEnd: () => void;
  onCardDragOver: (taskId: string, e: DragEvent<HTMLElement>) => void;
  onCardDrop: (taskId: string, targetStatus: TaskStatus, e: DragEvent<HTMLElement>) => void;
  onColumnDragOver: (status: TaskStatus, e: DragEvent<HTMLElement>) => void;
  onColumnDragLeave: (status: TaskStatus) => void;
  onColumnDrop: (status: TaskStatus, e: DragEvent<HTMLElement>) => void;
  onOpenDetail: (task: BoardTask) => void;
  onQuickMove: (taskId: string, targetStatus: TaskStatus) => void;
  onQuickArchive?: (task: BoardTask) => void;
  onRestoreArchived?: (task: BoardTask) => void;
  onCopyTask?: (task: BoardTask) => void;
  onDuplicateTask?: (task: BoardTask) => void;
  canPaste?: boolean;
  onPasteTask?: (targetStatus: TaskStatus) => void;
  isFocused?: boolean;
  onFocusColumn?: (status: TaskStatus) => void;
  composerSignal?: number;
  columnIndex?: number;
  selectedTaskIds?: Set<string>;
  onToggleSelectTask?: (taskId: string) => void;
  onInlineUpdateTask?: (
    task: BoardTask,
    patch: { title?: string; dueDate?: string }
  ) => Promise<void> | void;
  onCreateTask: (input: {
    title: string;
    status: TaskStatus;
    priority: TaskPriority;
    category: TaskCategory;
  }) => Promise<void> | void;
}

const COLUMN_ACCENT_BAR: Record<TaskStatus, string> = {
  todo: 'bg-slate-400',
  in_progress: 'bg-amber-600',
  done: 'bg-emerald-700',
};

const CARD_TRANSITION = {
  duration: 0.14,
  ease: [0.22, 1, 0.36, 1] as const,
};

export function BoardColumn({
  column,
  tasks,
  archivedTasks = [],
  wipLimit = 0,
  totalInColumn,
  isFilteredEmpty,
  draggedTaskId,
  isColumnDragOver,
  dropTargetTaskId,
  onCardDragStart,
  onCardDragEnd,
  onCardDragOver,
  onCardDrop,
  onColumnDragOver,
  onColumnDragLeave,
  onColumnDrop,
  onOpenDetail,
  onQuickMove,
  onQuickArchive,
  onRestoreArchived,
  onCopyTask,
  onDuplicateTask,
  canPaste = false,
  onPasteTask,
  isFocused = false,
  onFocusColumn,
  composerSignal = 0,
  columnIndex,
  selectedTaskIds,
  onToggleSelectTask,
  onInlineUpdateTask,
  onCreateTask,
}: BoardColumnProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [category, setCategory] = useState<TaskCategory>('Product');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showArchive, setShowArchive] = useState(false);

  useEffect(() => {
    if (composerSignal > 0) {
      setIsAdding(true);
    }
  }, [composerSignal]);

  const activeCountForWip = totalInColumn ?? tasks.length;
  const overWip = column.id === 'in_progress' && wipLimit > 0 && activeCountForWip > wipLimit;

  const resetComposer = () => {
    setTitle('');
    setPriority('medium');
    setCategory('Product');
    setError(null);
    setIsAdding(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validationErr = validateTaskTitle(title);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onCreateTask({
        title: title.trim(),
        status: column.id,
        priority,
        category,
      });
      resetComposer();
    } catch {
      setError('Could not add task. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label={`${column.title} column`}
      data-testid={`column-${column.id}`}
      tabIndex={-1}
      onMouseEnter={() => onFocusColumn?.(column.id)}
      onDragOver={(e) => onColumnDragOver(column.id, e)}
      onDragLeave={() => onColumnDragLeave(column.id)}
      onDrop={(e) => onColumnDrop(column.id, e)}
      className={`group/col rb-column rb-column-${column.id} flex h-full min-h-[440px] flex-col rounded-2xl p-3.5 focus:outline-none ${
        isFocused ? 'rb-column-focused' : ''
      } ${
        isColumnDragOver
          ? 'ring-2 ring-[#2563EB]/50'
          : ''
      }`}
    >
      {/* Column header */}
      <div className="mb-3 flex items-start justify-between gap-2 px-1 pt-0.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-sm ${COLUMN_ACCENT_BAR[column.id]}`}
            />
            <h2 className="text-sm font-semibold text-slate-900">{column.title}</h2>
            <span
              data-testid={`column-count-${column.id}`}
              className={`font-mono text-xs font-medium tabular-nums ${
                overWip ? 'text-amber-700 font-semibold' : 'text-slate-500'
              }`}
            >
              {column.id === 'in_progress' && wipLimit > 0
                ? `${tasks.length}/${wipLimit}`
                : tasks.length}
            </span>
            {columnIndex !== undefined && (
              <span
                aria-hidden="true"
                className="font-mono text-[10px] text-slate-400 opacity-0 transition-opacity group-hover/col:opacity-100"
              >
                {columnIndex}
              </span>
            )}
          </div>
          <p className={`mt-0.5 text-xs ${overWip ? 'text-amber-700 font-medium' : 'text-slate-500'}`}>
            {overWip ? `Over WIP limit of ${wipLimit}` : column.description}
          </p>
        </div>

        {/* Auto-revealing column actions: Paste copied task + Quick add */}
        <div className="flex items-center gap-1 shrink-0">
          {onPasteTask && (
            <button
              type="button"
              onClick={() => onPasteTask(column.id)}
              disabled={!canPaste}
              aria-label={`Paste task into ${column.title}`}
              title={canPaste ? `Paste copied task into ${column.title} (V)` : 'Copy a task card first to paste'}
              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border border-transparent text-slate-500 transition-all cursor-pointer hover:border-slate-200 hover:bg-white hover:text-slate-900 disabled:pointer-events-none disabled:opacity-0 ${
                canPaste
                  ? 'opacity-70 group-hover/col:opacity-100 focus-visible:opacity-100'
                  : 'opacity-0'
              }`}
            >
              <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            aria-label={`Quick add to ${column.title}`}
            title={`New task in ${column.title} (N)`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-transparent text-slate-500 opacity-0 transition-all hover:border-slate-200 hover:bg-white hover:text-slate-900 group-hover/col:opacity-100 focus-visible:opacity-100 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Cards stack */}
      <div className="relative flex flex-1 flex-col gap-2">
        <AnimatePresence initial={false}>
          {tasks.length === 0 ? (
            <motion.div
              key={`empty-${column.id}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12, ease: 'easeOut' }}
              className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300/90 px-4 py-10 text-center"
            >
              <p className="text-xs font-medium text-slate-600">
                {isFilteredEmpty ? 'No matching tasks' : `No tasks in ${column.title}`}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {isFilteredEmpty
                  ? 'Adjust filters or drag a card here.'
                  : 'Drag a card here or add one below.'}
              </p>
            </motion.div>
          ) : (
            tasks.map((task) => (
              <motion.div
                key={task.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.08 } }}
                transition={CARD_TRANSITION}
                className={draggedTaskId === task.id ? 'relative z-20' : 'relative z-0'}
              >
                <TaskCard
                  task={task}
                  isDragging={draggedTaskId === task.id}
                  isDropTargetBefore={dropTargetTaskId === task.id && draggedTaskId !== task.id}
                  isSelected={selectedTaskIds?.has(task.id) ?? false}
                  hasAnySelection={(selectedTaskIds?.size ?? 0) > 0}
                  onToggleSelect={onToggleSelectTask}
                  onInlineUpdate={onInlineUpdateTask}
                  onDragStart={onCardDragStart}
                  onDragEnd={onCardDragEnd}
                  onDragOverCard={onCardDragOver}
                  onDropOnCard={(targetId, e) => onCardDrop(targetId, column.id, e)}
                  onOpenDetail={onOpenDetail}
                  onQuickMove={onQuickMove}
                  onQuickArchive={column.id === 'done' ? onQuickArchive : undefined}
                  onCopyTask={onCopyTask}
                  onDuplicateTask={onDuplicateTask}
                />
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>

      {/* Collapsible Done Archive */}
      {column.id === 'done' && archivedTasks.length > 0 && (
        <div className="mt-3 border-t border-slate-200/80 pt-2.5">
          <button
            type="button"
            aria-expanded={showArchive}
            onClick={() => setShowArchive((prev) => !prev)}
            className="flex w-full items-center justify-between rounded-md px-1.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              {showArchive ? (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Archived
            </span>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              {archivedTasks.length}
            </span>
          </button>

          <AnimatePresence initial={false}>
            {showArchive && (
              <motion.div
                key="archive-list"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="overflow-hidden"
              >
                <ul className="mt-2 space-y-1.5">
                  <AnimatePresence mode="popLayout" initial={false}>
                    {archivedTasks.map((item) => (
                      <motion.li
                        key={item.id}
                        layout
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.14 } }}
                        transition={{ duration: 0.18, ease: 'easeOut' }}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-white/80 px-3 py-2"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenDetail(item)}
                          className="min-w-0 flex-1 truncate text-left text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          {item.title}
                        </button>
                        {onRestoreArchived && (
                          <button
                            type="button"
                            onClick={() => onRestoreArchived(item)}
                            aria-label={`Restore "${item.title}"`}
                            title="Restore to Done"
                            className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-800 cursor-pointer shrink-0"
                          >
                            <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Inline quick-add composer */}
      <div className="mt-3 pt-1">
        <AnimatePresence mode="wait" initial={false}>
          {isAdding ? (
            <motion.form
              key="composer-form"
              initial={{ opacity: 0, y: 4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              onSubmit={handleSubmit}
              className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5"
            >
            <label htmlFor={`add-task-${column.id}`} className="sr-only">
              Task title for {column.title}
            </label>
            <input
              id={`add-task-${column.id}`}
              type="text"
              autoFocus
              maxLength={FIELD_LIMITS.taskTitleMax}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') resetComposer();
              }}
              placeholder="Write a task title..."
              className="w-full rounded-md border border-slate-200 px-2.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
            {error && (
              <p role="alert" className="text-xs text-red-700">
                {error}
              </p>
            )}
            <div className="flex items-center gap-2">
              <select
                aria-label={`Priority for new ${column.title} task`}
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="h-8 flex-1 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-[#2563EB] focus:outline-none"
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} priority
                  </option>
                ))}
              </select>
              <select
                aria-label={`Area for new ${column.title} task`}
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskCategory)}
                className="h-8 flex-1 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-[#2563EB] focus:outline-none"
              >
                {TASK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-end gap-2 pt-0.5">
              <button
                type="button"
                onClick={resetComposer}
                className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-md bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Adding...' : 'Add task'}
              </button>
            </div>
              </motion.form>
            ) : (
              <motion.button
                key="composer-trigger"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.12 }}
                type="button"
                onClick={() => setIsAdding(true)}
                className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add task to {column.title}</span>
              </motion.button>
            )}
        </AnimatePresence>
      </div>
    </section>
  );
}
