'use client';
 
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  KeyRound,
  Mail,
  Key,
  ShieldAlert,
  ArrowLeft,
  CheckCircle2,
  RotateCcw,
  Eye,
  EyeOff,
  Info,
  Loader2,
} from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);
  const redirectTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // 60-second countdown timer for resending OTP
  const [countdown, setCountdown] = useState<number>(0);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (countdown > 0) {
      timer = setTimeout(() => {
        setCountdown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  // Step 1: Send OTP to email
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Vui lòng nhập địa chỉ email hợp lệ');
      return;
    }

    setLoading(true);
    try {
      const res = await fetchApi('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail }),
      });

      if (res.success) {
        setEmail(cleanEmail);
        setStep(2);
        setCountdown(60);
        setSuccessMsg(
          res.message || 'Mã xác thực OTP đã được gửi đến email của bạn (có hiệu lực trong 10 phút).'
        );
      } else {
        setErrorMsg(res.message || 'Không thể gửi mã xác thực. Vui lòng kiểm tra lại email.');
      }
    } catch {
      setErrorMsg('Không thể kết nối tới hệ thống. Vui lòng thử lại sau.');
    } finally {
      setLoading(false);
    }
  };

  // Resend OTP in Step 2
  const handleResendOtp = async () => {
    if (countdown > 0 || resending || loading) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    setResending(true);

    try {
      const res = await fetchApi('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });

      if (res.success) {
        setCountdown(60);
        setSuccessMsg('Mã OTP mới đã được gửi lại vào email của bạn!');
      } else {
        setErrorMsg(res.message || 'Không thể gửi lại mã OTP. Vui lòng thử lại sau.');
      }
    } catch {
      setErrorMsg('Không thể kết nối tới hệ thống. Vui lòng thử lại sau.');
    } finally {
      setResending(false);
    }
  };

  // Step 2: Verify OTP and reset password
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanOtp = otp.trim();
    if (!cleanOtp) {
      setErrorMsg('Vui lòng nhập mã xác thực OTP 6 số');
      return;
    }

    if (cleanOtp.length !== 6) {
      setErrorMsg('Mã OTP phải có đúng 6 chữ số');
      return;
    }

    const trimmedNewPassword = newPassword.trim();
    if (!trimmedNewPassword || trimmedNewPassword.length < 6) {
      setErrorMsg('Mật khẩu mới phải có tối thiểu 6 ký tự và không chỉ gồm khoảng trắng');
      return;
    }

    if (newPassword.length > 128) {
      setErrorMsg('Mật khẩu mới không được vượt quá 128 ký tự');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Mật khẩu xác nhận không khớp với mật khẩu mới');
      return;
    }

    setLoading(true);
    try {
      const res = await fetchApi('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          otp: cleanOtp,
          newPassword,
        }),
      });

      if (res.success && res.data) {
        setSuccessMsg('Đặt lại mật khẩu thành công! Đang đăng nhập và chuyển hướng...');
        setAuth(res.data.user, res.data.token);

        redirectTimerRef.current = setTimeout(() => {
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
        }, 1200);
      } else {
        setErrorMsg(res.message || 'Không thể đặt lại mật khẩu. Vui lòng kiểm tra lại mã OTP.');
      }
    } catch {
      setErrorMsg('Không thể kết nối tới máy chủ. Vui lòng thử lại sau.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 space-y-6 font-sans">
      {/* Header */}
      <div className="text-center space-y-2.5">
        <div className="w-12 h-12 rounded-xl bg-sky-700/10 dark:bg-sky-400/15 border border-sky-700/20 dark:border-sky-400/25 text-sky-700 dark:text-sky-400 mx-auto flex items-center justify-center">
          <KeyRound className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-zinc-100 tracking-tight">
          {step === 1 ? 'Quên mật khẩu' : 'Đặt lại mật khẩu'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-zinc-400 font-medium max-w-xs mx-auto">
          {step === 1
            ? 'Nhập địa chỉ email đăng ký để nhận mã OTP lấy lại tài khoản'
            : `Nhập mã xác thực OTP 6 số đã được gửi đến email ${email}`}
        </p>
      </div>

      {/* Notifications */}
      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300 font-medium flex items-center gap-2.5"
        >
          <ShieldAlert className="w-4 h-4 flex-shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-sm text-emerald-700 dark:text-emerald-300 font-medium flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Step 1: Request OTP Form */}
      {step === 1 && (
        <form
          noValidate
          onSubmit={handleRequestOtp}
          className="rounded-xl border hairline-border bg-surface-card surface-bevel p-6 sm:p-8 shadow-sm space-y-5"
        >
          <div>
            <label
              htmlFor="forgot-email"
              className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
            >
              Email tài khoản của bạn
            </label>
            <div className="relative">
              <input
                id="forgot-email"
                type="email"
                required
                autoFocus
                autoComplete="email"
                placeholder="email@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-base sm:text-sm font-sans font-medium rounded-lg bg-surface-elevated border hairline-border text-slate-900 dark:text-zinc-100 placeholder:text-slate-600 dark:placeholder:text-zinc-400 focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
              />
              <Mail className="w-4 h-4 text-slate-500 dark:text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            </div>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-zinc-400">
              Hệ thống sẽ gửi mã xác thực OTP 6 số đến email này để xác nhận danh tính.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-sans font-semibold text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 transition-colors"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Đang gửi mã...</span>
              </>
            ) : (
              <>
                <Mail className="w-4 h-4" aria-hidden="true" />
                <span>Gửi mã xác thực OTP</span>
              </>
            )}
          </button>

          <div className="pt-2 text-center text-sm text-slate-600 dark:text-zinc-400 font-medium">
            <Link
              href="/auth/login"
              className="inline-flex items-center gap-1.5 font-semibold text-sky-700 dark:text-sky-400 hover:underline min-h-[40px]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Quay lại trang đăng nhập</span>
            </Link>
          </div>
        </form>
      )}

      {/* Step 2: Verify OTP and Enter New Password Form */}
      {step === 2 && (
        <form
          noValidate
          onSubmit={handleResetPassword}
          className="rounded-xl border hairline-border bg-surface-card surface-bevel p-6 sm:p-8 shadow-sm space-y-4"
        >
          {/* Email Info Bar */}
          <div className="flex items-center justify-between gap-2 p-3 rounded-lg bg-surface-elevated border hairline-border text-sm">
            <div className="flex items-center gap-2 min-w-0">
              <Mail className="w-4 h-4 text-slate-500 dark:text-zinc-400 flex-shrink-0" aria-hidden="true" />
              <span className="font-sans font-medium text-slate-800 dark:text-zinc-200 truncate">
                {email}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setStep(1);
                setOtp('');
                setNewPassword('');
                setConfirmPassword('');
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className="text-xs sm:text-sm font-semibold text-sky-700 dark:text-sky-400 hover:underline flex-shrink-0 min-h-[40px] inline-flex items-center"
            >
              Thay đổi email
            </button>
          </div>

          {/* OTP Input */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="forgot-otp"
                className="text-sm font-semibold text-slate-800 dark:text-zinc-200"
              >
                Mã xác thực OTP (6 chữ số)
              </label>
              <span className="text-xs text-slate-600 dark:text-zinc-400">Hiệu lực 10 phút</span>
            </div>
            <div className="relative">
              <input
                id="forgot-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                autoFocus
                maxLength={6}
                placeholder="123456"
                value={otp}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                  setOtp(val);
                }}
                className="w-full min-h-[44px] text-center tracking-[0.35em] sm:tracking-[0.5em] text-lg font-mono tabular-nums font-bold py-2.5 px-3 rounded-lg bg-surface-elevated border hairline-border text-slate-900 dark:text-zinc-100 placeholder:text-slate-600 dark:placeholder:text-zinc-400 focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
          </div>

          {/* New Password */}
          <div>
            <label
              htmlFor="forgot-new-password"
              className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
            >
              Mật khẩu mới
            </label>
            <div className="relative">
              <input
                id="forgot-new-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="new-password"
                placeholder="Tối thiểu 6 ký tự"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-12 py-2.5 text-base sm:text-sm font-sans font-medium rounded-lg bg-surface-elevated border hairline-border text-slate-900 dark:text-zinc-100 placeholder:text-slate-600 dark:placeholder:text-zinc-400 focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
              />
              <Key className="w-4 h-4 text-slate-500 dark:text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
                aria-pressed={showPassword}
                className="w-10 h-10 rounded-lg absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
              </button>
            </div>
          </div>

          {/* Confirm New Password */}
          <div>
            <label
              htmlFor="forgot-confirm-password"
              className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
            >
              Xác nhận mật khẩu mới
            </label>
            <div className="relative">
              <input
                id="forgot-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                required
                autoComplete="new-password"
                placeholder="Nhập lại mật khẩu mới"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-12 py-2.5 text-base sm:text-sm font-sans font-medium rounded-lg bg-surface-elevated border hairline-border text-slate-900 dark:text-zinc-100 placeholder:text-slate-600 dark:placeholder:text-zinc-400 focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
              />
              <Key className="w-4 h-4 text-slate-500 dark:text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                aria-label={showConfirmPassword ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'}
                aria-pressed={showConfirmPassword}
                className="w-10 h-10 rounded-lg absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors"
              >
                {showConfirmPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
              </button>
            </div>
          </div>

          {/* Resend Code Button & Countdown */}
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400">
              Không nhận được mã?
            </span>
            {countdown > 0 ? (
              <span className="text-xs sm:text-sm font-medium text-slate-600 dark:text-zinc-400">
                Gửi lại sau{' '}
                <strong className="font-mono tabular-nums text-slate-800 dark:text-zinc-200">
                  {countdown}s
                </strong>
              </span>
            ) : (
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={resending}
                className="text-xs sm:text-sm font-semibold text-sky-700 dark:text-sky-400 hover:underline inline-flex items-center gap-1.5 disabled:opacity-50 min-h-[40px]"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{resending ? 'Đang gửi...' : 'Gửi lại mã OTP'}</span>
              </button>
            )}
          </div>

          {/* Spam Folder Tip Box */}
          <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 text-xs sm:text-sm text-amber-800 dark:text-amber-300 leading-relaxed flex items-start gap-2.5">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" aria-hidden="true" />
            <span>
              <strong>Mẹo:</strong> Nếu không thấy thư trong Hộp thư đến, bạn vui lòng kiểm tra thư mục{' '}
              <strong>Thư rác (Spam)</strong> hoặc tab <strong>Cập nhật / Quảng cáo</strong> trên Gmail.
            </span>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-sans font-semibold text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 transition-colors mt-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Đang xử lý đặt lại...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Đặt lại mật khẩu &amp; đăng nhập</span>
              </>
            )}
          </button>

          <div className="pt-2 text-center text-sm text-slate-600 dark:text-zinc-400 font-medium">
            <Link
              href="/auth/login"
              className="inline-flex items-center gap-1.5 font-semibold text-sky-700 dark:text-sky-400 hover:underline min-h-[40px]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Quay lại trang đăng nhập</span>
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
