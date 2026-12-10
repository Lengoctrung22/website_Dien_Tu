'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Search,
  Package,
  Clock,
  Truck,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Calendar,
  MapPin,
  CreditCard,
  User,
  Phone,
  PackageCheck,
  Loader2,
} from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { formatVND, formatDate } from '@/lib/utils';
import { useToast } from '@/components/ui/Toast';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import SafeImage from '@/components/ui/SafeImage';

interface TrackedOrderItem {
  name: string;
  image?: string;
  price: number;
  quantity: number;
}

interface TrackedOrder {
  _id: string;
  orderCode: string;
  orderStatus: string;
  paymentMethod: string;
  paymentStatus: string;
  totalAmount: number;
  createdAt: string;
  vnpayTransactionNo?: string;
  customerInfo?: {
    name?: string;
    phone?: string;
    address?: string;
    note?: string;
  };
  items?: TrackedOrderItem[];
}

function OrderTrackingContent() {
  const searchParams = useSearchParams();
  const initialOrderCode = searchParams.get('orderCode') || '';
  const initialPhone = searchParams.get('phone') || '';
  const isNewOrder = searchParams.get('newOrder') === 'true';
  const { toast } = useToast();

  const [orderCode, setOrderCode] = useState(initialOrderCode);
  const [phone, setPhone] = useState(initialPhone);
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [loading, setLoading] = useState(Boolean(initialOrderCode && initialPhone));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmingReceipt, setConfirmingReceipt] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);

  const handleLookup = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);

    if (!orderCode.trim() || !phone.trim()) {
      setErrorMsg('Vui lòng nhập cả Mã đơn hàng và Số điện thoại đặt hàng.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetchApi<TrackedOrder>(
        `/orders/lookup?orderCode=${encodeURIComponent(orderCode.trim())}&phone=${encodeURIComponent(
          phone.trim()
        )}`
      );

      if (res.success && res.data) {
        setOrder(res.data);
      } else {
        setOrder(null);
        setErrorMsg(res.message || 'Không tìm thấy đơn hàng với thông tin đã nhập.');
      }
    } catch {
      setErrorMsg('Không thể kết nối đến máy chủ.');
    } finally {
      setLoading(false);
    }
  };

  const executeConfirmReceipt = async () => {
    if (!order) return;

    setConfirmingReceipt(true);
    setErrorMsg(null);
    try {
      const res = await fetchApi<TrackedOrder>(`/orders/${order._id}/confirm-receipt`, {
        method: 'POST',
        body: JSON.stringify({ phone: order.customerInfo?.phone || phone.trim() }),
      });

      if (res.success && res.data) {
        setOrder(res.data);
        setConfirmModalOpen(false);
        toast.success(res.message || 'Xác nhận nhận hàng thành công! Đơn hàng đã hoàn tất.');
      } else if (res.data && res.data.orderStatus === 'delivered') {
        setOrder(res.data);
        setConfirmModalOpen(false);
        toast.success('Đơn hàng đã được xác nhận hoàn tất thành công!');
      } else {
        const msg = res.message || 'Không thể xác nhận nhận hàng.';
        setErrorMsg(msg);
        toast.error(msg);
        setConfirmModalOpen(false);
      }
    } catch {
      const msg = 'Lỗi kết nối khi xác nhận nhận hàng.';
      setErrorMsg(msg);
      toast.error(msg);
      setConfirmModalOpen(false);
    } finally {
      setConfirmingReceipt(false);
    }
  };

  useEffect(() => {
    if (!initialOrderCode) return;
    let isMounted = true;

    async function initLookup() {
      let phoneToLookup = initialPhone;
      if (!phoneToLookup && typeof window !== 'undefined') {
        try {
          phoneToLookup = sessionStorage.getItem(`tg_order_phone_${initialOrderCode}`) || '';
        } catch {}
      }

      await Promise.resolve();
      if (!isMounted) return;

      setOrderCode(initialOrderCode);
      if (!phoneToLookup.trim()) return;

      setPhone(phoneToLookup);
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetchApi<TrackedOrder>(
          `/orders/lookup?orderCode=${encodeURIComponent(initialOrderCode.trim())}&phone=${encodeURIComponent(
            phoneToLookup.trim()
          )}`
        );
        if (!isMounted) return;
        if (res.success && res.data) {
          setOrder(res.data);
        } else {
          setOrder(null);
          setErrorMsg(res.message || 'Không tìm thấy đơn hàng với thông tin đã nhập.');
        }
      } catch {
        if (isMounted) setErrorMsg('Không thể kết nối đến máy chủ.');
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    initLookup();
    return () => {
      isMounted = false;
    };
  }, [initialOrderCode, initialPhone]);

  const steps = [
    { key: 'pending', stepNum: 1, label: 'Tiếp nhận đơn', icon: Clock, desc: 'Đã ghi nhận đơn hàng' },
    { key: 'processing', stepNum: 2, label: 'Đóng gói & kiểm tra', icon: Package, desc: 'Kiểm tra kỹ thuật & đóng hộp' },
    { key: 'dispatched', stepNum: 3, label: 'Xuất kho', icon: Truck, desc: 'Bàn giao đơn vị vận chuyển' },
    { key: 'shipping', stepNum: 4, label: 'Đang giao hàng', icon: MapPin, desc: 'Shipper đang giao hàng' },
    { key: 'delivered', stepNum: 5, label: 'Đã nhận hàng', icon: CheckCircle2, desc: 'Hoàn tất giao hàng' },
  ];

  const getStepIndex = (status: string) => {
    switch (status) {
      case 'pending':
        return 0;
      case 'processing':
        return 1;
      case 'shipping':
        return 3;
      case 'delivered':
        return 4;
      case 'cancelled':
        return -1;
      default:
        return 0;
    }
  };

  const currentStep = order ? getStepIndex(order.orderStatus) : 0;
  const isCancelled = order?.orderStatus === 'cancelled';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 font-sans">
      {/* Header */}
      <div className="text-center space-y-2.5">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold bg-surface-card border hairline-border text-sky-700 dark:text-sky-400">
          <Truck className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Tra cứu đơn hàng trực tuyến</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-zinc-100">
          Tra cứu tiến trình đơn hàng
        </h1>
        <p className="text-sm text-slate-600 dark:text-zinc-400 max-w-md mx-auto">
          Nhập mã đơn hàng và số điện thoại đặt hàng để kiểm tra trạng thái xử lý và giao nhận.
        </p>
      </div>

      {/* New Order Banner */}
      {isNewOrder && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm flex items-center gap-2.5 font-medium"
        >
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
          <span>
            <strong>Đặt hàng thành công!</strong> Đơn hàng{' '}
            <strong className="font-mono">{orderCode}</strong> đã được ghi nhận vào hệ thống.
          </span>
        </div>
      )}

      {/* Lookup Form */}
      <div className="rounded-xl border hairline-border surface-bevel bg-surface-card p-6 shadow-sm max-w-2xl mx-auto">
        <form onSubmit={handleLookup} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="tracking-order-code"
                className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
              >
                Mã đơn hàng
              </label>
              <input
                id="tracking-order-code"
                type="text"
                placeholder="Ví dụ: TG260911-1001"
                value={orderCode}
                onChange={(e) => setOrderCode(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm rounded-lg bg-surface-elevated border hairline-border text-slate-900 dark:text-zinc-100 placeholder:text-slate-600 dark:placeholder:text-zinc-400 focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20 font-medium"
              />
            </div>

            <div>
              <label
                htmlFor="tracking-phone"
                className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
              >
                Số điện thoại đặt hàng
              </label>
              <input
                id="tracking-phone"
                type="tel"
                autoComplete="tel"
                placeholder="Số điện thoại lúc đặt..."
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm rounded-lg bg-surface-elevated border hairline-border text-slate-900 dark:text-zinc-100 placeholder:text-slate-600 dark:placeholder:text-zinc-400 focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20 font-medium"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-sans font-semibold text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 transition-colors"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Đang tra cứu...</span>
              </>
            ) : (
              <>
                <Search className="w-4 h-4" aria-hidden="true" />
                <span>Tra cứu tiến trình đơn hàng</span>
              </>
            )}
          </button>
        </form>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-sm text-rose-700 dark:text-rose-300 flex items-center gap-2 font-medium"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Order Status Display */}
      {order && (
        <div className="rounded-xl border hairline-border surface-bevel bg-surface-card p-5 sm:p-8 shadow-sm space-y-8">
          {/* Top Order Meta */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b hairline-border">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-xl sm:text-2xl font-mono tabular-nums font-extrabold text-slate-900 dark:text-zinc-100 break-all">
                  {order.orderCode}
                </span>
                {isCancelled ? (
                  <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/25">
                    Đã hủy đơn
                  </span>
                ) : order.orderStatus === 'shipping' ? (
                  <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30">
                    Đang giao hàng (Chờ nhận)
                  </span>
                ) : order.orderStatus === 'delivered' ? (
                  <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                    Đã nhận hàng (Hoàn tất)
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30">
                    {steps[currentStep]?.label || order.orderStatus}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400 flex items-center gap-2 font-medium">
                <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Thời gian đặt: {formatDate(order.createdAt)}</span>
              </p>
            </div>

            <div className="text-left sm:text-right">
              <span className="text-xs text-slate-600 dark:text-zinc-400 block font-semibold">
                Tổng tiền đơn hàng:
              </span>
              <span className="text-xl sm:text-2xl font-mono font-extrabold tabular-nums text-slate-900 dark:text-zinc-100">
                {formatVND(order.totalAmount)}
              </span>
            </div>
          </div>

          {/* Customer Confirm Receipt Banner when order is shipping */}
          {order.orderStatus === 'shipping' && (
            <div className="p-4 sm:p-5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start sm:items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center flex-shrink-0">
                  <PackageCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-bold text-sm text-slate-900 dark:text-zinc-100">
                    Đơn hàng đang trên đường giao đến bạn!
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400">
                    Nếu bạn đã nhận và kiểm tra kiện hàng, vui lòng nhấn xác nhận bên dưới để hoàn tất đơn.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={confirmingReceipt}
                onClick={() => setConfirmModalOpen(true)}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-sans font-semibold text-sm shadow-sm transition-colors disabled:opacity-50 flex-shrink-0"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Đã nhận được hàng</span>
              </button>
            </div>
          )}

          {/* 5-Step Visual Progress Timeline with Hairline Connector Tracks */}
          {isCancelled ? (
            <div className="p-6 rounded-xl bg-rose-500/10 border border-rose-500/25 text-center space-y-2">
              <XCircle className="w-10 h-10 text-rose-700 dark:text-rose-400 mx-auto" aria-hidden="true" />
              <h2 className="text-base font-bold text-rose-700 dark:text-rose-300">
                Đơn hàng này đã bị hủy
              </h2>
              <p className="text-sm text-slate-600 dark:text-zinc-400 max-w-md mx-auto">
                Nếu bạn có thắc mắc, vui lòng liên hệ tổng đài hỗ trợ 1900 8888 để được giải đáp.
              </p>
            </div>
          ) : (
            <div className="py-4 px-1 sm:px-2">
              <div className="relative">
                {/* Horizontal Hairline Connector Track (sm+ desktop) */}
                <div className="absolute top-6 left-[10%] right-[10%] h-[2px] bg-slate-200 dark:bg-surface-subtle hidden sm:block z-0">
                  <div
                    className="h-full bg-sky-700 dark:bg-sky-400 transition-all duration-500"
                    style={{
                      width: `${(Math.max(0, currentStep) / (steps.length - 1)) * 100}%`,
                    }}
                  />
                </div>

                {/* Vertical Hairline Connector Track (mobile <sm) */}
                <div className="absolute top-6 bottom-6 left-6 w-[2px] -translate-x-1/2 bg-slate-200 dark:bg-surface-subtle block sm:hidden z-0">
                  <div
                    className="w-full bg-sky-700 dark:bg-sky-400 transition-all duration-500"
                    style={{
                      height: `${(Math.max(0, currentStep) / (steps.length - 1)) * 100}%`,
                    }}
                  />
                </div>

                {/* 5 Milestone Nodes */}
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-6 sm:gap-4 relative z-10">
                  {steps.map((step, idx) => {
                    const isPassed = idx <= currentStep;
                    const isCurrent = idx === currentStep;
                    const StepIcon = step.icon;

                    return (
                      <div key={step.key} className="flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2">
                        <div className="relative flex-shrink-0">
                          <div
                            className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${
                              isPassed
                                ? 'bg-surface-card border border-sky-700 dark:border-sky-400 text-sky-700 dark:text-sky-400 shadow-sm'
                                : 'bg-surface-elevated text-slate-600 dark:text-zinc-400 border hairline-border'
                            } ${
                              isCurrent
                                ? 'ring-2 ring-sky-700 dark:ring-sky-400 ring-offset-2 ring-offset-surface-canvas'
                                : ''
                            }`}
                          >
                            <StepIcon className="w-5 h-5" aria-hidden="true" />
                          </div>
                        </div>
                        <div className="space-y-0.5 text-left sm:text-center">
                          <span className="text-xs font-semibold text-slate-600 dark:text-zinc-400 block">
                            Bước {step.stepNum}
                          </span>
                          <span
                            className={`text-sm font-bold block ${
                              isPassed
                                ? 'text-slate-900 dark:text-zinc-100'
                                : 'text-slate-600 dark:text-zinc-400'
                            }`}
                          >
                            {step.label}
                          </span>
                          <span className="text-xs text-slate-600 dark:text-zinc-400 sm:max-w-[140px] block">
                            {step.desc}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Details 2-Column Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t hairline-border">
            {/* Customer & Shipping info */}
            <div className="p-4 rounded-xl bg-surface-elevated border hairline-border space-y-3 text-sm">
              <h3 className="font-bold text-slate-900 dark:text-zinc-100 text-sm flex items-center gap-2">
                <MapPin className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" aria-hidden="true" />
                <span>Thông tin nhận hàng</span>
              </h3>
              <div className="space-y-2 text-slate-700 dark:text-zinc-300">
                <div className="flex items-center gap-2 text-slate-900 dark:text-zinc-100">
                  <User className="w-4 h-4 text-slate-500 dark:text-zinc-400 shrink-0" aria-hidden="true" />
                  <span className="font-semibold">{order.customerInfo?.name}</span>
                </div>
                <div className="flex items-center gap-2 font-medium">
                  <Phone className="w-4 h-4 text-slate-500 dark:text-zinc-400 shrink-0" aria-hidden="true" />
                  <span className="tabular-nums">{order.customerInfo?.phone}</span>
                </div>
                <div className="flex items-start gap-2 font-medium">
                  <MapPin className="w-4 h-4 text-slate-500 dark:text-zinc-400 mt-0.5 shrink-0" aria-hidden="true" />
                  <span className="break-words">{order.customerInfo?.address}</span>
                </div>
                {order.customerInfo?.note && (
                  <p className="italic text-slate-600 dark:text-zinc-400 text-xs pt-1">
                    Ghi chú: &quot;{order.customerInfo.note}&quot;
                  </p>
                )}
              </div>
            </div>

            {/* Payment info */}
            <div className="p-4 rounded-xl bg-surface-elevated border hairline-border space-y-3 text-sm">
              <h3 className="font-bold text-slate-900 dark:text-zinc-100 text-sm flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" aria-hidden="true" />
                <span>Thanh toán &amp; hóa đơn</span>
              </h3>
              <div className="space-y-2 text-slate-700 dark:text-zinc-300 font-medium">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-slate-600 dark:text-zinc-400">Hình thức:</span>
                  <span className="font-semibold text-slate-900 dark:text-zinc-100">
                    {order.paymentMethod === 'ONLINE'
                      ? 'Trực tuyến (VNPAY / VietQR)'
                      : 'COD (Tiền mặt khi nhận)'}
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-slate-600 dark:text-zinc-400">Trạng thái thanh toán:</span>
                  <span
                    className={`font-semibold ${
                      order.paymentStatus === 'paid'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {order.paymentStatus === 'paid' ? 'Đã thanh toán' : 'Chưa thanh toán'}
                  </span>
                </div>
                {order.vnpayTransactionNo && (
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="text-slate-600 dark:text-zinc-400">Mã giao dịch VNPAY:</span>
                    <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-zinc-100">
                      {order.vnpayTransactionNo}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Items Table */}
          <div className="space-y-3">
            <h3 className="font-bold text-slate-900 dark:text-zinc-100 text-sm">
              Danh sách sản phẩm trong đơn ({order.items?.length || 0})
            </h3>
            <div className="rounded-xl border hairline-border overflow-hidden divide-y hairline-border bg-surface-card">
              {order.items?.map((item, i) => (
                <div key={i} className="p-3.5 sm:p-4 flex items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="relative w-12 h-12 rounded-lg overflow-hidden flex-shrink-0 bg-surface-elevated border hairline-border">
                      <SafeImage
                        src={item.image}
                        fallbackSrc="https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=150&q=80"
                        alt={item.name}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-zinc-100 truncate">
                        {item.name}
                      </p>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400 tabular-nums">
                        {formatVND(item.price)} × {item.quantity}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-zinc-100 shrink-0">
                    {formatVND(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmModalOpen}
        title="Xác nhận đã nhận được hàng?"
        description="Vui lòng chỉ xác nhận khi bạn đã nhận đầy đủ kiện hàng và kiểm tra sản phẩm đúng như đặt mua."
        confirmLabel="Xác nhận hoàn tất"
        cancelLabel="Chưa nhận"
        loading={confirmingReceipt}
        onConfirm={executeConfirmReceipt}
        onCancel={() => {
          if (!confirmingReceipt) setConfirmModalOpen(false);
        }}
      />
    </div>
  );
}

export default function OrderTrackingPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-sm text-slate-600 dark:text-zinc-400 font-sans">
          Đang tải trang tra cứu...
        </div>
      }
    >
      <OrderTrackingContent />
    </Suspense>
  );
}
