import test from 'node:test';
import assert from 'node:assert/strict';
import type { BoardTask } from '../types/board';
import {
  formatDateKey,
  getMonthGridDays,
  groupTasksByDueDate,
  shiftMonth,
} from './calendar';

function makeTask(partial: Partial<BoardTask> & { id: string; title: string }): BoardTask {
  return {
    boardId: 'b1',
    description: '',
    status: 'todo',
    priority: 'medium',
    category: 'Product',
    assigneeUid: '',
    assigneeName: '',
    dueDate: '',
    position: 1000,
    blocked: false,
    blockedReason: '',
    archived: false,
    subtasks: [],
    createdBy: 'u1',
    updatedBy: 'u1',
    updatedByName: 'Alice',
    createdAt: 1000,
    updatedAt: 2000,
    ...partial,
  };
}

test('formatDateKey zero-pads month and day', () => {
  assert.equal(formatDateKey(2026, 0, 5), '2026-01-05');
  assert.equal(formatDateKey(2026, 11, 25), '2026-12-25');
});

test('shiftMonth handles year rollovers cleanly', () => {
  assert.deepEqual(shiftMonth(2026, 11, 1), { year: 2027, monthIndex: 0 });
  assert.deepEqual(shiftMonth(2026, 0, -1), { year: 2025, monthIndex: 11 });
  assert.deepEqual(shiftMonth(2026, 5, 2), { year: 2026, monthIndex: 7 });
});

test('getMonthGridDays returns 42 Sunday-first cells with today marker', () => {
  const cells = getMonthGridDays(2026, 11, '2026-12-25');
  assert.equal(cells.length, 42);
  // Dec 1, 2026 is Tuesday (index 2), so Sunday Nov 29 is cell 0
  assert.equal(cells[0].dateKey, '2026-11-29');
  assert.equal(cells[0].isCurrentMonth, false);
  assert.equal(cells[2].dateKey, '2026-12-01');
  assert.equal(cells[2].isCurrentMonth, true);
  const christmas = cells.find((c) => c.dateKey === '2026-12-25');
  assert.ok(christmas);
  assert.equal(christmas.isToday, true);
});

test('groupTasksByDueDate splits scheduled and unscheduled and excludes archived', () => {
  const tasks: BoardTask[] = [
    makeTask({ id: 't1', title: 'Done task', dueDate: '2026-12-25', status: 'done', priority: 'high' }),
    makeTask({ id: 't2', title: 'Blocked high', dueDate: '2026-12-25', status: 'in_progress', priority: 'high', blocked: true }),
    makeTask({ id: 't3', title: 'Unscheduled', dueDate: '' }),
    makeTask({ id: 't4', title: 'Archived', dueDate: '2026-12-25', archived: true }),
    makeTask({ id: 't5', title: 'Low due', dueDate: '2026-12-25', priority: 'low' }),
  ];

  const grouped = groupTasksByDueDate(tasks);
  assert.equal(grouped.unscheduled.length, 1);
  assert.equal(grouped.unscheduled[0].id, 't3');
  assert.deepEqual(
    grouped.byDate['2026-12-25'].map((t) => t.id),
    ['t2', 't5', 't1']
  );
});
