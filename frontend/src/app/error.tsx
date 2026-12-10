'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log unhandled errors for observability
    console.error('[ErrorBoundary] Unhandled application error:', error);
  }, [error]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16">
      <div className="max-w-lg w-full bg-surface-card border hairline-border rounded-xl p-6 sm:p-8 text-center space-y-6 shadow-lg">
        <div className="w-14 h-14 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-7 h-7" aria-hidden="true" />
        </div>

        <div className="space-y-2.5">
          <span className="inline-block px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-xs font-sans font-semibold text-amber-700 dark:text-amber-300">
            Thông báo hệ thống
          </span>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-zinc-100 tracking-tight">
            Đã xảy ra lỗi không mong muốn
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400 leading-relaxed">
            {error.message || 'Hệ thống tạm thời gặp trục trặc khi tải trang này. Vui lòng thử tải lại hoặc quay về trang chủ.'}
          </p>
        </div>

        {error.digest && (
          <div className="p-3 rounded-lg bg-surface-elevated border hairline-border text-left">
            <p className="text-xs font-sans font-medium text-slate-600 dark:text-zinc-400">
              Mã tham chiếu lỗi:
            </p>
            <p className="mt-0.5 text-xs font-mono font-semibold text-slate-800 dark:text-zinc-200 break-all">
              {error.digest}
            </p>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => reset()}
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-sans font-semibold text-sm transition-colors"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
          <Link
            href="/"
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border hairline-border bg-surface-card hover:bg-surface-elevated text-slate-700 dark:text-zinc-200 font-sans font-semibold text-sm transition-colors"
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            <span>Về trang chủ</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
