'use client';

import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function getVisibleFocusables(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => {
      if (el.getAttribute('aria-hidden') === 'true') return false;
      const style = window.getComputedStyle(el);
      return (
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        el.getClientRects().length > 0
      );
    }
  );
}

export interface UseFocusTrapOptions {
  active: boolean;
  containerRef: RefObject<HTMLElement | null>;
  onEscape?: () => void;
  canEscape?: boolean;
  lockScroll?: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
}

export function useFocusTrap({
  active,
  containerRef,
  onEscape,
  canEscape = true,
  lockScroll = true,
  initialFocusRef,
}: UseFocusTrapOptions): void {
  const previousActiveRef = useRef<HTMLElement | null>(null);
  const onEscapeRef = useRef(onEscape);
  const canEscapeRef = useRef(canEscape);

  useEffect(() => {
    onEscapeRef.current = onEscape;
  }, [onEscape]);

  useEffect(() => {
    canEscapeRef.current = canEscape;
  }, [canEscape]);

  useEffect(() => {
    if (!active) return;

    previousActiveRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = lockScroll ? document.body.style.overflow : '';
    if (lockScroll) {
      document.body.style.overflow = 'hidden';
    }

    const rafId = requestAnimationFrame(() => {
      const container = containerRef.current;
      if (!container) return;

      const preferred = initialFocusRef?.current;
      if (preferred && container.contains(preferred)) {
        preferred.focus();
        return;
      }

      const focusables = getVisibleFocusables(container);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        container.focus();
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (canEscapeRef.current && onEscapeRef.current) {
          e.preventDefault();
          e.stopPropagation();
          onEscapeRef.current();
        }
        return;
      }

      if (e.key === 'Tab') {
        const container = containerRef.current;
        if (!container) return;
        const focusables = getVisibleFocusables(container);
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const activeEl = document.activeElement as HTMLElement | null;

        if (e.shiftKey) {
          if (!activeEl || activeEl === first || !container.contains(activeEl)) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (!activeEl || activeEl === last || !container.contains(activeEl)) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown, true);
      if (lockScroll) {
        document.body.style.overflow = prevOverflow;
      }
      const prevEl = previousActiveRef.current;
      if (prevEl && typeof prevEl.focus === 'function' && prevEl.isConnected) {
        prevEl.focus();
      }
    };
  }, [active, containerRef, initialFocusRef, lockScroll]);
}
