'use client';

import { Suspense, useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  QrCode,
  Building2,
  Copy,
  Check,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Clock,
  ShieldCheck,
  RefreshCw,
  Eye,
  CreditCard,
} from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { formatVND } from '@/lib/utils';
import { useToast } from '@/components/ui/Toast';

interface CustomerInfo {
  name: string;
  phone: string;
  address: string;
  note?: string;
}

interface OrderItem {
  productId: string;
  name: string;
  image?: string;
  quantity: number;
  price: number;
  category?: string;
}

interface OrderData {
  _id: string;
  orderCode: string;
  totalAmount: number;
  shippingFee: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  customerInfo: CustomerInfo;
  items: OrderItem[];
  createdAt: string;
}

const BANK_INFO = {
  bankName: 'Ngân hàng Quân Đội (MB Bank)',
  bin: '970422',
  accountNumber: '010253534444',
  accountHolder: 'LE NGOC TRUNG',
};

function PaymentQRContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderCode = searchParams.get('orderCode');
  const { toast } = useToast();

  const [order, setOrder] = useState<OrderData | null>(null);
  const [loading, setLoading] = useState(Boolean(orderCode));
  const [error, setError] = useState<string | null>(
    orderCode ? null : 'Không tìm thấy mã đơn hàng trong đường dẫn.'
  );
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [qrMode, setQrMode] = useState<'dynamic' | 'original'>('dynamic');
  const [qrImageErrorForCode, setQrImageErrorForCode] = useState<string | null>(null);
  const [isNotifying, setIsNotifying] = useState(false);
  const [confirmPhone, setConfirmPhone] = useState('');
  const [needsPhoneInput, setNeedsPhoneInput] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);

  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const confirmPhoneInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    async function loadOrder() {
      await Promise.resolve();
      if (!isMounted) return;

      if (!orderCode) {
        setOrder(null);
        setError('Không tìm thấy mã đơn hàng trong đường dẫn.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      setOrder(null);
      setNeedsPhoneInput(false);
      setPhoneError(null);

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
        const res = await fetchApi<OrderData>(endpoint);
        if (!isMounted) return;
        if (res.success && res.data) {
          setOrder(res.data);
          if (storedPhone) {
            setConfirmPhone(storedPhone);
          } else if (String(res.data.customerInfo?.phone || '').includes('*')) {
            setNeedsPhoneInput(true);
          }
        } else {
          setError(res.message || 'Không thể tải thông tin đơn hàng');
        }
      } catch (err: unknown) {
        if (!isMounted) return;
        setError(err instanceof Error ? err.message : 'Lỗi kết nối máy chủ');
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadOrder();

    return () => {
      isMounted = false;
    };
  }, [orderCode]);

  const markCopied = (fieldId: string, label: string) => {
    setCopiedField(fieldId);
    toast.success(`Đã sao chép ${label}`);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopiedField(null);
    }, 2000);
  };

  const handleCopy = async (text: string, fieldId: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      markCopied(fieldId, label);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      markCopied(fieldId, label);
    }
  };

  const handleNotifyPaid = async () => {
    if (!order) return;

    let phoneToVerify = confirmPhone.trim();
    if (!phoneToVerify && typeof window !== 'undefined') {
      try {
        phoneToVerify = (sessionStorage.getItem(`tg_order_phone_${order.orderCode}`) || '').trim();
      } catch {}
    }
    if (
      !phoneToVerify &&
      order.customerInfo?.phone &&
      !String(order.customerInfo.phone).includes('*')
    ) {
      phoneToVerify = String(order.customerInfo.phone).trim();
    }

    if (needsPhoneInput || String(order.customerInfo?.phone || '').includes('*')) {
      if (!phoneToVerify) {
        const msg = 'Vui lòng nhập số điện thoại đặt hàng để xác nhận chuyển khoản.';
        setPhoneError(msg);
        toast.error(msg);
        confirmPhoneInputRef.current?.focus();
        return;
      }
      const normalizedPhone = phoneToVerify.replace(/[\s.-]/g, '');
      if (!/^(?:\+84[1-9][0-9]{7,9}|0[0-9]{8,10})$/.test(normalizedPhone)) {
        const msg = 'Số điện thoại xác thực chưa đúng định dạng (ví dụ: 0912345678).';
        setPhoneError(msg);
        toast.error(msg);
        confirmPhoneInputRef.current?.focus();
        return;
      }
    }

    setPhoneError(null);
    setIsNotifying(true);
    try {
      const res = await fetchApi(`/orders/${order.orderCode}/notify-paid`, {
        method: 'POST',
        body: JSON.stringify(phoneToVerify ? { phone: phoneToVerify } : {}),
      });

      if (res.success) {
        if (phoneToVerify && typeof window !== 'undefined') {
          try {
            sessionStorage.setItem(`tg_order_phone_${order.orderCode}`, phoneToVerify);
          } catch {}
        }
        toast.success('Đã ghi nhận thông báo chuyển khoản thành công');
        router.push(`/payment-result?orderCode=${order.orderCode}&notified=true`);
      } else {
        setNeedsPhoneInput(true);
        toast.error(res.message || 'Vui lòng nhập số điện thoại đặt hàng để xác nhận');
      }
    } catch (err: unknown) {
      setNeedsPhoneInput(true);
      toast.error(err instanceof Error ? err.message : 'Lỗi kết nối khi gửi thông báo');
    } finally {
      setIsNotifying(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center space-y-4 px-4 font-sans">
        <div className="w-12 h-12 rounded-xl bg-sky-500/10 border border-sky-500/25 flex items-center justify-center">
          <RefreshCw className="w-6 h-6 text-sky-700 dark:text-sky-400 animate-spin" aria-hidden="true" />
        </div>
        <div className="text-center space-y-1">
          <p className="text-sm font-semibold text-slate-800 dark:text-zinc-200">
            Đang tải thông tin thanh toán VietQR MB Bank...
          </p>
          <p className="font-sans text-xs text-slate-600 dark:text-zinc-400">
            Mã đơn:{' '}
            <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-zinc-200">
              {orderCode || '...'}
            </span>
          </p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-md mx-auto my-16 px-4 font-sans">
        <div className="rounded-xl border hairline-border surface-bevel bg-surface-card p-6 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 mx-auto rounded-full bg-rose-500/10 border border-rose-500/25 flex items-center justify-center text-rose-600 dark:text-rose-400">
            <AlertCircle className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-zinc-100">
            Không tìm thấy thông tin đơn hàng
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400">
            {error || 'Mã đơn hàng không hợp lệ hoặc đã bị thay đổi.'}
          </p>
          <div className="pt-2 flex flex-col gap-2.5">
            <Link
              href="/checkout"
              className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-sky-700 hover:bg-sky-800 dark:bg-sky-400 dark:hover:bg-sky-300 text-white dark:text-slate-950 text-sm font-semibold inline-flex items-center justify-center transition-colors"
            >
              Quay lại thanh toán
            </Link>
            <Link
              href="/"
              className="w-full min-h-[44px] py-2.5 px-4 rounded-lg border hairline-border hover:bg-surface-elevated text-sm font-semibold text-slate-700 dark:text-zinc-300 inline-flex items-center justify-center transition-colors"
            >
              Về trang chủ
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const dynamicQrUrl = `https://img.vietqr.io/image/${BANK_INFO.bin}-${BANK_INFO.accountNumber}-compact2.png?amount=${order.totalAmount}&addInfo=${encodeURIComponent(order.orderCode)}&accountName=${encodeURIComponent(BANK_INFO.accountHolder)}`;
  const isAlreadyPaid = order.paymentStatus === 'paid';
  const qrImageError = qrImageErrorForCode === order.orderCode;
  const showStaticQr = qrMode === 'original' || qrImageError;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 font-sans">
      {/* Breadcrumb & Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/order-tracking?orderCode=${order.orderCode}${
            order.customerInfo?.phone && !String(order.customerInfo.phone).includes('*')
              ? `&phone=${encodeURIComponent(order.customerInfo.phone)}`
              : ''
          }`}
          className="min-h-[40px] text-sm text-slate-600 dark:text-zinc-400 hover:text-sky-700 dark:hover:text-sky-400 inline-flex items-center gap-1.5 font-semibold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Quay lại kiểm tra đơn hàng</span>
        </Link>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-400 border border-sky-500/20">
          <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Chuyển khoản VietQR · MB Bank</span>
        </span>
      </div>

      {/* Header Banner */}
      <div className="rounded-xl border hairline-border surface-bevel bg-surface-card p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-100 flex items-center gap-2">
              <Building2 className="w-6 h-6 text-sky-700 dark:text-sky-400 shrink-0" aria-hidden="true" />
              <span>Thanh toán quét mã VietQR MB Bank</span>
            </h1>
            <p className="text-sm text-slate-600 dark:text-zinc-400">
              Mở ứng dụng ngân hàng để quét mã QR hoặc chuyển khoản đúng thông tin bên dưới.
            </p>
          </div>
          <div className="flex items-center gap-4 self-start sm:self-auto">
            <div className="sm:text-right">
              <p className="text-xs text-slate-600 dark:text-zinc-400 font-medium">Mã đơn hàng</p>
              <p className="text-sm font-mono tabular-nums font-bold text-sky-700 dark:text-sky-400">
                #{order.orderCode}
              </p>
            </div>
            <div className="h-8 w-px bg-slate-200 dark:bg-white/10" />
            <div className="sm:text-right">
              <p className="text-xs text-slate-600 dark:text-zinc-400 font-medium">Tổng tiền</p>
              <p className="text-sm font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                {formatVND(order.totalAmount)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {isAlreadyPaid && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300">
                Đơn hàng đã được xác nhận thanh toán thành công!
              </p>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400">
                Nhân viên kho TechGear Pro đang tiến hành đóng gói và giao hàng cho bạn.
              </p>
            </div>
          </div>
          <Link
            href={`/payment-result?orderCode=${order.orderCode}`}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 text-xs sm:text-sm font-semibold inline-flex items-center justify-center transition-colors shrink-0"
          >
            Xem kết quả
          </Link>
        </div>
      )}

      {/* Main Grid: QR Code (Left) & Bank Transfer Info (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: QR Code & Mode Toggle (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border hairline-border surface-bevel bg-surface-card p-5 space-y-4 shadow-sm text-center">
            {/* View Mode Toggle */}
            <div className="inline-flex p-1 rounded-lg bg-surface-elevated border hairline-border w-full gap-1">
              <button
                type="button"
                aria-pressed={qrMode === 'dynamic'}
                onClick={() => {
                  setQrImageErrorForCode(null);
                  setQrMode('dynamic');
                }}
                className={`flex-1 min-h-[40px] py-2 px-2.5 rounded-md text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                  qrMode === 'dynamic'
                    ? 'bg-surface-card text-sky-700 dark:text-sky-400 shadow-sm border hairline-border'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
                }`}
              >
                <QrCode className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>VietQR tự điền</span>
              </button>
              <button
                type="button"
                aria-pressed={qrMode === 'original'}
                onClick={() => setQrMode('original')}
                className={`flex-1 min-h-[40px] py-2 px-2.5 rounded-md text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                  qrMode === 'original'
                    ? 'bg-surface-card text-sky-700 dark:text-sky-400 shadow-sm border hairline-border'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
                }`}
              >
                <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Mã QR MB Bank</span>
              </button>
            </div>

            {/* QR Image Frame (always white background for reliable bank camera scanning) */}
            <div className="relative mx-auto p-4 bg-white rounded-xl border border-slate-200 dark:border-white/15 flex flex-col items-center justify-center min-h-[280px]">
              {!showStaticQr ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={dynamicQrUrl}
                  alt={`VietQR TechGear ${order.orderCode}`}
                  onError={() => setQrImageErrorForCode(order.orderCode)}
                  className="w-full max-w-[260px] h-auto object-contain rounded-lg"
                  loading="eager"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src="/qr-payment.jpg"
                  alt="Mã QR MB Bank LE NGOC TRUNG"
                  className="w-full max-w-[260px] h-auto object-contain rounded-lg"
                  loading="eager"
                />
              )}

              {qrImageError && qrMode === 'dynamic' && (
                <p className="mt-2 text-xs text-amber-700 font-medium">
                  Không tải được mã QR tự điền — đang hiển thị mã QR gốc MB Bank.
                </p>
              )}

              <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-600 font-medium">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>Quét bằng mọi ứng dụng ngân hàng hoặc ví điện tử</span>
              </div>
            </div>

            {/* Scan Guidance Note */}
            <div className="p-3.5 rounded-lg bg-surface-elevated border hairline-border text-left space-y-1.5">
              <p className="text-xs font-bold text-slate-800 dark:text-zinc-200 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" aria-hidden="true" />
                <span>Hướng dẫn chuyển khoản nhanh:</span>
              </p>
              <ol className="text-xs text-slate-600 dark:text-zinc-400 list-decimal list-inside space-y-1">
                <li>Mở ứng dụng ngân hàng của bạn (MB, VCB, Techcombank, VPBank...)</li>
                <li>Chọn Quét mã QR và hướng camera vào mã phía trên</li>
                <li>
                  Kiểm tra đúng số tiền (<span className="font-mono tabular-nums font-semibold">{formatVND(order.totalAmount)}</span>) và nội dung (<span className="font-mono font-semibold">{order.orderCode}</span>)
                </li>
                <li>Hoàn tất chuyển khoản và nhấn nút xác nhận bên cạnh</li>
              </ol>
            </div>
          </div>
        </div>

        {/* Right Column: Bank Account Details & Copy Buttons (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-xl border hairline-border surface-bevel bg-surface-card p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b hairline-border">
              <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" aria-hidden="true" />
                <span>Thông tin tài khoản thụ hưởng</span>
              </h2>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20">
                NAPAS 24/7
              </span>
            </div>

            {/* Info Fields Grid */}
            <div className="space-y-3">
              {/* Field 1: Bank Name */}
              <div className="p-3.5 rounded-lg border hairline-border bg-surface-elevated/50 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <span className="text-xs text-slate-600 dark:text-zinc-400 font-medium block">
                    Ngân hàng nhận
                  </span>
                  <p className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                    {BANK_INFO.bankName}
                  </p>
                </div>
                <span className="text-xs font-bold px-2.5 py-1 rounded bg-surface-card border hairline-border text-slate-700 dark:text-zinc-300 shrink-0">
                  MB Bank
                </span>
              </div>

              {/* Field 2: Account Number (STK) */}
              <div className="p-3.5 rounded-lg border border-sky-500/30 bg-sky-500/5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <span className="text-xs text-slate-600 dark:text-zinc-400 font-medium block">
                    Số tài khoản
                  </span>
                  <p className="text-base sm:text-lg font-mono tabular-nums font-extrabold text-sky-700 dark:text-sky-400 tracking-wider">
                    {BANK_INFO.accountNumber}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(BANK_INFO.accountNumber, 'account', 'số tài khoản')}
                  className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors shadow-sm shrink-0 ${
                    copiedField === 'account'
                      ? 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-slate-950'
                      : 'bg-sky-700 hover:bg-sky-800 dark:bg-sky-400 dark:hover:bg-sky-300 text-white dark:text-slate-950'
                  }`}
                >
                  {copiedField === 'account' ? (
                    <>
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>Đã chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" aria-hidden="true" />
                      <span>Sao chép STK</span>
                    </>
                  )}
                </button>
              </div>

              {/* Field 3: Account Holder */}
              <div className="p-3.5 rounded-lg border hairline-border bg-surface-elevated/50 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <span className="text-xs text-slate-600 dark:text-zinc-400 font-medium block">
                    Chủ tài khoản
                  </span>
                  <p className="text-sm font-bold uppercase text-slate-900 dark:text-zinc-100">
                    {BANK_INFO.accountHolder}
                  </p>
                </div>
                <span className="text-xs text-slate-600 dark:text-zinc-400 shrink-0">
                  Đại diện TechGear Pro
                </span>
              </div>

              {/* Field 4: Amount */}
              <div className="p-3.5 rounded-lg border hairline-border bg-surface-elevated/50 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <span className="text-xs text-slate-600 dark:text-zinc-400 font-medium block">
                    Số tiền thanh toán
                  </span>
                  <p className="text-base sm:text-lg font-mono tabular-nums font-extrabold text-emerald-700 dark:text-emerald-400">
                    {formatVND(order.totalAmount)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(String(order.totalAmount), 'amount', 'số tiền thanh toán')}
                  className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors border hairline-border shrink-0 ${
                    copiedField === 'amount'
                      ? 'bg-emerald-700 text-white border-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:border-emerald-500'
                      : 'bg-surface-card hover:bg-surface-elevated text-slate-800 dark:text-zinc-200'
                  }`}
                >
                  {copiedField === 'amount' ? (
                    <>
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>Đã chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" aria-hidden="true" />
                      <span>Sao chép tiền</span>
                    </>
                  )}
                </button>
              </div>

              {/* Field 5: Transfer Content (Memo) */}
              <div className="p-3.5 rounded-lg border border-amber-500/30 bg-amber-500/5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <span className="text-xs text-amber-800 dark:text-amber-300 font-semibold block">
                    Nội dung chuyển khoản (bắt buộc)
                  </span>
                  <p className="text-base sm:text-lg font-mono tabular-nums font-extrabold text-slate-900 dark:text-zinc-100 tracking-wider break-all">
                    {order.orderCode}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-zinc-400">
                    Giữ nguyên mã đơn hàng làm nội dung để hệ thống đối soát nhanh chóng.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(order.orderCode, 'memo', 'nội dung chuyển khoản')}
                  className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors shadow-sm shrink-0 ${
                    copiedField === 'memo'
                      ? 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-slate-950'
                      : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                  }`}
                >
                  {copiedField === 'memo' ? (
                    <>
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>Đã chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" aria-hidden="true" />
                      <span>Sao chép nội dung</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 space-y-3">
              {needsPhoneInput && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="confirm-phone"
                    className="block text-sm font-semibold text-slate-800 dark:text-zinc-200"
                  >
                    Nhập số điện thoại đặt hàng để xác thực chuyển khoản
                  </label>
                  <input
                    id="confirm-phone"
                    ref={confirmPhoneInputRef}
                    type="tel"
                    autoComplete="tel"
                    value={confirmPhone}
                    aria-invalid={Boolean(phoneError)}
                    aria-describedby={phoneError ? 'confirm-phone-error' : undefined}
                    onChange={(e) => {
                      setConfirmPhone(e.target.value);
                      if (phoneError) setPhoneError(null);
                    }}
                    placeholder="Ví dụ: 0912345678"
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm rounded-lg bg-surface-elevated border hairline-border text-slate-900 dark:text-zinc-100 placeholder:text-slate-600 dark:placeholder:text-zinc-400 focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
                  />
                  {phoneError && (
                    <p
                      id="confirm-phone-error"
                      role="alert"
                      className="text-xs font-medium text-rose-700 dark:text-rose-400"
                    >
                      {phoneError}
                    </p>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={isNotifying}
                onClick={handleNotifyPaid}
                className="w-full min-h-[44px] py-3 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-slate-950 text-sm font-semibold shadow-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isNotifying ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Đang gửi thông báo đối soát...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>Tôi đã chuyển khoản thành công</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  router.push(
                    `/order-tracking?orderCode=${order.orderCode}${
                      order.customerInfo?.phone && !String(order.customerInfo.phone).includes('*')
                        ? `&phone=${encodeURIComponent(order.customerInfo.phone)}`
                        : ''
                    }`
                  )
                }
                className="w-full min-h-[44px] py-2.5 px-4 rounded-lg border hairline-border hover:bg-surface-elevated text-sm font-semibold text-slate-700 dark:text-zinc-300 transition-colors text-center"
              >
                Quay lại kiểm tra đơn hàng
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PaymentQRPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[70vh] flex flex-col items-center justify-center space-y-4 px-4 font-sans">
          <div className="w-12 h-12 rounded-xl bg-sky-500/10 border border-sky-500/25 flex items-center justify-center">
            <RefreshCw className="w-6 h-6 text-sky-700 dark:text-sky-400 animate-spin" aria-hidden="true" />
          </div>
          <p className="text-sm text-slate-600 dark:text-zinc-400">
            Đang tải trang thanh toán VietQR...
          </p>
        </div>
      }
    >
      <PaymentQRContent />
    </Suspense>
  );
}
