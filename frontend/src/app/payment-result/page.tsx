'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import confetti from 'canvas-confetti';
import {
  CheckCircle,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  CreditCard,
  Building2,
} from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { formatVND } from '@/lib/utils';

interface OrderResultDetails {
  paymentMethod?: string;
  paymentStatus?: string;
  orderStatus?: string;
  totalAmount?: number;
  customerInfo?: {
    phone?: string;
  };
}

function triggerSuccessConfetti() {
  if (typeof window === 'undefined') return;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!prefersReducedMotion) {
    confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
  }
}

function PaymentResultContent() {
  const searchParams = useSearchParams();

  const orderCode = searchParams.get('orderCode') || searchParams.get('vnp_TxnRef') || '';
  const isNotifiedParam = searchParams.get('notified') === 'true';
  const paymentUrl = searchParams.get('paymentUrl');
  const hasVnpResponse = searchParams.has('vnp_ResponseCode');
  const hasParamsToVerify = hasVnpResponse || Boolean(orderCode);

  const [status, setStatus] = useState<'pending' | 'success' | 'notified' | 'failed'>(
    hasParamsToVerify ? 'pending' : 'failed'
  );
  const [orderDetails, setOrderDetails] = useState<OrderResultDetails | null>(null);
  const [loading, setLoading] = useState(hasParamsToVerify);
  const [message, setMessage] = useState(
    hasParamsToVerify ? '' : 'Không tìm thấy mã đơn hàng hoặc thông tin giao dịch để kiểm tra.'
  );

  // Process payment result & verification
  useEffect(() => {
    if (!hasParamsToVerify) return;
    let isMounted = true;

    async function verifyPayment() {
      if (hasVnpResponse) {
        try {
          const res = await fetchApi<OrderResultDetails>(
            `/orders/payment/vnpay-return?${searchParams.toString()}`
          );
          if (!isMounted) return;
          if (res.success && res.data) {
            setStatus('success');
            setMessage('Giao dịch thanh toán qua cổng VNPAY đã được ghi nhận thành công!');
            setOrderDetails(res.data);
            triggerSuccessConfetti();
          } else {
            setStatus('failed');
            setMessage(
              res.message || 'Giao dịch qua VNPAY không thành công hoặc chữ ký không hợp lệ.'
            );
            if (res.data) setOrderDetails(res.data);
          }
        } catch {
          if (!isMounted) return;
          setStatus('failed');
          setMessage('Không thể kết nối đến máy chủ để xác thực giao dịch VNPAY.');
        } finally {
          if (isMounted) setLoading(false);
        }
      } else if (orderCode) {
        try {
          let storedPhone = '';
          if (typeof window !== 'undefined') {
            try {
              storedPhone = sessionStorage.getItem(`tg_order_phone_${orderCode}`) || '';
            } catch {}
          }
          const endpoint = storedPhone
            ? `/orders/${orderCode}?phone=${encodeURIComponent(storedPhone)}`
            : `/orders/${orderCode}`;
          const res = await fetchApi<OrderResultDetails>(endpoint);
          if (!isMounted) return;
          if (res.success && res.data) {
            const ord = res.data;
            setOrderDetails(ord);

            if (ord.paymentStatus === 'paid') {
              setStatus('success');
              setMessage('Đơn hàng đã được xác nhận thanh toán thành công!');
              triggerSuccessConfetti();
            } else if (
              isNotifiedParam ||
              (ord.paymentMethod === 'ONLINE' && ord.orderStatus === 'processing')
            ) {
              setStatus('notified');
              setMessage(
                'Chúng tôi đã tiếp nhận thông báo chuyển khoản của bạn. Đơn hàng đang chờ nhân viên TechGear đối soát và duyệt thanh toán.'
              );
              triggerSuccessConfetti();
            } else if (ord.paymentStatus === 'failed') {
              setStatus('failed');
              setMessage('Giao dịch thanh toán không thành công.');
            } else {
              setStatus('pending');
              setMessage(
                'Đơn hàng đang chờ thanh toán. Quý khách vui lòng quét mã VietQR MB Bank để hoàn tất.'
              );
            }
          } else {
            setStatus('failed');
            setMessage(res.message || 'Không tìm thấy thông tin đơn hàng cần xác thực.');
          }
        } catch {
          if (!isMounted) return;
          setStatus('failed');
          setMessage('Không thể kết nối đến máy chủ để kiểm tra trạng thái thanh toán.');
        } finally {
          if (isMounted) setLoading(false);
        }
      }
    }

    verifyPayment();
    return () => {
      isMounted = false;
    };
  }, [searchParams, hasVnpResponse, hasParamsToVerify, orderCode, isNotifiedParam]);

  const safePaymentUrl = (() => {
    if (!paymentUrl) return null;
    const trimmed = paymentUrl.trim();
    if (!trimmed || trimmed.includes('\\') || /[\u0000-\u001F\u007F]/.test(trimmed)) {
      return null;
    }
    if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.startsWith('/\\')) {
      try {
        const resolved = new URL(trimmed, 'http://localhost');
        if (resolved.origin === 'http://localhost') {
          return trimmed;
        }
      } catch {
        return null;
      }
      return null;
    }
    try {
      const parsed = new URL(trimmed);
      if (
        parsed.protocol === 'https:' &&
        (parsed.hostname.endsWith('.vnpayment.vn') || parsed.hostname === 'vnpayment.vn')
      ) {
        return parsed.toString();
      }
    } catch {}
    return null;
  })();

  return (
    <div className="max-w-3xl mx-auto px-4 py-12 sm:py-16 font-sans">
      <div className="rounded-xl border hairline-border bg-surface-card surface-bevel p-6 sm:p-10 shadow-sm space-y-7 text-center">
        {/* Status Icon */}
        <div className="flex justify-center">
          {loading ? (
            <div className="w-20 h-20 rounded-full bg-surface-elevated text-sky-700 dark:text-sky-400 flex items-center justify-center ring-8 ring-sky-500/10">
              <Clock className="w-10 h-10 animate-spin" aria-hidden="true" />
            </div>
          ) : status === 'success' ? (
            <div className="w-20 h-20 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 flex items-center justify-center ring-8 ring-emerald-500/10">
              <CheckCircle className="w-10 h-10" aria-hidden="true" />
            </div>
          ) : status === 'notified' ? (
            <div className="w-20 h-20 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-400 flex items-center justify-center ring-8 ring-sky-500/15">
              <CheckCircle2 className="w-10 h-10" aria-hidden="true" />
            </div>
          ) : status === 'failed' ? (
            <div className="w-20 h-20 rounded-full bg-rose-500/10 text-rose-700 dark:text-rose-400 flex items-center justify-center ring-8 ring-rose-500/10">
              <XCircle className="w-10 h-10" aria-hidden="true" />
            </div>
          ) : (
            <div className="w-20 h-20 rounded-full bg-surface-elevated text-amber-700 dark:text-amber-400 flex items-center justify-center ring-8 ring-amber-500/10">
              <Clock className="w-10 h-10" aria-hidden="true" />
            </div>
          )}
        </div>

        {/* Status Pill for Notified Transfer */}
        {!loading && status === 'notified' && (
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs sm:text-sm font-semibold">
            <Clock className="w-4 h-4" aria-hidden="true" />
            <span>Đã tiếp nhận chuyển khoản · Đang đối soát</span>
          </div>
        )}

        {/* Title & Message */}
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-zinc-100">
            {loading
              ? 'Đang xác thực giao dịch...'
              : status === 'success'
              ? 'Thanh toán thành công!'
              : status === 'notified'
              ? 'Đã tiếp nhận thông báo chuyển khoản!'
              : status === 'failed'
              ? 'Thanh toán chưa hoàn tất'
              : 'Chờ xác nhận thanh toán trực tuyến'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-300 max-w-md mx-auto leading-relaxed">
            {message ||
              'Đơn hàng của bạn đã được khởi tạo trong hệ thống. Vui lòng hoàn tất thanh toán để chúng tôi tiến hành xử lý và giao hàng.'}
          </p>
        </div>

        {/* Order Details Card */}
        {orderCode && (
          <div className="p-5 rounded-xl bg-surface-elevated border hairline-border max-w-md mx-auto text-left text-sm space-y-3">
            <div className="flex justify-between gap-3">
              <span className="text-slate-600 dark:text-zinc-400 font-medium shrink-0">Mã đơn hàng:</span>
              <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-zinc-100 break-all text-right">
                #{orderCode}
              </span>
            </div>
            <div className="flex justify-between items-center gap-3">
              <span className="text-slate-600 dark:text-zinc-400 font-medium">Phương thức:</span>
              <span className="font-semibold text-slate-800 dark:text-zinc-200 flex items-center gap-1.5">
                {orderDetails?.paymentMethod === 'ONLINE' ? (
                  <>
                    <Building2 className="w-4 h-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
                    <span>VietQR MB Bank</span>
                  </>
                ) : (
                  <span>Thanh toán trực tuyến</span>
                )}
              </span>
            </div>
            {orderDetails?.totalAmount !== undefined && (
              <div className="flex justify-between gap-3">
                <span className="text-slate-600 dark:text-zinc-400 font-medium">Số tiền:</span>
                <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-zinc-100">
                  {formatVND(orderDetails.totalAmount)}
                </span>
              </div>
            )}
            <div className="flex flex-wrap justify-between items-center gap-2 pt-2.5 border-t hairline-border">
              <span className="text-slate-600 dark:text-zinc-400 font-medium">
                Trạng thái thanh toán:
              </span>
              <span
                className={`font-semibold text-xs px-2.5 py-1 rounded-md ${
                  status === 'success'
                    ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30'
                    : status === 'notified'
                    ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30'
                    : status === 'failed'
                    ? 'bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-500/30'
                    : 'bg-surface-card border hairline-border text-slate-700 dark:text-zinc-300'
                }`}
              >
                {status === 'success'
                  ? 'Đã thanh toán'
                  : status === 'notified'
                  ? 'Chờ đối soát chuyển khoản'
                  : status === 'failed'
                  ? 'Chưa thanh toán'
                  : 'Chờ thanh toán'}
              </span>
            </div>
          </div>
        )}

        {/* Real VNPAY Redirect Button if pending */}
        {!loading && status === 'pending' && safePaymentUrl && (
          <div className="pt-1 flex justify-center">
            <a
              href={safePaymentUrl}
              className="min-h-[44px] px-6 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-semibold text-sm shadow-sm inline-flex items-center gap-2 transition-colors"
            >
              <CreditCard className="w-4 h-4" aria-hidden="true" />
              <span>Tiếp tục thanh toán qua VNPAY</span>
            </a>
          </div>
        )}

        {/* Return to QR button if still pending */}
        {!loading && status === 'pending' && orderCode && (
          <div className="pt-1 flex justify-center">
            <Link
              href={`/payment-qr?orderCode=${orderCode}`}
              className="min-h-[44px] px-6 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 text-sm font-semibold inline-flex items-center justify-center transition-colors shadow-sm"
            >
              Xem lại mã VietQR MB Bank
            </Link>
          </div>
        )}

        {/* Next Actions */}
        <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3 pt-4 border-t hairline-border">
          {orderCode && (
            <Link
              href={`/order-tracking?orderCode=${orderCode}${
                orderDetails?.customerInfo?.phone && !String(orderDetails.customerInfo.phone).includes('*')
                  ? `&phone=${encodeURIComponent(orderDetails.customerInfo.phone)}`
                  : ''
              }`}
              className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 text-sm font-semibold shadow-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <span>Tra cứu tiến trình đơn hàng</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          )}

          <Link
            href="/"
            className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-lg bg-surface-elevated hover:bg-surface-subtle text-slate-800 dark:text-zinc-200 text-sm font-semibold border hairline-border inline-flex items-center justify-center transition-colors"
          >
            Về trang chủ
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function PaymentResultPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-sm text-slate-700 dark:text-zinc-300 font-sans font-medium">
          Đang tải kết quả thanh toán...
        </div>
      }
    >
      <PaymentResultContent />
    </Suspense>
  );
}
