'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  message: string;
}

export interface ToastContextValue {
  toast: {
    success: (msg: string) => void;
    error: (msg: string) => void;
    info: (msg: string) => void;
  };
}

const NOOP_TOAST_CONTEXT: ToastContextValue = {
  toast: {
    success: () => {},
    error: () => {},
    info: () => {},
  },
};

const ToastContext = createContext<ToastContextValue>(NOOP_TOAST_CONTEXT);

const MAX_VISIBLE_TOASTS = 4;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextIdRef = useRef(0);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const shouldReduceMotion = useReducedMotion();

  const dismiss = useCallback((id: string) => {
    const existingTimer = timersRef.current.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (variant: ToastVariant, message: string) => {
      const trimmed = message.trim();
      if (!trimmed) return;

      const id = `toast-${++nextIdRef.current}`;
      const duration = variant === 'error' ? 5000 : 4000;

      setToasts((prev) => {
        const next = [...prev, { id, variant, message: trimmed }];
        if (next.length > MAX_VISIBLE_TOASTS) {
          const evicted = next.slice(0, next.length - MAX_VISIBLE_TOASTS);
          evicted.forEach((t) => {
            const timer = timersRef.current.get(t.id);
            if (timer) {
              clearTimeout(timer);
              timersRef.current.delete(t.id);
            }
          });
          return next.slice(-MAX_VISIBLE_TOASTS);
        }
        return next;
      });

      const timer = setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, duration);
      timersRef.current.set(id, timer);
    },
    []
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({
      toast: {
        success: (msg: string) => pushToast('success', msg),
        error: (msg: string) => pushToast('error', msg),
        info: (msg: string) => pushToast('info', msg),
      },
    }),
    [pushToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-label="Thông báo"
        className="fixed top-4 inset-x-4 sm:left-auto sm:top-6 sm:right-6 sm:w-full sm:max-w-sm z-[100] flex flex-col gap-2.5 pointer-events-none"
      >
        <AnimatePresence initial={false}>
          {toasts.map((item) => {
            const isError = item.variant === 'error';
            const Icon =
              item.variant === 'success'
                ? CheckCircle2
                : item.variant === 'error'
                ? AlertCircle
                : Info;
            const iconColorClass =
              item.variant === 'success'
                ? 'text-emerald-600 dark:text-emerald-400'
                : item.variant === 'error'
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-sky-600 dark:text-sky-400';

            return (
              <motion.div
                key={item.id}
                layout={!shouldReduceMotion}
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                role={isError ? 'alert' : 'status'}
                aria-live={isError ? 'assertive' : 'polite'}
                className="pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl bg-white dark:bg-surface-elevated border hairline-border text-slate-900 dark:text-zinc-100 shadow-lg"
              >
                <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconColorClass}`} aria-hidden="true" />
                <p className="flex-1 text-sm font-sans font-medium leading-snug break-words">
                  {item.message}
                </p>
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  aria-label="Đóng thông báo"
                  className="w-10 h-10 -mr-2 -mt-1.5 rounded-lg inline-flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-surface-subtle transition-colors shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}
