'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { LogIn, Key, Mail, ShieldAlert, Eye, EyeOff, Loader2 } from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import GoogleLoginButton from '@/components/GoogleLoginButton';

const HAS_GOOGLE_OAUTH = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);

export default function LoginPage() {
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const submitAuth = async (endpoint: string, body: Record<string, string>) => {
    setErrorMsg(null);
    setLoading(true);

    try {
      const res = await fetchApi(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });

      if (res.success && res.data) {
        setAuth(res.data.user, res.data.token);
        if (
          res.data.user.role === 'admin' ||
          res.data.user.role === 'staff' ||
          res.data.user.role === 'orders' ||
          res.data.user.role === 'warehouse'
        ) {
          router.push('/admin');
        } else {
          router.push('/');
        }
      } else {
        setErrorMsg(res.message || 'Đăng nhập không thành công');
      }
    } catch {
      setErrorMsg('Không thể kết nối tới hệ thống xác thực');
    }
    setLoading(false);
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    submitAuth('/auth/login', { email, password });
  };

  const handleGoogleCredential = (credential: string) => {
    submitAuth('/auth/google', { credential });
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 space-y-6 font-sans">
      <div className="text-center space-y-2.5">
        <div className="w-12 h-12 rounded-xl bg-sky-700/10 dark:bg-sky-400/15 border border-sky-700/20 dark:border-sky-400/25 text-sky-700 dark:text-sky-400 mx-auto flex items-center justify-center">
          <LogIn className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-zinc-100 tracking-tight">
          Đăng nhập tài khoản
        </h1>
        <p className="text-sm text-slate-600 dark:text-zinc-400 font-medium">
          Chào mừng bạn quay trở lại TechGear Pro
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300 font-medium flex items-center gap-2.5"
        >
          <ShieldAlert className="w-4 h-4 flex-shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form
        onSubmit={handleLogin}
        className="rounded-xl border hairline-border bg-surface-card surface-bevel p-6 sm:p-8 shadow-sm space-y-4"
      >
        <div>
          <label
            htmlFor="login-email"
            className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
          >
            Email đăng nhập
          </label>
          <div className="relative">
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              placeholder="email@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-base sm:text-sm font-sans font-medium rounded-lg bg-surface-elevated border hairline-border text-slate-900 dark:text-zinc-100 placeholder:text-slate-600 dark:placeholder:text-zinc-400 focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
            />
            <Mail className="w-4 h-4 text-slate-500 dark:text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <label
              htmlFor="login-password"
              className="text-sm font-semibold text-slate-800 dark:text-zinc-200"
            >
              Mật khẩu
            </label>
            <Link
              href="/auth/forgot-password"
              className="text-xs sm:text-sm font-semibold text-sky-700 dark:text-sky-400 hover:underline min-h-[40px] inline-flex items-center"
            >
              Quên mật khẩu?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full min-h-[44px] pl-10 pr-12 py-2.5 text-base sm:text-sm font-sans font-medium rounded-lg bg-surface-elevated border hairline-border text-slate-900 dark:text-zinc-100 placeholder:text-slate-600 dark:placeholder:text-zinc-400 focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
            />
            <Key className="w-4 h-4 text-slate-500 dark:text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              aria-pressed={showPassword}
              className="w-10 h-10 rounded-lg absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors"
            >
              {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-sans font-semibold text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 transition-colors"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          <span>{loading ? 'Đang xác thực...' : 'Đăng nhập'}</span>
        </button>

        {HAS_GOOGLE_OAUTH && (
          <GoogleLoginButton onCredential={handleGoogleCredential} onError={setErrorMsg} />
        )}

        <div className="pt-2 text-center text-sm text-slate-600 dark:text-zinc-400 font-medium">
          Chưa có tài khoản?{' '}
          <Link
            href="/auth/register"
            className="inline-flex items-center min-h-[40px] font-semibold text-sky-700 dark:text-sky-400 hover:underline"
          >
            Đăng ký ngay
          </Link>
        </div>
      </form>
    </div>
  );
}
