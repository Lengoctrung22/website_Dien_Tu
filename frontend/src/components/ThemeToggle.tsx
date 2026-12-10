'use client';

import { useSyncExternalStore } from 'react';
import { Sun, Moon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

const THEME_STORAGE_KEY = 'techgear_theme';

function subscribeTheme(callback: () => void) {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const observer = new MutationObserver(() => {
    callback();
  });

  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });

  const handleStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY || e.key === null) {
      if (e.newValue === 'light') {
        document.documentElement.classList.remove('dark');
        document.documentElement.style.colorScheme = 'light';
      } else if (e.newValue === 'dark') {
        document.documentElement.classList.add('dark');
        document.documentElement.style.colorScheme = 'dark';
      }
      callback();
    }
  };

  window.addEventListener('storage', handleStorage);

  return () => {
    observer.disconnect();
    window.removeEventListener('storage', handleStorage);
  };
}

function getThemeSnapshot(): boolean {
  if (typeof document === 'undefined') return true;
  return document.documentElement.classList.contains('dark');
}

function getServerThemeSnapshot(): boolean {
  return true;
}

export default function ThemeToggle({ compact = false, className }: ThemeToggleProps) {
  const isDark = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );

  const toggle = () => {
    const nextDark = !isDark;
    document.documentElement.classList.toggle('dark', nextDark);
    document.documentElement.style.colorScheme = nextDark ? 'dark' : 'light';
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextDark ? 'dark' : 'light');
    } catch {
      // Ignore storage write errors in restricted browsing contexts
    }
  };

  const label = isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối';

  return (
    <button
      type="button"
      onClick={toggle}
      title={label}
      aria-label={label}
      className={cn(
        'inline-flex items-center justify-center rounded-lg border hairline-border bg-surface-card hover:bg-surface-elevated text-slate-700 dark:text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50',
        compact ? 'w-10 h-10 shrink-0' : 'min-h-[40px] px-3 py-2 gap-2 text-sm font-sans font-medium',
        className
      )}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4 text-slate-700 shrink-0" aria-hidden="true" />
      )}
      {!compact && (
        <span>{isDark ? 'Giao diện tối' : 'Giao diện sáng'}</span>
      )}
    </button>
  );
}
