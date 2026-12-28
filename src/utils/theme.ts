import type { BoardTask } from '../types/board';
import { PRIORITY_LABELS, STATUS_LABELS } from './boardLogic';

export type BoardTheme = 'neon' | 'neon-daylight' | 'classic' | 'studio' | 'spatial';

export const THEME_STORAGE_KEY = 'syncboard.theme.v1';

export interface ThemeOption {
  id: BoardTheme;
  name: string;
  description: string;
  swatchBg: string;
  swatchCard: string;
  swatchAccents: [string, string, string];
}

export const BOARD_THEMES: ThemeOption[] = [
  {
    id: 'neon',
    name: 'Neon Pulse',
    description: 'Glowing neon borders, vivid halos, and electric dark boxes.',
    swatchBg: '#040712',
    swatchCard: '#0c1328',
    swatchAccents: ['#00f0ff', '#e040fb', '#00ff9d'],
  },
  {
    id: 'neon-daylight',
    name: 'Neon Daylight',
    description: 'Crisp sunlit canvas with soft cyan, violet, and emerald glow.',
    swatchBg: '#eef6ff',
    swatchCard: '#ffffff',
    swatchAccents: ['#0891b2', '#c026d3', '#059669'],
  },
  {
    id: 'classic',
    name: 'Classic Clean',
    description: 'Calm neutral canvas with subtle 3D elevation.',
    swatchBg: '#f4f6f9',
    swatchCard: '#ffffff',
    swatchAccents: ['#94a3b8', '#d97706', '#047857'],
  },
  {
    id: 'studio',
    name: 'Vibrant Studio',
    description: 'Bright layered cards with bold column accents.',
    swatchBg: '#eef3fb',
    swatchCard: '#ffffff',
    swatchAccents: ['#7c3aed', '#2563eb', '#059669'],
  },
  {
    id: 'spatial',
    name: 'Midnight Spatial',
    description: 'Deep frosted glass columns with luminous edges.',
    swatchBg: '#0b1222',
    swatchCard: '#152038',
    swatchAccents: ['#38bdf8', '#c084fc', '#34d399'],
  },
];

export function isValidBoardTheme(value: unknown): value is BoardTheme {
  return (
    value === 'neon' ||
    value === 'neon-daylight' ||
    value === 'classic' ||
    value === 'studio' ||
    value === 'spatial'
  );
}

export function isDarkTheme(theme: BoardTheme): boolean {
  return theme === 'neon' || theme === 'spatial';
}

export function toggleDayNightTheme(theme: BoardTheme): BoardTheme {
  if (theme === 'neon') return 'neon-daylight';
  if (theme === 'neon-daylight') return 'neon';
  if (theme === 'spatial') return 'studio';
  if (theme === 'studio') return 'spatial';
  return 'neon';
}

export function readStoredTheme(): BoardTheme {
  if (typeof window === 'undefined') return 'neon';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isValidBoardTheme(raw) ? raw : 'neon';
  } catch {
    return 'neon';
  }
}

export function persistTheme(theme: BoardTheme): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function applyThemeToDocument(theme: BoardTheme): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', theme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    const color =
      theme === 'neon'
        ? '#040712'
        : theme === 'spatial'
          ? '#080e1b'
          : theme === 'neon-daylight'
            ? '#eef6ff'
            : '#f8f9fb';
    metaTheme.setAttribute('content', color);
  }
}

export function formatTaskClipboardText(task: BoardTask): string {
  const lines = [
    `${task.title} [${STATUS_LABELS[task.status]} · ${PRIORITY_LABELS[task.priority]} · ${task.category}]`,
  ];
  if (task.assigneeName) lines.push(`Assignee: ${task.assigneeName}`);
  if (task.dueDate) lines.push(`Due: ${task.dueDate}`);
  if (task.blocked) {
    lines.push(`Blocked${task.blockedReason ? `: ${task.blockedReason}` : ''}`);
  }
  if (task.description) lines.push(task.description);
  if (task.subtasks && task.subtasks.length > 0) {
    lines.push(
      ...task.subtasks.map((s) => `${s.done ? '[x]' : '[ ]'} ${s.text}`)
    );
  }
  return lines.join('\n');
}

export function shouldIgnoreGlobalShortcut(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  if (target.closest('[contenteditable="true"]')) return true;
  return false;
}
