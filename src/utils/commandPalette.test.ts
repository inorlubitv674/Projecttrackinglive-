import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterCommandItems,
  groupCommandItems,
  type CommandItem,
} from './commandPalette';

const noop = () => {};

const SAMPLE: CommandItem[] = [
  { id: '1', group: 'Actions', label: 'New task in To Do', shortcut: 'N', keywords: ['add', 'create'], onSelect: noop },
  { id: '2', group: 'Views', label: 'Switch to Calendar view', shortcut: 'C', keywords: ['schedule', 'due'], onSelect: noop },
  { id: '3', group: 'Tasks', label: 'Refine onboarding checklist', description: 'Product · High', keywords: ['todo'], onSelect: noop },
  { id: '4', group: 'Actions', label: 'Toggle daylight mode', keywords: ['light', 'dark', 'neon', 'theme'], onSelect: noop },
];

test('filterCommandItems returns all items when query is empty', () => {
  assert.equal(filterCommandItems(SAMPLE, '').length, 4);
  assert.equal(filterCommandItems(SAMPLE, '   ').length, 4);
});

test('filterCommandItems matches multi-token queries across label, description, and keywords', () => {
  assert.deepEqual(
    filterCommandItems(SAMPLE, 'neon light').map((i) => i.id),
    ['4']
  );
  assert.deepEqual(
    filterCommandItems(SAMPLE, 'onboarding high').map((i) => i.id),
    ['3']
  );
  assert.deepEqual(
    filterCommandItems(SAMPLE, 'calendar schedule').map((i) => i.id),
    ['2']
  );
  assert.equal(filterCommandItems(SAMPLE, 'nonexistentxyz').length, 0);
});

test('groupCommandItems preserves display order and omits empty groups', () => {
  const groups = groupCommandItems(SAMPLE);
  assert.deepEqual(
    groups.map((g) => g.group),
    ['Actions', 'Views', 'Tasks']
  );
  assert.equal(groups[0].items.length, 2);
});
