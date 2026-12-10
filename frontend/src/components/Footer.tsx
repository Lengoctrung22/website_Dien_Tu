'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Shield,
  Truck,
  RotateCcw,
  Headphones,
  Mail,
  Phone,
  MapPin,
  ChevronRight,
  Lock,
  X,
} from 'lucide-react';

type PolicyKey = 'warranty' | 'shipping' | 'privacy' | 'payment';

interface PolicyInfo {
  title: string;
  summary: string;
  points: string[];
}

const POLICY_DETAILS: Record<PolicyKey, PolicyInfo> = {
  warranty: {
    title: 'Chính sách bảo hành 24 tháng',
    summary: 'Tất cả sản phẩm phần cứng phân phối tại TechGear Pro được bảo hành chính hãng 24 tháng.',
    points: [
      'Đổi mới 1-đổi-1 trong 7 ngày đầu nếu phát sinh lỗi kỹ thuật từ nhà sản xuất.',
      'Tiếp nhận bảo hành trực tiếp tại trung tâm TechGear hoặc qua chuyển phát nhanh toàn quốc.',
      'Hỗ trợ kiểm tra tình trạng đơn hàng và thông tin bảo hành qua trang Tra cứu đơn hàng.',
    ],
  },
  shipping: {
    title: 'Chính sách vận chuyển & kiểm hàng',
    summary: 'Giao hàng toàn quốc nhanh chóng, đóng gói chống sốc tiêu chuẩn cho thiết bị màn hình và gaming gear.',
    points: [
      'Miễn phí vận chuyển cho đơn hàng từ 1.000.000₫ trở lên.',
      'Giao hỏa tốc nội thành trong 2 giờ đối với đơn xác nhận trước 19:00.',
      'Khách hàng được kiểm tra ngoại quan hộp và niêm phong trước khi ký nhận.',
    ],
  },
  privacy: {
    title: 'Bảo mật thông tin khách hàng',
    summary: 'TechGear Pro chỉ thu thập thông tin cần thiết để xử lý đơn hàng, giao nhận và hỗ trợ bảo hành.',
    points: [
      'Thông tin liên hệ và địa chỉ giao hàng chỉ phục vụ việc xác nhận đơn và vận chuyển.',
      'Phiên đăng nhập và dữ liệu tài khoản được bảo vệ theo chuẩn bảo mật hiện hành.',
      'Không chia sẻ thông tin cá nhân của khách hàng cho bên thứ ba ngoài đơn vị vận chuyển.',
    ],
  },
  payment: {
    title: 'Hướng dẫn thanh toán COD, VNPAY & VietQR',
    summary: 'Hỗ trợ linh hoạt thanh toán khi nhận hàng (COD) và thanh toán trực tuyến qua VietQR / VNPAY.',
    points: [
      'COD: Thanh toán tiền mặt hoặc chuyển khoản trực tiếp cho nhân viên giao hàng khi nhận kiện.',
      'VietQR: Quét mã QR ngân hàng với đúng số tiền và nội dung đơn hàng để xác nhận nhanh chóng.',
      'VNPAY: Thanh toán qua cổng VNPAY hỗ trợ thẻ ATM nội địa, ứng dụng ngân hàng và thẻ quốc tế.',
    ],
  },
};

export default function Footer() {
  const [activePolicy, setActivePolicy] = useState<PolicyKey | null>(null);
  const dialogTitleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!activePolicy) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const rafId = requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setActivePolicy(null);
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey) {
          if (
            document.activeElement === first ||
            !dialogRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (
            document.activeElement === last ||
            !dialogRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
    };
  }, [activePolicy]);

  const currentPolicy = activePolicy ? POLICY_DETAILS[activePolicy] : null;

  return (
    <footer className="bg-surface-elevated dark:bg-surface-canvas text-slate-700 dark:text-zinc-300 border-t hairline-border relative transition-colors font-sans">
      {/* 4 Feature Highlights Grid */}
      <div className="border-b hairline-border">
        <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <div className="flex items-center gap-3.5 p-4 rounded-xl bg-surface-card border hairline-border shadow-sm">
            <div className="w-10 h-10 rounded-lg bg-sky-600/10 dark:bg-sky-400/10 border border-sky-600/20 dark:border-sky-400/20 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
              <Shield className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900 dark:text-zinc-100 text-sm">
                Chính hãng 100%
              </h4>
              <p className="text-xs text-muted-foreground mt-0.5">
                Bảo hành 24 tháng toàn diện
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-4 rounded-xl bg-surface-card border hairline-border shadow-sm">
            <div className="w-10 h-10 rounded-lg bg-sky-600/10 dark:bg-sky-400/10 border border-sky-600/20 dark:border-sky-400/20 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
              <Truck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900 dark:text-zinc-100 text-sm">
                Giao hàng hỏa tốc
              </h4>
              <p className="text-xs text-muted-foreground mt-0.5">
                Miễn phí đơn từ 1.000.000₫
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-4 rounded-xl bg-surface-card border hairline-border shadow-sm">
            <div className="w-10 h-10 rounded-lg bg-sky-600/10 dark:bg-sky-400/10 border border-sky-600/20 dark:border-sky-400/20 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
              <RotateCcw className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900 dark:text-zinc-100 text-sm">
                Đổi mới trong 7 ngày
              </h4>
              <p className="text-xs text-muted-foreground mt-0.5">
                Lỗi 1-đổi-1 phần cứng tức thì
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-4 rounded-xl bg-surface-card border hairline-border shadow-sm">
            <div className="w-10 h-10 rounded-lg bg-sky-600/10 dark:bg-sky-400/10 border border-sky-600/20 dark:border-sky-400/20 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
              <Headphones className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900 dark:text-zinc-100 text-sm">
                Tư vấn chuyên sâu
              </h4>
              <p className="text-xs text-muted-foreground mt-0.5">
                Tối ưu cấu hình gear phù hợp
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Columns */}
      <div className="max-w-7xl mx-auto px-4 py-12 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        {/* Column 1: Brand & Contact Info */}
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-surface-card border hairline-border flex items-center justify-center shadow-sm">
              <span className="font-sans font-extrabold text-sm tracking-tight text-sky-700 dark:text-sky-400">
                TG
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-lg text-slate-900 dark:text-zinc-100 tracking-tight">
                TECH<span className="text-sky-700 dark:text-sky-400">GEAR</span>
              </span>
              <span className="text-[11px] font-sans font-semibold px-1.5 py-0.5 rounded border hairline-border bg-surface-card text-slate-700 dark:text-zinc-300">
                PRO
              </span>
            </div>
          </div>

          <p className="text-sm text-muted-foreground leading-relaxed">
            Hệ thống phân phối thiết bị máy tính, phụ kiện gaming gear và màn hình chuyên dụng chính hãng tại Việt Nam.
          </p>

          <div className="space-y-2.5 pt-1 text-sm text-slate-600 dark:text-zinc-400">
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>Tòa nhà TechTower, 120 Cầu Giấy, Hà Nội</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
              <span>
                Hotline:{' '}
                <strong className="text-slate-900 dark:text-zinc-100 font-bold tabular-nums">
                  1900 8888
                </strong>{' '}
                (08:00 - 21:30)
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
              <span>support@techgear.vn</span>
            </div>
          </div>
        </div>

        {/* Column 2: Danh Mục Sản Phẩm */}
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-zinc-100 mb-3">
            Danh mục sản phẩm
          </h4>
          <ul className="space-y-1 text-sm text-slate-600 dark:text-zinc-400">
            <li>
              <Link
                href="/products?category=monitor"
                className="min-h-[40px] py-1.5 hover:text-sky-700 dark:hover:text-sky-400 transition-colors inline-flex items-center gap-1.5 group font-medium"
              >
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 group-hover:text-sky-700 dark:group-hover:text-sky-400 transition-colors" aria-hidden="true" />
                Màn hình OLED / 240Hz
              </Link>
            </li>
            <li>
              <Link
                href="/products?category=keyboard"
                className="min-h-[40px] py-1.5 hover:text-sky-700 dark:hover:text-sky-400 transition-colors inline-flex items-center gap-1.5 group font-medium"
              >
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 group-hover:text-sky-700 dark:group-hover:text-sky-400 transition-colors" aria-hidden="true" />
                Bàn phím cơ &amp; Rapid Trigger
              </Link>
            </li>
            <li>
              <Link
                href="/products?category=mouse"
                className="min-h-[40px] py-1.5 hover:text-sky-700 dark:hover:text-sky-400 transition-colors inline-flex items-center gap-1.5 group font-medium"
              >
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 group-hover:text-sky-700 dark:group-hover:text-sky-400 transition-colors" aria-hidden="true" />
                Chuột thi đấu Ultralight
              </Link>
            </li>
            <li>
              <Link
                href="/products?category=headphone"
                className="min-h-[40px] py-1.5 hover:text-sky-700 dark:hover:text-sky-400 transition-colors inline-flex items-center gap-1.5 group font-medium"
              >
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 group-hover:text-sky-700 dark:group-hover:text-sky-400 transition-colors" aria-hidden="true" />
                Tai nghe chống ồn chủ động
              </Link>
            </li>
            <li>
              <Link
                href="/products?isHot=true"
                className="min-h-[40px] py-1.5 hover:text-sky-700 dark:hover:text-sky-400 transition-colors inline-flex items-center gap-1.5 group font-medium"
              >
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 group-hover:text-sky-700 dark:group-hover:text-sky-400 transition-colors" aria-hidden="true" />
                Sản phẩm nổi bật &amp; Bán chạy
              </Link>
            </li>
          </ul>
        </div>

        {/* Column 3: Chính Sách & Hỗ Trợ */}
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-zinc-100 mb-3">
            Chính sách &amp; Hỗ trợ
          </h4>
          <ul className="space-y-1 text-sm text-slate-600 dark:text-zinc-400">
            <li>
              <Link
                href="/order-tracking"
                className="min-h-[40px] py-1.5 hover:text-sky-700 dark:hover:text-sky-400 transition-colors inline-flex items-center gap-1.5 group font-medium"
              >
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 group-hover:text-sky-700 dark:group-hover:text-sky-400 transition-colors" aria-hidden="true" />
                Tra cứu tiến trình đơn hàng
              </Link>
            </li>
            <li>
              <button
                type="button"
                onClick={() => setActivePolicy('warranty')}
                className="min-h-[40px] py-1.5 text-left hover:text-sky-700 dark:hover:text-sky-400 transition-colors inline-flex items-center gap-1.5 group font-medium"
              >
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 group-hover:text-sky-700 dark:group-hover:text-sky-400 transition-colors" aria-hidden="true" />
                Chính sách bảo hành 24 tháng
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => setActivePolicy('shipping')}
                className="min-h-[40px] py-1.5 text-left hover:text-sky-700 dark:hover:text-sky-400 transition-colors inline-flex items-center gap-1.5 group font-medium"
              >
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 group-hover:text-sky-700 dark:group-hover:text-sky-400 transition-colors" aria-hidden="true" />
                Chính sách vận chuyển &amp; kiểm hàng
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => setActivePolicy('privacy')}
                className="min-h-[40px] py-1.5 text-left hover:text-sky-700 dark:hover:text-sky-400 transition-colors inline-flex items-center gap-1.5 group font-medium"
              >
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 group-hover:text-sky-700 dark:group-hover:text-sky-400 transition-colors" aria-hidden="true" />
                Bảo mật thông tin khách hàng
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => setActivePolicy('payment')}
                className="min-h-[40px] py-1.5 text-left hover:text-sky-700 dark:hover:text-sky-400 transition-colors inline-flex items-center gap-1.5 group font-medium"
              >
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 group-hover:text-sky-700 dark:group-hover:text-sky-400 transition-colors" aria-hidden="true" />
                Hướng dẫn thanh toán COD / VietQR / VNPAY
              </button>
            </li>
          </ul>
        </div>

        {/* Column 4: Phương Thức Thanh Toán & Bảo Mật */}
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-zinc-100 mb-4">
            Thanh toán &amp; Bảo mật
          </h4>
          <p className="text-sm text-muted-foreground mb-3">
            Hỗ trợ các phương thức thanh toán phổ biến và minh bạch:
          </p>
          <div className="grid grid-cols-3 gap-2">
            <div className="p-2.5 rounded-lg bg-surface-card border hairline-border text-center text-xs font-semibold text-emerald-700 dark:text-emerald-400 shadow-sm">
              COD
            </div>
            <div className="p-2.5 rounded-lg bg-surface-card border hairline-border text-center text-xs font-semibold text-sky-700 dark:text-sky-400 shadow-sm">
              VNPAY
            </div>
            <div className="p-2.5 rounded-lg bg-surface-card border hairline-border text-center text-xs font-semibold text-slate-800 dark:text-zinc-200 shadow-sm">
              VietQR
            </div>
          </div>
          <div className="mt-4 p-3 rounded-lg bg-surface-card border hairline-border text-xs text-slate-600 dark:text-zinc-400 flex items-center gap-2.5 shadow-sm">
            <Lock className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
            <span>Thanh toán an toàn qua VNPAY, VietQR và COD</span>
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="border-t hairline-border">
        <div className="py-6 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
          <p>© 2026 TechGear Pro. Hệ thống thiết bị máy tính &amp; phụ kiện chính hãng.</p>
          <p>Hỗ trợ khách hàng: 08:00 – 21:30 hằng ngày</p>
        </div>
      </div>

      {/* Policy Information Dialog */}
      {currentPolicy && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center p-4"
          role="presentation"
        >
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setActivePolicy(null)}
            aria-hidden="true"
          />
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={dialogTitleId}
            className="relative z-10 w-full max-w-lg rounded-xl bg-white dark:bg-surface-card border hairline-border p-6 shadow-2xl text-slate-900 dark:text-zinc-100"
          >
            <div className="flex items-start justify-between gap-4">
              <h3 id={dialogTitleId} className="text-lg font-bold text-slate-900 dark:text-zinc-100">
                {currentPolicy.title}
              </h3>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={() => setActivePolicy(null)}
                aria-label="Đóng thông tin chính sách"
                className="min-w-[40px] min-h-[40px] -mr-2 -mt-2 rounded-lg inline-flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-surface-elevated transition-colors shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-2 text-sm text-slate-600 dark:text-zinc-400 leading-relaxed">
              {currentPolicy.summary}
            </p>

            <ul className="mt-4 space-y-2.5 text-sm text-slate-700 dark:text-zinc-300">
              {currentPolicy.points.map((point) => (
                <li key={point} className="flex items-start gap-2.5">
                  <span className="mt-2 w-1.5 h-1.5 rounded-full bg-sky-600 dark:bg-sky-400 shrink-0" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
              <Link
                href="/order-tracking"
                onClick={() => setActivePolicy(null)}
                className="min-h-[44px] px-4 py-2.5 rounded-lg border hairline-border bg-surface-card hover:bg-surface-elevated text-sm font-semibold text-slate-700 dark:text-zinc-200 inline-flex items-center justify-center transition-colors"
              >
                Tra cứu đơn hàng
              </Link>
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                className="min-h-[44px] px-4 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 text-sm font-semibold transition-colors"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
