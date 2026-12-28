export type CommandGroup = 'Actions' | 'Views' | 'Tasks' | 'Boards';

export interface CommandItem {
  id: string;
  group: CommandGroup;
  label: string;
  description?: string;
  shortcut?: string;
  keywords?: string[];
  onSelect: () => void;
}

export function filterCommandItems(items: CommandItem[], rawQuery: string): CommandItem[] {
  const trimmed = rawQuery.trim().toLowerCase();
  if (!trimmed) return items;
  const tokens = trimmed.split(/\s+/).filter(Boolean);

  return items.filter((item) => {
    const haystack = [
      item.label,
      item.description ?? '',
      item.group,
      ...(item.keywords ?? []),
    ]
      .join(' ')
      .toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
}

export function groupCommandItems(items: CommandItem[]): { group: CommandGroup; items: CommandItem[] }[] {
  const order: CommandGroup[] = ['Actions', 'Views', 'Tasks', 'Boards'];
  const buckets = new Map<CommandGroup, CommandItem[]>();

  for (const item of items) {
    const list = buckets.get(item.group) ?? [];
    list.push(item);
    buckets.set(item.group, list);
  }

  return order
    .map((group) => ({ group, items: buckets.get(group) ?? [] }))
    .filter((entry) => entry.items.length > 0);
}
