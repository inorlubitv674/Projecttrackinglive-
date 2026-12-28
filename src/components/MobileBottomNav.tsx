import { CalendarDays, LayoutGrid, List, Plus, Smartphone } from 'lucide-react';
import type { AppView } from './TopBar';

interface MobileBottomNavProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onQuickAdd: () => void;
}

const ITEMS: { id: AppView; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'board', label: 'Board', icon: LayoutGrid },
  { id: 'list', label: 'List', icon: List },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'widget', label: 'Widget', icon: Smartphone },
];

export function MobileBottomNav({
  activeView,
  onSelectView,
  onQuickAdd,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Mobile workspace navigation"
      className="sb-mobile-nav fixed inset-x-0 bottom-0 z-30 md:hidden pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-1">
        {ITEMS.slice(0, 2).map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onSelectView(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-medium transition-colors cursor-pointer ${
                active ? 'text-[#2563EB]' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4.5 w-4.5" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}

        {/* Center Quick-Add FAB */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={onQuickAdd}
            aria-label="Quick add task"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#2563EB] text-white shadow-md hover:bg-[#1D4ED8] active:scale-95 transition-transform cursor-pointer"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {ITEMS.slice(2).map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onSelectView(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-medium transition-colors cursor-pointer ${
                active ? 'text-[#2563EB]' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4.5 w-4.5" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
