import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
} from 'lucide-react';
import { useMemo, useState, type DragEvent } from 'react';
import type { BoardTask, TaskStatus } from '../types/board';
import { STATUS_LABELS, isOverdue } from '../utils/boardLogic';
import {
  WEEKDAY_LABELS,
  formatMonthHeading,
  formatShortAgendaHeading,
  getMonthGridDays,
  getTodayDateKey,
  groupTasksByDueDate,
  shiftMonth,
} from '../utils/calendar';

interface CalendarViewProps {
  tasks: BoardTask[];
  onOpenDetail: (task: BoardTask) => void;
  onRescheduleTask: (taskId: string, nextDueDate: string) => Promise<void> | void;
  onCreateTaskForDate: (title: string, dueDate: string) => Promise<void> | void;
}

const STATUS_DOT: Record<TaskStatus, string> = {
  todo: 'bg-sky-500',
  in_progress: 'bg-fuchsia-500',
  done: 'bg-emerald-500',
};

const STATUS_CHIP_CLASS: Record<TaskStatus, string> = {
  todo: 'sb-calendar-chip-todo',
  in_progress: 'sb-calendar-chip-in_progress',
  done: 'sb-calendar-chip-done',
};

export function CalendarView({
  tasks,
  onOpenDetail,
  onRescheduleTask,
  onCreateTaskForDate,
}: CalendarViewProps) {
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => getTodayDateKey(today), [today]);

  const [cursor, setCursor] = useState<{ year: number; monthIndex: number }>({
    year: today.getFullYear(),
    monthIndex: today.getMonth(),
  });
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);
  const [addingDate, setAddingDate] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const cells = useMemo(
    () => getMonthGridDays(cursor.year, cursor.monthIndex, todayKey),
    [cursor.year, cursor.monthIndex, todayKey]
  );

  const { byDate, unscheduled } = useMemo(() => groupTasksByDueDate(tasks), [tasks]);

  const scheduledCount = useMemo(
    () => Object.values(byDate).reduce((sum, list) => sum + list.length, 0),
    [byDate]
  );

  const agendaDates = useMemo(() => {
    const keys = Object.keys(byDate).sort();
    return keys.map((dateKey) => ({
      dateKey,
      items: byDate[dateKey],
    }));
  }, [byDate]);

  const handleDragStart = (taskId: string, e: DragEvent<HTMLElement>) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', taskId);
  };

  const handleDropOnDate = (dateKey: string, e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    const id = draggedTaskId || e.dataTransfer.getData('text/plain');
    setDragOverDate(null);
    setDraggedTaskId(null);
    if (!id) return;
    void onRescheduleTask(id, dateKey);
  };

  const handleQuickAddSubmit = async (e: React.FormEvent, dateKey: string) => {
    e.preventDefault();
    const trimmed = draftTitle.trim();
    if (!trimmed) return;
    setSubmitting(true);
    try {
      await onCreateTaskForDate(trimmed, dateKey);
      setDraftTitle('');
      setAddingDate(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section aria-label="Task calendar view" className="space-y-4">
      {/* Header & month navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {formatMonthHeading(cursor.year, cursor.monthIndex)}
            </h2>
            <p className="text-xs text-slate-500">
              <span className="font-mono tabular-nums">{scheduledCount}</span> scheduled ·{' '}
              <span className="font-mono tabular-nums">{unscheduled.length}</span> unscheduled
              <span className="hidden sm:inline"> · Drag any task to reschedule</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCursor((prev) => shiftMonth(prev.year, prev.monthIndex, -1))}
            aria-label="Previous month"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() =>
              setCursor({ year: today.getFullYear(), monthIndex: today.getMonth() })
            }
            className="inline-flex h-8 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setCursor((prev) => shiftMonth(prev.year, prev.monthIndex, 1))}
            aria-label="Next month"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main layout: Month Grid (desktop) + Unscheduled Sidebar */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_270px] items-start">
        {/* Desktop Month Grid */}
        <div className="sb-calendar-shell hidden md:block overflow-hidden rounded-xl border">
          <div className="sb-calendar-weekdays grid grid-cols-7 border-b">
            {WEEKDAY_LABELS.map((day) => (
              <div
                key={day}
                className="px-2.5 py-2 text-center text-[11px] font-semibold uppercase tracking-wider"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="sb-calendar-grid grid grid-cols-7">
            {cells.map((cell) => {
              const dayTasks = byDate[cell.dateKey] ?? [];
              const isDropHere = dragOverDate === cell.dateKey;
              return (
                <div
                  key={cell.dateKey}
                  data-date={cell.dateKey}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverDate(cell.dateKey);
                  }}
                  onDragLeave={() => {
                    if (dragOverDate === cell.dateKey) setDragOverDate(null);
                  }}
                  onDrop={(e) => handleDropOnDate(cell.dateKey, e)}
                  className={`sb-calendar-cell group/day relative min-h-[96px] p-1.5 transition-colors ${
                    cell.isCurrentMonth ? 'sb-calendar-cell-active' : 'sb-calendar-cell-muted'
                  } ${isDropHere ? 'ring-2 ring-inset ring-[#2563EB]' : ''}`}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-1">
                    <span
                      className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 font-mono text-[11px] font-medium tabular-nums ${
                        cell.isToday
                          ? 'bg-[#2563EB] text-white'
                          : cell.isCurrentMonth
                            ? 'text-slate-700'
                            : 'text-slate-400'
                      }`}
                    >
                      {cell.day}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingDate(cell.dateKey);
                        setDraftTitle('');
                      }}
                      aria-label={`Add task due ${cell.dateKey}`}
                      title={`Quick add on ${cell.dateKey}`}
                      className="inline-flex h-5 w-5 items-center justify-center rounded text-slate-400 opacity-0 hover:bg-slate-100 hover:text-slate-800 group-hover/day:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="space-y-1">
                    {dayTasks.map((task) => {
                      const overdue = isOverdue(task.dueDate, task.status);
                      return (
                        <button
                          key={task.id}
                          type="button"
                          draggable
                          onDragStart={(e) => handleDragStart(task.id, e)}
                          onDragEnd={() => {
                            setDraggedTaskId(null);
                            setDragOverDate(null);
                          }}
                          onClick={() => onOpenDetail(task)}
                          title={`${task.title} (${STATUS_LABELS[task.status]})`}
                          className={`flex w-full items-center gap-1.5 rounded-md border px-1.5 py-1 text-left text-[11px] font-medium transition-colors cursor-grab active:cursor-grabbing hover:border-[#2563EB]/60 ${STATUS_CHIP_CLASS[task.status]}`}
                        >
                          <span
                            aria-hidden="true"
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_DOT[task.status]}`}
                          />
                          <span className="min-w-0 flex-1 truncate">{task.title}</span>
                          {(task.blocked && task.status !== 'done') || overdue ? (
                            <AlertTriangle
                              className={`h-2.5 w-2.5 shrink-0 ${
                                task.blocked ? 'text-amber-600' : 'text-red-600'
                              }`}
                              aria-hidden="true"
                            />
                          ) : null}
                        </button>
                      );
                    })}

                    {addingDate === cell.dateKey && (
                      <form
                        onSubmit={(e) => void handleQuickAddSubmit(e, cell.dateKey)}
                        className="mt-1 space-y-1"
                      >
                        <input
                          type="text"
                          autoFocus
                          value={draftTitle}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') setAddingDate(null);
                          }}
                          placeholder="Task title..."
                          className="w-full rounded-md border border-[#2563EB] bg-white px-2 py-1 text-[11px] text-slate-900 focus:outline-none"
                        />
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setAddingDate(null)}
                            className="rounded px-1.5 py-0.5 text-[10px] text-slate-500 hover:bg-slate-100 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={submitting}
                            className="rounded bg-[#2563EB] px-2 py-0.5 text-[10px] font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
                          >
                            Add
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Mobile Agenda View */}
        <div className="md:hidden space-y-3">
          {agendaDates.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white px-5 py-10 text-center">
              <p className="text-sm font-medium text-slate-700">No scheduled tasks</p>
              <p className="mt-1 text-xs text-slate-500">
                Add a due date to any task to see it here.
              </p>
            </div>
          ) : (
            agendaDates.map(({ dateKey, items }) => (
              <div
                key={dateKey}
                className="rounded-xl border border-slate-200 bg-white overflow-hidden"
              >
                <div className="sb-calendar-weekdays flex items-center justify-between border-b px-4 py-2">
                  <span
                    className={`text-xs font-semibold ${
                      dateKey === todayKey ? 'text-[#2563EB]' : 'text-slate-700'
                    }`}
                  >
                    {formatShortAgendaHeading(dateKey, todayKey)}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {dateKey}
                  </span>
                </div>
                <div className="divide-y divide-slate-100">
                  {items.map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => onOpenDetail(task)}
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <span
                        aria-hidden="true"
                        className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT[task.status]}`}
                      />
                      <span
                        className={`min-w-0 flex-1 truncate text-sm font-medium ${
                          task.status === 'done'
                            ? 'text-slate-400 line-through'
                            : 'text-slate-900'
                        }`}
                      >
                        {task.title}
                      </span>
                      <span className="text-[11px] text-slate-500 shrink-0">
                        {STATUS_LABELS[task.status]}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Unscheduled Backlog Sidebar */}
        <aside
          aria-label="Unscheduled tasks"
          onDragOver={(e) => {
            e.preventDefault();
            setDragOverDate('__unscheduled__');
          }}
          onDragLeave={() => {
            if (dragOverDate === '__unscheduled__') setDragOverDate(null);
          }}
          onDrop={(e) => handleDropOnDate('', e)}
          className={`rounded-xl border border-slate-200 bg-white p-3.5 transition-colors ${
            dragOverDate === '__unscheduled__'
              ? 'ring-2 ring-[#2563EB] bg-blue-50/40'
              : ''
          }`}
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Unscheduled
            </h3>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {unscheduled.length}
            </span>
          </div>

          {unscheduled.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-400">
              Every active task has a due date. Drop here to clear a date.
            </p>
          ) : (
            <div className="space-y-1.5">
              {unscheduled.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  draggable
                  onDragStart={(e) => handleDragStart(task.id, e)}
                  onDragEnd={() => {
                    setDraggedTaskId(null);
                    setDragOverDate(null);
                  }}
                  onClick={() => onOpenDetail(task)}
                  className="flex w-full items-start gap-2 rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-2 text-left hover:border-[#2563EB]/60 hover:bg-white transition-colors cursor-grab active:cursor-grabbing"
                >
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_DOT[task.status]}`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-slate-800">
                      {task.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {STATUS_LABELS[task.status]} · {task.category}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
