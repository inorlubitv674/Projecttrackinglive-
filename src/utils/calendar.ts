import type { BoardTask } from '../types/board';

export interface CalendarDayCell {
  dateKey: string; // YYYY-MM-DD
  year: number;
  monthIndex: number; // 0..11
  day: number;
  isCurrentMonth: boolean;
  isToday: boolean;
}

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function formatDateKey(year: number, monthIndex: number, day: number): string {
  const y = String(year);
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayDateKey(now: Date = new Date()): string {
  return formatDateKey(now.getFullYear(), now.getMonth(), now.getDate());
}

export function shiftMonth(
  year: number,
  monthIndex: number,
  delta: number
): { year: number; monthIndex: number } {
  const target = new Date(year, monthIndex + delta, 1);
  return {
    year: target.getFullYear(),
    monthIndex: target.getMonth(),
  };
}

export function formatMonthHeading(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, monthIndex, 1));
}

export function formatShortAgendaHeading(dateKey: string, todayKey: string = getTodayDateKey()): string {
  if (dateKey === todayKey) return 'Today';
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date(y, m - 1, d));
}

/**
 * Generates a fixed 6-row (42-cell) Sunday-first monthly calendar grid.
 */
export function getMonthGridDays(
  year: number,
  monthIndex: number,
  todayKey: string = getTodayDateKey()
): CalendarDayCell[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startWeekday = firstOfMonth.getDay(); // 0 = Sun
  const cells: CalendarDayCell[] = [];

  for (let i = 0; i < 42; i++) {
    const cellDate = new Date(year, monthIndex, 1 - startWeekday + i);
    const cy = cellDate.getFullYear();
    const cm = cellDate.getMonth();
    const cd = cellDate.getDate();
    const dateKey = formatDateKey(cy, cm, cd);
    cells.push({
      dateKey,
      year: cy,
      monthIndex: cm,
      day: cd,
      isCurrentMonth: cy === year && cm === monthIndex,
      isToday: dateKey === todayKey,
    });
  }

  return cells;
}

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 } as const;

export function groupTasksByDueDate(tasks: BoardTask[]): {
  byDate: Record<string, BoardTask[]>;
  unscheduled: BoardTask[];
} {
  const byDate: Record<string, BoardTask[]> = {};
  const unscheduled: BoardTask[] = [];

  for (const task of tasks) {
    if (task.archived) continue;
    const key = task.dueDate.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) {
      unscheduled.push(task);
      continue;
    }
    if (!byDate[key]) byDate[key] = [];
    byDate[key].push(task);
  }

  const sortBucket = (bucket: BoardTask[]) =>
    bucket.sort((a, b) => {
      if (a.status === 'done' && b.status !== 'done') return 1;
      if (a.status !== 'done' && b.status === 'done') return -1;
      if (a.blocked && !b.blocked) return -1;
      if (!a.blocked && b.blocked) return 1;
      const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (pDiff !== 0) return pDiff;
      return a.position - b.position;
    });

  for (const key of Object.keys(byDate)) {
    sortBucket(byDate[key]);
  }
  sortBucket(unscheduled);

  return { byDate, unscheduled };
}
