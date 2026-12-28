import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, RotateCcw } from 'lucide-react';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ActionToastProps {
  message: string | null;
  action?: ToastAction | null;
}

export function ActionToast({ message, action }: ActionToastProps) {
  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed bottom-20 left-1/2 z-[60] -translate-x-1/2 px-4 md:bottom-5 sm:left-6 sm:right-auto sm:translate-x-0 sm:px-0"
    >
      <AnimatePresence>
        {message && (
          <motion.div
            key={message}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-800 rb-surface-elevated whitespace-nowrap"
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>{message}</span>
            {action && (
              <button
                type="button"
                onClick={action.onClick}
                className="ml-1 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-[#2563EB] hover:bg-blue-50 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                {action.label}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
