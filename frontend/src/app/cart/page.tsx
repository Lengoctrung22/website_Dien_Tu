'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  Trash2,
  Minus,
  Plus,
  ArrowRight,
  ShoppingBag,
  ShieldCheck,
  Truck,
  CheckCircle2,
} from 'lucide-react';
import { useCartStore } from '@/store/cartStore';
import { formatVND } from '@/lib/utils';
import { useToast } from '@/components/ui/Toast';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import SafeImage from '@/components/ui/SafeImage';

const emptySubscribe = () => () => {};

export default function CartPage() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const { items, updateQuantity, removeItem, clearCart, getTotalPrice } = useCartStore();
  const { toast } = useToast();
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  if (!mounted) {
    return (
      <div className="max-w-7xl mx-auto p-12 text-center text-sm text-slate-600 dark:text-zinc-400 font-sans">
        Đang tải giỏ hàng...
      </div>
    );
  }

  const subtotal = getTotalPrice();
  const shippingFee = subtotal >= 1000000 || subtotal === 0 ? 0 : 30000;
  const finalTotal = subtotal + shippingFee;
  const remainingForFreeship = Math.max(0, 1000000 - subtotal);

  const handleUpdate = (productId: string, newQty: number, productName?: string) => {
    const res = updateQuantity(productId, newQty);
    if (!res.success) {
      toast.error(res.message || 'Không thể cập nhật số lượng sản phẩm');
      return;
    }
    if (newQty <= 0 && productName) {
      toast.info(`Đã xóa "${productName}" khỏi giỏ hàng`);
    }
  };

  const handleRemoveItem = (productId: string, productName: string) => {
    removeItem(productId);
    toast.info(`Đã xóa "${productName}" khỏi giỏ hàng`);
  };

  const handleConfirmClearCart = () => {
    clearCart();
    setConfirmClearOpen(false);
    toast.success('Đã xóa toàn bộ sản phẩm khỏi giỏ hàng');
  };

  if (items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-6 font-sans">
        <div className="w-20 h-20 rounded-xl bg-surface-elevated border hairline-border mx-auto flex items-center justify-center text-slate-500 dark:text-zinc-400">
          <ShoppingBag className="w-10 h-10" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-zinc-100">
            Giỏ hàng của bạn đang trống
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400 max-w-sm mx-auto font-medium">
            Hãy khám phá các thiết bị gaming và phụ kiện máy tính phù hợp với nhu cầu của bạn.
          </p>
        </div>
        <Link
          href="/products"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-sans font-semibold text-sm shadow-sm transition-colors"
        >
          <span>Khám phá sản phẩm ngay</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b hairline-border">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-zinc-100 flex flex-wrap items-center gap-3">
            <span>Giỏ hàng của bạn</span>
            <span className="text-xs font-semibold tabular-nums px-2.5 py-1 rounded-md bg-surface-elevated border hairline-border text-slate-700 dark:text-zinc-200">
              {items.length} sản phẩm
            </span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400 mt-1 font-medium">
            Kiểm tra lại sản phẩm và số lượng trước khi tiến hành thanh toán
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmClearOpen(true)}
          className="min-h-[40px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-500/10 inline-flex items-center gap-1.5 self-start sm:self-auto transition-colors"
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
          <span>Xóa toàn bộ giỏ</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Cart items list (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-xl border hairline-border surface-bevel bg-surface-card divide-y hairline-border overflow-hidden shadow-sm">
            {items.map(({ product, quantity }) => {
              const unitPrice =
                product.discountPrice && product.discountPrice > 0 ? product.discountPrice : product.price;
              const itemTotal = unitPrice * quantity;

              return (
                <div key={product._id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex items-start sm:items-center gap-3.5 flex-1 min-w-0">
                    {/* Product Image */}
                    <Link
                      href={`/products/${product.slug}`}
                      className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-lg overflow-hidden flex-shrink-0 bg-surface-elevated border hairline-border"
                    >
                      <SafeImage
                        src={product.images?.[0]}
                        fallbackSrc="https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=400&q=80"
                        alt={product.name}
                        fill
                        sizes="96px"
                        className="object-cover"
                      />
                    </Link>

                    {/* Product Details */}
                    <div className="flex-1 min-w-0 space-y-1 text-left">
                      <span className="text-xs font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-400 block">
                        {product.brand} · {product.category}
                      </span>
                      <Link
                        href={`/products/${product.slug}`}
                        className="block font-bold text-sm sm:text-base text-slate-900 dark:text-zinc-100 hover:text-sky-700 dark:hover:text-sky-400 transition-colors line-clamp-2"
                      >
                        {product.name}
                      </Link>
                      <div className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400">
                        Đơn giá:{' '}
                        <span className="font-semibold tabular-nums text-slate-800 dark:text-zinc-200">
                          {formatVND(unitPrice)}
                        </span>
                        {product.stock < 5 && (
                          <span className="ml-2 text-amber-700 dark:text-amber-400 font-semibold tabular-nums">
                            (Còn {product.stock})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Mobile-friendly action bar: Quantity + Line Total + Delete */}
                  <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 hairline-border">
                    {/* Quantity Counter */}
                    <div className="flex items-center rounded-lg border hairline-border bg-surface-elevated tabular-nums">
                      <button
                        type="button"
                        onClick={() => handleUpdate(product._id, quantity - 1, product.name)}
                        aria-label={`Giảm số lượng ${product.name}`}
                        className="w-10 h-10 inline-flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white transition-colors"
                      >
                        <Minus className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <span
                        aria-label={`Số lượng ${product.name}`}
                        className="w-9 text-center text-sm font-bold text-slate-900 dark:text-zinc-100"
                      >
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleUpdate(product._id, quantity + 1)}
                        disabled={quantity >= product.stock}
                        aria-label={`Tăng số lượng ${product.name}`}
                        className="w-10 h-10 inline-flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white disabled:opacity-35 transition-colors"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      {/* Item Total */}
                      <div className="text-right min-w-[96px]">
                        <div className="text-sm sm:text-base font-mono tabular-nums font-bold text-slate-900 dark:text-zinc-100">
                          {formatVND(itemTotal)}
                        </div>
                      </div>

                      {/* Remove Button */}
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(product._id, product.name)}
                        aria-label={`Xóa ${product.name} khỏi giỏ hàng`}
                        title="Xóa sản phẩm"
                        className="w-11 h-11 inline-flex items-center justify-center text-slate-500 dark:text-zinc-400 hover:text-rose-700 dark:hover:text-rose-400 transition-colors rounded-lg hover:bg-surface-elevated"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-between items-center text-sm text-slate-600 dark:text-zinc-400">
            <Link
              href="/products"
              className="min-h-[40px] inline-flex items-center gap-1.5 font-semibold text-sky-700 dark:text-sky-400 hover:underline transition-colors"
            >
              <span>← Tiếp tục mua sắm sản phẩm khác</span>
            </Link>
          </div>
        </div>

        {/* Sticky Order Summary Card (4 cols) */}
        <div className="lg:col-span-4 lg:sticky lg:top-24">
          <div className="rounded-xl border hairline-border surface-bevel bg-surface-card p-6 space-y-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100 pb-3 border-b hairline-border">
              Tóm tắt đơn hàng
            </h2>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between text-slate-700 dark:text-zinc-300 font-medium">
                <span>Tạm tính hàng hóa:</span>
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
              {shippingFee === 0 ? (
                <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Đơn hàng đã đạt mức miễn phí vận chuyển (từ 1.000.000đ)</span>
                </p>
              ) : (
                <p className="text-xs text-slate-600 dark:text-zinc-400">
                  Mua thêm{' '}
                  <span className="font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
                    {formatVND(remainingForFreeship)}
                  </span>{' '}
                  để được miễn phí vận chuyển.
                </p>
              )}
            </div>

            <div className="pt-4 border-t hairline-border flex justify-between items-baseline gap-2">
              <span className="text-sm font-bold text-slate-700 dark:text-zinc-300">
                Tổng thanh toán:
              </span>
              <div className="text-right">
                <span className="text-2xl font-mono tabular-nums font-extrabold text-slate-900 dark:text-zinc-100 block">
                  {formatVND(finalTotal)}
                </span>
                <span className="text-xs text-slate-600 dark:text-zinc-400 font-medium">
                  (Đã bao gồm VAT)
                </span>
              </div>
            </div>

            <Link
              href="/checkout"
              className="w-full min-h-[44px] py-3 px-4 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-sans font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors text-center"
            >
              <span>Tiến hành thanh toán</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>

            <div className="text-xs text-slate-600 dark:text-zinc-400 space-y-2.5 pt-3 border-t hairline-border font-medium">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-sky-700 dark:text-sky-400 flex-shrink-0" aria-hidden="true" />
                <span>Thanh toán an toàn &amp; bảo mật thông tin</span>
              </div>
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-sky-700 dark:text-sky-400 flex-shrink-0" aria-hidden="true" />
                <span>Được kiểm tra hàng trước khi thanh toán</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        variant="danger"
        title="Xóa toàn bộ giỏ hàng?"
        description={`Bạn có chắc chắn muốn xóa toàn bộ ${items.length} sản phẩm đang có trong giỏ hàng không?`}
        confirmLabel="Xóa tất cả"
        cancelLabel="Giữ lại"
        onConfirm={handleConfirmClearCart}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
