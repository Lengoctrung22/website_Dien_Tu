'use client';

import { useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Truck,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  QrCode,
  Loader2,
} from 'lucide-react';
import { useCartStore } from '@/store/cartStore';
import { useAuthStore, useIsAuthHydrated } from '@/store/authStore';
import { fetchApi } from '@/lib/api';
import { formatVND } from '@/lib/utils';
import { useToast } from '@/components/ui/Toast';
import SafeImage from '@/components/ui/SafeImage';

const emptySubscribe = () => () => {};

export default function CheckoutPage() {
  const router = useRouter();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const isHydrated = useIsAuthHydrated();
  const { items, clearCart, getTotalPrice } = useCartStore();
  const { user } = useAuthStore();
  const { toast } = useToast();

  const [formData, setFormData] = useState<{
    name: string | null;
    phone: string | null;
    address: string;
    note: string;
  }>({
    name: null,
    phone: null,
    address: '',
    note: '',
  });

  const nameValue = formData.name ?? (isHydrated && user ? user.fullName || '' : '');
  const phoneValue = formData.phone ?? (isHydrated && user ? user.phone || '' : '');

  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'ONLINE'>('COD');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!mounted) {
    return (
      <div className="p-12 text-center text-sm text-slate-600 dark:text-zinc-400 font-sans">
        Đang tải biểu mẫu đặt hàng...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-md mx-auto py-20 px-4 text-center space-y-4 font-sans">
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-zinc-100">
          Giỏ hàng của bạn đang trống
        </h1>
        <p className="text-sm text-slate-600 dark:text-zinc-400 font-medium">
          Vui lòng chọn sản phẩm vào giỏ trước khi tiến hành thanh toán.
        </p>
        <Link
          href="/products"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 rounded-lg text-sm font-semibold shadow-sm transition-colors"
        >
          <span>Xem sản phẩm</span>
        </Link>
      </div>
    );
  }

  const subtotal = getTotalPrice();
  const shippingFee = subtotal >= 1000000 || subtotal === 0 ? 0 : 30000;
  const finalTotal = subtotal + shippingFee;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const finalName = nameValue.trim();
    const finalPhone = phoneValue.trim();
    const finalAddress = formData.address.trim();

    if (!finalName || !finalPhone || !finalAddress) {
      const msg = 'Vui lòng điền đầy đủ họ tên, số điện thoại và địa chỉ nhận hàng.';
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    const normalizedPhone = finalPhone.replace(/[\s.-]/g, '');
    if (!/^(?:\+84[1-9][0-9]{7,9}|0[0-9]{8,10})$/.test(normalizedPhone)) {
      const msg = 'Số điện thoại chưa đúng định dạng (ví dụ: 0987654321).';
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);

    try {
      const orderPayload = {
        customerInfo: {
          name: finalName,
          phone: finalPhone,
          address: finalAddress,
          note: formData.note.trim(),
        },
        items: items.map((i) => ({
          productId: i.product._id,
          name: i.product.name,
          quantity: i.quantity,
          price:
            i.product.discountPrice && i.product.discountPrice > 0
              ? i.product.discountPrice
              : i.product.price,
          category: i.product.category,
        })),
        paymentMethod,
      };

      const res = await fetchApi('/orders', {
        method: 'POST',
        body: JSON.stringify(orderPayload),
      });

      if (!res.success || !res.data) {
        const msg = res.message || 'Đặt hàng thất bại. Vui lòng thử lại!';
        setErrorMsg(msg);
        toast.error(msg);
        setIsSubmitting(false);
        return;
      }

      const { order, paymentUrl } = res.data;
      if (typeof window !== 'undefined' && order?.orderCode && finalPhone) {
        try {
          sessionStorage.setItem(`tg_order_phone_${order.orderCode}`, finalPhone);
        } catch {}
      }
      clearCart();

      if (paymentMethod === 'ONLINE') {
        const targetUrl = paymentUrl || `/payment-qr?orderCode=${order.orderCode}`;
        router.push(targetUrl);
      } else {
        router.push(
          `/order-tracking?orderCode=${order.orderCode}&phone=${encodeURIComponent(finalPhone)}&newOrder=true`
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Lỗi kết nối máy chủ';
      setErrorMsg(msg);
      toast.error(msg);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 font-sans">
      <div className="flex items-center gap-2">
        <Link
          href="/cart"
          className="min-h-[40px] text-sm text-slate-600 dark:text-zinc-400 hover:text-sky-700 dark:hover:text-sky-400 inline-flex items-center gap-1 font-semibold transition-colors"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          <span>Quay lại giỏ hàng</span>
        </Link>
      </div>

      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-zinc-100">
          Thanh toán đơn hàng
        </h1>
        <p className="text-sm text-slate-600 dark:text-zinc-400 mt-1">
          Hoàn tất thông tin nhận hàng và chọn phương thức thanh toán phù hợp
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300 flex items-center gap-2.5 font-semibold"
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Delivery Info & Payment Method (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* 1. Customer Information */}
          <div className="rounded-xl border hairline-border surface-bevel bg-surface-card p-6 space-y-4 shadow-sm">
            <div className="flex items-center gap-2.5 pb-3 border-b hairline-border">
              <span className="w-6 h-6 rounded-md bg-sky-700/10 dark:bg-sky-400/15 text-sky-700 dark:text-sky-400 border border-sky-700/20 dark:border-sky-400/25 flex items-center justify-center text-xs font-bold">
                1
              </span>
              <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100">
                Thông tin nhận hàng
              </h2>
            </div>

            {isHydrated && user && (
              <div className="p-3 rounded-lg bg-sky-500/10 border border-sky-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-sky-700 dark:text-sky-400 flex-shrink-0" aria-hidden="true" />
                  <span className="text-slate-700 dark:text-zinc-300 truncate">
                    Tài khoản: <strong className="text-slate-900 dark:text-zinc-100">{user.fullName}</strong> ({user.email})
                  </span>
                </div>
                <span className="text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-500/15 px-2.5 py-0.5 rounded self-start sm:self-auto shrink-0">
                  Đã tự động điền thông tin
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="checkout-name"
                  className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
                >
                  Họ và tên người nhận <span className="text-rose-600 dark:text-rose-400">*</span>
                </label>
                <input
                  id="checkout-name"
                  type="text"
                  required
                  autoComplete="name"
                  placeholder="Ví dụ: Nguyễn Văn A"
                  value={nameValue}
                  onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm rounded-lg bg-surface-elevated border hairline-border text-slate-900 dark:text-zinc-100 placeholder:text-slate-600 dark:placeholder:text-zinc-400 focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20 transition-colors font-medium"
                />
              </div>

              <div>
                <label
                  htmlFor="checkout-phone"
                  className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
                >
                  Số điện thoại nhận hàng <span className="text-rose-600 dark:text-rose-400">*</span>
                </label>
                <input
                  id="checkout-phone"
                  type="tel"
                  required
                  autoComplete="tel"
                  placeholder="Ví dụ: 0987654321"
                  value={phoneValue}
                  onChange={(e) => setFormData((prev) => ({ ...prev, phone: e.target.value }))}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm rounded-lg bg-surface-elevated border hairline-border text-slate-900 dark:text-zinc-100 placeholder:text-slate-600 dark:placeholder:text-zinc-400 focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20 transition-colors font-medium"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="checkout-address"
                className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
              >
                Địa chỉ giao hàng chi tiết <span className="text-rose-600 dark:text-rose-400">*</span>
              </label>
              <input
                id="checkout-address"
                type="text"
                required
                autoComplete="street-address"
                placeholder="Số nhà, tên đường, phường/xã, quận/huyện, tỉnh/thành phố"
                value={formData.address}
                onChange={(e) => setFormData((prev) => ({ ...prev, address: e.target.value }))}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm rounded-lg bg-surface-elevated border hairline-border text-slate-900 dark:text-zinc-100 placeholder:text-slate-600 dark:placeholder:text-zinc-400 focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20 transition-colors font-medium"
              />
            </div>

            <div>
              <label
                htmlFor="checkout-note"
                className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
              >
                Ghi chú giao hàng (tùy chọn)
              </label>
              <textarea
                id="checkout-note"
                rows={2}
                placeholder="Giao giờ hành chính, gọi trước khi đến..."
                value={formData.note}
                onChange={(e) => setFormData((prev) => ({ ...prev, note: e.target.value }))}
                className="w-full px-3.5 py-2.5 text-base sm:text-sm rounded-lg bg-surface-elevated border hairline-border text-slate-900 dark:text-zinc-100 placeholder:text-slate-600 dark:placeholder:text-zinc-400 focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20 resize-none transition-colors font-medium"
              />
            </div>
          </div>

          {/* 2. Payment Method Cards */}
          <div className="rounded-xl border hairline-border surface-bevel bg-surface-card p-6 space-y-4 shadow-sm">
            <div className="flex items-center gap-2.5 pb-3 border-b hairline-border">
              <span className="w-6 h-6 rounded-md bg-sky-700/10 dark:bg-sky-400/15 text-sky-700 dark:text-sky-400 border border-sky-700/20 dark:border-sky-400/25 flex items-center justify-center text-xs font-bold">
                2
              </span>
              <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100">
                Phương thức thanh toán
              </h2>
            </div>

            <div className="space-y-3">
              {/* Option COD Card */}
              <label
                htmlFor="payment-cod"
                className={`flex items-start gap-3.5 p-4 rounded-xl border transition-all cursor-pointer ${
                  paymentMethod === 'COD'
                    ? 'border-sky-700 dark:border-sky-400 bg-sky-500/10 shadow-sm ring-1 ring-sky-700/30 dark:ring-sky-400/40'
                    : 'hairline-border bg-surface-elevated/50 hover:bg-surface-elevated'
                }`}
              >
                <input
                  id="payment-cod"
                  type="radio"
                  name="payment"
                  value="COD"
                  checked={paymentMethod === 'COD'}
                  onChange={() => setPaymentMethod('COD')}
                  className="mt-1 w-4 h-4 accent-sky-700 dark:accent-sky-400 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Truck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                      <span className="font-bold text-sm text-slate-900 dark:text-zinc-100">
                        Thanh toán khi nhận hàng (COD)
                      </span>
                    </div>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-surface-card border hairline-border text-slate-700 dark:text-zinc-300">
                      Tiền mặt
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400 mt-1">
                    Được mở hộp kiểm tra sản phẩm trước khi thanh toán tiền mặt cho đơn vị vận chuyển.
                  </p>
                </div>
              </label>

              {/* Option ONLINE / VietQR MB Bank Card */}
              <label
                htmlFor="payment-online"
                className={`flex items-start gap-3.5 p-4 rounded-xl border transition-all cursor-pointer ${
                  paymentMethod === 'ONLINE'
                    ? 'border-sky-700 dark:border-sky-400 bg-sky-500/10 shadow-sm ring-1 ring-sky-700/30 dark:ring-sky-400/40'
                    : 'hairline-border bg-surface-elevated/50 hover:bg-surface-elevated'
                }`}
              >
                <input
                  id="payment-online"
                  type="radio"
                  name="payment"
                  value="ONLINE"
                  checked={paymentMethod === 'ONLINE'}
                  onChange={() => setPaymentMethod('ONLINE')}
                  className="mt-1 w-4 h-4 accent-sky-700 dark:accent-sky-400 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <QrCode className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" aria-hidden="true" />
                      <span className="font-bold text-sm text-slate-900 dark:text-zinc-100">
                        Thanh toán chuyển khoản (VietQR)
                      </span>
                    </div>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20">
                      VietQR · MB Bank
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400 mt-1">
                    Quét mã VietQR chuyển khoản nhanh 24/7 qua MB Bank, tự động điền sẵn số tiền và mã đơn hàng.
                  </p>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Right Column: Order Items Summary (5 cols) */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <div className="rounded-xl border hairline-border surface-bevel bg-surface-card p-6 space-y-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100 pb-3 border-b hairline-border">
              Kiểm tra đơn hàng ({items.length} sản phẩm)
            </h2>

            {/* Items scroll area */}
            <div className="max-h-64 overflow-y-auto divide-y hairline-border pr-1">
              {items.map(({ product, quantity }) => {
                const price =
                  product.discountPrice && product.discountPrice > 0 ? product.discountPrice : product.price;
                return (
                  <div key={product._id} className="py-3 flex items-center gap-3">
                    <div className="relative w-12 h-12 rounded-lg overflow-hidden flex-shrink-0 bg-surface-elevated border hairline-border">
                      <SafeImage
                        src={product.images?.[0]}
                        fallbackSrc="https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=200&q=80"
                        alt={product.name}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">
                        {product.name}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-zinc-400 tabular-nums font-medium">
                        {formatVND(price)} × {quantity}
                      </p>
                    </div>
                    <div className="text-sm font-mono tabular-nums font-bold text-slate-900 dark:text-zinc-100 shrink-0">
                      {formatVND(price * quantity)}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Cost Breakdown */}
            <div className="space-y-2.5 pt-3 border-t hairline-border text-sm">
              <div className="flex justify-between text-slate-700 dark:text-zinc-300 font-medium">
                <span>Tạm tính tiền hàng:</span>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-zinc-100">
                  {formatVND(subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-slate-700 dark:text-zinc-300 font-medium">
                <span>Phí vận chuyển:</span>
                <span className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {shippingFee === 0 ? 'Miễn phí' : formatVND(shippingFee)}
                </span>
              </div>
              <div className="flex justify-between items-baseline gap-2 pt-3 border-t hairline-border">
                <span className="text-sm font-bold text-slate-700 dark:text-zinc-300">
                  Tổng thanh toán:
                </span>
                <span className="text-2xl font-mono tabular-nums font-extrabold text-slate-900 dark:text-zinc-100">
                  {formatVND(finalTotal)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[44px] py-3 px-4 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-sans font-semibold text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 transition-colors"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Đang xử lý đơn hàng...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Xác nhận đặt hàng ngay</span>
                </>
              )}
            </button>

            <p className="text-xs text-slate-600 dark:text-zinc-400 text-center leading-relaxed">
              Bằng việc xác nhận đặt hàng, bạn đồng ý với các điều khoản bảo hành và chính sách mua sắm của TechGear Pro.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
