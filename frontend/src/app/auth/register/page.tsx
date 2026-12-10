'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { UserPlus, User, Mail, Key, Phone, ShieldAlert, Eye, EyeOff, Loader2 } from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import GoogleLoginButton from '@/components/GoogleLoginButton';

const HAS_GOOGLE_OAUTH = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);

export default function RegisterPage() {
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();
    const trimmedPassword = password.trim();

    if (!trimmedName) {
      setErrorMsg('Vui lòng nhập họ và tên hợp lệ');
      return;
    }

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Vui lòng nhập địa chỉ email hợp lệ');
      return;
    }

    if (!trimmedPassword || trimmedPassword.length < 6) {
      setErrorMsg('Mật khẩu phải có ít nhất 6 ký tự và không chỉ gồm khoảng trắng');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Mật khẩu xác nhận không khớp');
      return;
    }

    setLoading(true);
    try {
      const res = await fetchApi('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: trimmedName,
          email: trimmedEmail,
          password,
          phone: trimmedPhone,
        }),
      });

      if (res.success && res.data) {
        setAuth(res.data.user, res.data.token);
        router.push('/');
      } else {
        setErrorMsg(res.message || 'Đăng ký thất bại');
      }
    } catch {
      setErrorMsg('Lỗi kết nối máy chủ');
    }
    setLoading(false);
  };

  const handleGoogleCredential = async (credential: string) => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetchApi('/auth/google', {
        method: 'POST',
        body: JSON.stringify({ credential }),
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
        setErrorMsg(res.message || 'Đăng ký bằng Google không thành công');
      }
    } catch {
      setErrorMsg('Không thể kết nối tới hệ thống xác thực');
    }
    setLoading(false);
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 space-y-6 font-sans">
      <div className="text-center space-y-2.5">
        <div className="w-12 h-12 rounded-xl bg-sky-700/10 dark:bg-sky-400/15 border border-sky-700/20 dark:border-sky-400/25 text-sky-700 dark:text-sky-400 mx-auto flex items-center justify-center">
          <UserPlus className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-zinc-100 tracking-tight">
          Tạo tài khoản mới
        </h1>
        <p className="text-sm text-slate-600 dark:text-zinc-400 font-medium">
          Đăng ký thành viên để nhận ưu đãi và theo dõi đơn hàng tại TechGear Pro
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
        noValidate
        onSubmit={handleRegister}
        className="rounded-xl border hairline-border bg-surface-card surface-bevel p-6 sm:p-8 shadow-sm space-y-4"
      >
        <div>
          <label
            htmlFor="register-fullname"
            className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
          >
            Họ và tên <span className="text-rose-600 dark:text-rose-400">*</span>
          </label>
          <div className="relative">
            <input
              id="register-fullname"
              type="text"
              required
              autoComplete="name"
              placeholder="Nguyễn Văn A"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-base sm:text-sm font-sans font-medium rounded-lg bg-surface-elevated border hairline-border text-slate-900 dark:text-zinc-100 placeholder:text-slate-600 dark:placeholder:text-zinc-400 focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
            />
            <User className="w-4 h-4 text-slate-500 dark:text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          </div>
        </div>

        <div>
          <label
            htmlFor="register-email"
            className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
          >
            Email <span className="text-rose-600 dark:text-rose-400">*</span>
          </label>
          <div className="relative">
            <input
              id="register-email"
              type="email"
              required
              autoComplete="email"
              placeholder="example@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-base sm:text-sm font-sans font-medium rounded-lg bg-surface-elevated border hairline-border text-slate-900 dark:text-zinc-100 placeholder:text-slate-600 dark:placeholder:text-zinc-400 focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
            />
            <Mail className="w-4 h-4 text-slate-500 dark:text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          </div>
        </div>

        <div>
          <label
            htmlFor="register-phone"
            className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
          >
            Số điện thoại
          </label>
          <div className="relative">
            <input
              id="register-phone"
              type="tel"
              autoComplete="tel"
              placeholder="0912345678"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-base sm:text-sm font-sans font-medium rounded-lg bg-surface-elevated border hairline-border text-slate-900 dark:text-zinc-100 placeholder:text-slate-600 dark:placeholder:text-zinc-400 focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
            />
            <Phone className="w-4 h-4 text-slate-500 dark:text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          </div>
        </div>

        <div>
          <label
            htmlFor="register-password"
            className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
          >
            Mật khẩu <span className="text-rose-600 dark:text-rose-400">*</span>
          </label>
          <div className="relative">
            <input
              id="register-password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={6}
              autoComplete="new-password"
              placeholder="Ít nhất 6 ký tự"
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

        <div>
          <label
            htmlFor="register-confirm-password"
            className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
          >
            Xác nhận mật khẩu <span className="text-rose-600 dark:text-rose-400">*</span>
          </label>
          <div className="relative">
            <input
              id="register-confirm-password"
              type={showConfirmPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu..."
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full min-h-[44px] pl-10 pr-12 py-2.5 text-base sm:text-sm font-sans font-medium rounded-lg bg-surface-elevated border hairline-border text-slate-900 dark:text-zinc-100 placeholder:text-slate-600 dark:placeholder:text-zinc-400 focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
            />
            <Key className="w-4 h-4 text-slate-500 dark:text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              aria-label={showConfirmPassword ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'}
              aria-pressed={showConfirmPassword}
              className="w-10 h-10 rounded-lg absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors"
            >
              {showConfirmPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-sans font-semibold text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 transition-colors"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          <span>{loading ? 'Đang tạo tài khoản...' : 'Đăng ký tài khoản'}</span>
        </button>

        {HAS_GOOGLE_OAUTH && (
          <GoogleLoginButton text="signup_with" onCredential={handleGoogleCredential} onError={setErrorMsg} />
        )}

        <div className="pt-2 text-center text-sm text-slate-600 dark:text-zinc-400 font-medium">
          Đã có tài khoản?{' '}
          <Link
            href="/auth/login"
            className="inline-flex items-center min-h-[40px] font-semibold text-sky-700 dark:text-sky-400 hover:underline"
          >
            Đăng nhập
          </Link>
        </div>
      </form>
    </div>
  );
}
