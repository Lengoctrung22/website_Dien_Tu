'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  X,
  PlusCircle,
  History,
  ArrowUpRight,
} from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { formatVND, formatDate, CATEGORIES_CONFIG } from '@/lib/utils';
import { getAdminRoleInfo } from '@/lib/rbac';
import { useToast } from '@/components/ui/Toast';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { ROLE_BADGE_STYLES, type DashboardProps, type InventoryLogItem, type InventoryProductItem } from './types';

function getCategoryLabel(slug: string): string {
  const key = slug as keyof typeof CATEGORIES_CONFIG;
  return CATEGORIES_CONFIG[key]?.label || slug;
}

function getReasonLabel(reason: string): string {
  switch (reason) {
    case 'restock':
      return 'Nhập hàng';
    case 'order_deduction':
      return 'Xuất đơn hàng';
    case 'order_cancellation':
      return 'Hoàn trả kho';
    default:
      return 'Kiểm kê';
  }
}

export default function WarehouseDashboard({ user, embedded = false }: DashboardProps) {
  const { toast } = useToast();
  const roleInfo = getAdminRoleInfo(user);
  const badgeStyle = ROLE_BADGE_STYLES[roleInfo.id];

  const [products, setProducts] = useState<InventoryProductItem[]>([]);
  const [logs, setLogs] = useState<InventoryLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState<InventoryProductItem | null>(null);
  const [changeAmountInput, setChangeAmountInput] = useState<string>('10');
  const [reason, setReason] = useState<'restock' | 'manual_adjustment'>('restock');
  const [note, setNote] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const restockModalRef = useRef<HTMLDivElement>(null);

  const refreshWarehouseData = useCallback(async () => {
    try {
      const res = await fetchApi('/admin/inventory');
      if (res.success && res.data) {
        setProducts(res.data.products || []);
        setLogs(res.data.recentLogs || []);
      } else {
        toast.error(res.message || 'Không thể tải dữ liệu kho hàng');
      }
    } catch {
      toast.error('Lỗi kết nối khi tải dữ liệu kho hàng');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    let active = true;
    fetchApi('/admin/inventory')
      .then((res) => {
        if (!active) return;
        if (res.success && res.data) {
          setProducts(res.data.products || []);
          setLogs(res.data.recentLogs || []);
        } else {
          toast.error(res.message || 'Không thể tải dữ liệu kho hàng');
        }
      })
      .catch(() => {
        if (active) toast.error('Lỗi kết nối khi tải dữ liệu kho hàng');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [toast]);

  useFocusTrap({
    active: Boolean(selectedProduct),
    containerRef: restockModalRef,
    canEscape: !modalLoading,
    onEscape: () => setSelectedProduct(null),
  });

  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;

    const trimmed = changeAmountInput.trim();
    const parsedAmount = Number(trimmed);
    if (!trimmed || Number.isNaN(parsedAmount) || !Number.isInteger(parsedAmount)) {
      const msg = 'Vui lòng nhập số lượng là số nguyên hợp lệ.';
      setValidationError(msg);
      toast.error(msg);
      return;
    }
    if (parsedAmount === 0) {
      const msg = 'Số lượng điều chỉnh phải khác 0.';
      setValidationError(msg);
      toast.error(msg);
      return;
    }
    if (reason === 'restock' && parsedAmount <= 0) {
      const msg = 'Nhập thêm hàng yêu cầu số lượng lớn hơn 0. Để giảm tồn kho, hãy chọn "Kiểm kê sai lệch / Điều chỉnh thủ công".';
      setValidationError(msg);
      toast.error(msg);
      return;
    }
    if (selectedProduct.stock + parsedAmount < 0) {
      const msg = `Tồn kho sau điều chỉnh không thể âm (hiện tại: ${selectedProduct.stock} chiếc${
        selectedProduct.stock > 0 ? `, tối thiểu: -${selectedProduct.stock}` : ', không thể giảm thêm'
      }).`;
      setValidationError(msg);
      toast.error(msg);
      return;
    }

    setValidationError(null);
    setModalLoading(true);
    try {
      const res = await fetchApi(`/products/${selectedProduct._id}/stock`, {
        method: 'PATCH',
        body: JSON.stringify({
          changeAmount: parsedAmount,
          reason,
          note: note.trim(),
        }),
      });
      if (res.success) {
        toast.success(`Đã cập nhật tồn kho cho "${selectedProduct.name}"`);
        setSelectedProduct(null);
        setNote('');
        setValidationError(null);
        await refreshWarehouseData();
      } else {
        toast.error(res.message || 'Không thể cập nhật tồn kho');
      }
    } catch {
      toast.error('Lỗi kết nối máy chủ');
    } finally {
      setModalLoading(false);
    }
  };

  const totalSKUs = products.length;
  const lowStockItems = products.filter((p) => p.stock > 0 && p.stock < 5);
  const outOfStockItems = products.filter((p) => p.stock === 0);
  const healthyStockItems = products.filter((p) => p.stock >= 5);
  const urgentItems = [...outOfStockItems, ...lowStockItems];

  const parsedChange = Number(changeAmountInput.trim());
  const hasValidNumericPreview = changeAmountInput.trim() !== '' && !Number.isNaN(parsedChange) && Number.isInteger(parsedChange);

  return (
    <>
    <div className="space-y-6 pb-10 font-sans">
      {!embedded && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-xl bg-surface-card hairline-border surface-bevel shadow-sm">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-2.5 py-0.5 rounded-md text-xs font-semibold border ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border}`}>
                {roleInfo.badgeLabel}
              </span>
              <span className="text-xs text-slate-600 dark:text-zinc-400 font-medium">
                Quản lý kho &amp; nhập hàng
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-zinc-100 tracking-tight flex items-center gap-2.5">
              <Boxes className="w-7 h-7 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
              <span>Bàn làm việc kho hàng</span>
            </h1>
            <p className="text-sm text-slate-600 dark:text-zinc-400">
              Xin chào <strong className="text-slate-900 dark:text-zinc-100 font-semibold">{user?.fullName || roleInfo.name}</strong>. Kiểm tra cảnh báo tồn kho thấp và nhập hàng kịp thời.
            </p>
          </div>

          <Link
            href="/admin/inventory"
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 text-sm font-semibold transition-colors shadow-sm self-start sm:self-auto shrink-0"
          >
            <span>Quản lý kho chi tiết</span>
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      )}

      {/* 4 Warehouse KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 sm:p-5 rounded-xl bg-surface-card hairline-border surface-bevel shadow-sm">
          <span className="text-xs font-semibold text-slate-600 dark:text-zinc-400">Tổng sản phẩm trong kho</span>
          <p className="text-3xl font-extrabold font-mono tabular-nums mt-1.5 text-slate-900 dark:text-zinc-100">{totalSKUs}</p>
          <span className="text-xs text-slate-600 dark:text-zinc-400 mt-1 block">Toàn bộ danh mục</span>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-surface-card hairline-border surface-bevel shadow-sm border-l-4 border-l-amber-500">
          <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Sắp hết hàng (&lt; 5)</span>
          </span>
          <p className="text-3xl font-extrabold font-mono tabular-nums mt-1.5 text-amber-700 dark:text-amber-400">{lowStockItems.length}</p>
          <span className="text-xs text-slate-600 dark:text-zinc-400 mt-1 block">Cần nhập thêm hàng</span>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-surface-card hairline-border surface-bevel shadow-sm border-l-4 border-l-rose-500">
          <span className="text-xs font-semibold text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
            <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Đã hết hàng (0)</span>
          </span>
          <p className="text-3xl font-extrabold font-mono tabular-nums mt-1.5 text-rose-700 dark:text-rose-400">{outOfStockItems.length}</p>
          <span className="text-xs text-slate-600 dark:text-zinc-400 mt-1 block">Không thể bán</span>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-surface-card hairline-border surface-bevel shadow-sm border-l-4 border-l-emerald-500">
          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Tồn kho ổn định</span>
          </span>
          <p className="text-3xl font-extrabold font-mono tabular-nums mt-1.5 text-emerald-700 dark:text-emerald-400">{healthyStockItems.length}</p>
          <span className="text-xs text-slate-600 dark:text-zinc-400 mt-1 block">Từ 5 chiếc trở lên</span>
        </div>
      </div>

      {/* Urgent Restock Queue */}
      <div id="urgent-restock" className="rounded-xl hairline-border surface-bevel bg-surface-card p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b hairline-border">
          <div className="flex items-start sm:items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <div>
              <h2 className="font-bold text-base text-slate-900 dark:text-zinc-100">
                Sản phẩm cần nhập hàng khẩn cấp (Tồn &lt; 5 chiếc)
              </h2>
              <p className="text-xs text-slate-600 dark:text-zinc-400">
                Chọn &ldquo;Nhập hàng nhanh&rdquo; để bổ sung số lượng tồn kho ngay.
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold font-mono tabular-nums bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 self-start sm:self-auto">
            {urgentItems.length} sản phẩm
          </span>
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-slate-600 dark:text-zinc-400">Đang kiểm tra tồn kho...</div>
        ) : urgentItems.length === 0 ? (
          <div className="py-8 text-center text-sm text-emerald-700 dark:text-emerald-400 font-medium flex flex-col items-center gap-2">
            <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
            <span>Kho hàng đang ổn định. Không có sản phẩm nào dưới 5 chiếc.</span>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b hairline-border text-slate-600 dark:text-zinc-400 text-xs font-semibold">
                <tr>
                  <th className="pb-3 px-3">Sản phẩm</th>
                  <th className="pb-3 px-3">Danh mục</th>
                  <th className="pb-3 px-3">Giá bán</th>
                  <th className="pb-3 px-3">Tồn kho hiện tại</th>
                  <th className="pb-3 px-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y hairline-border">
                {urgentItems.map((prod) => (
                  <tr key={prod._id} className="hover:bg-surface-subtle/40 transition-colors">
                    <td className="py-3 px-3">
                      <p className="font-semibold text-slate-900 dark:text-zinc-100">{prod.name}</p>
                      <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-zinc-400">
                        {prod.brand} • {prod.sku || prod._id.slice(-6)}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-700 dark:text-zinc-300">{getCategoryLabel(prod.category)}</td>
                    <td className="py-3 px-3 font-mono tabular-nums font-semibold text-slate-900 dark:text-zinc-100">{formatVND(prod.price)}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold font-mono tabular-nums ${
                          prod.stock === 0
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                            : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        {prod.stock === 0 ? 'Hết hàng (0)' : `Còn ${prod.stock} chiếc`}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProduct(prod);
                          setChangeAmountInput('10');
                          setReason('restock');
                          setNote('Nhập hàng nhanh từ bảng tổng quan kho');
                          setValidationError(null);
                        }}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-sans font-semibold text-xs whitespace-nowrap shadow-sm transition-colors cursor-pointer"
                      >
                        <PlusCircle className="w-4 h-4" aria-hidden="true" />
                        <span>Nhập hàng nhanh</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent Inventory Audit Logs */}
      <div className="rounded-xl hairline-border surface-bevel bg-surface-card p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b hairline-border">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-sky-700 dark:text-sky-400" aria-hidden="true" />
            <h2 className="font-bold text-base text-slate-900 dark:text-zinc-100">
              Nhật ký xuất nhập &amp; kiểm kê kho gần đây
            </h2>
          </div>
          <Link
            href="/admin/inventory"
            className="min-h-[40px] inline-flex items-center text-sm font-semibold text-sky-700 dark:text-sky-400 hover:underline"
          >
            Xem toàn bộ lịch sử
          </Link>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b hairline-border text-slate-600 dark:text-zinc-400 text-xs font-semibold">
              <tr>
                <th className="pb-3 px-3">Thời gian</th>
                <th className="pb-3 px-3">Sản phẩm</th>
                <th className="pb-3 px-3">Phân loại</th>
                <th className="pb-3 px-3">Thay đổi</th>
                <th className="pb-3 px-3">Tồn sau điều chỉnh</th>
                <th className="pb-3 px-3">Ghi chú</th>
              </tr>
            </thead>
            <tbody className="divide-y hairline-border">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-slate-600 dark:text-zinc-400">
                    Chưa có nhật ký xuất nhập kho nào.
                  </td>
                </tr>
              ) : (
                logs.slice(0, 8).map((log) => (
                  <tr key={log._id} className="hover:bg-surface-subtle/40 transition-colors">
                    <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-slate-600 dark:text-zinc-400 whitespace-nowrap">
                      {formatDate(log.createdAt)}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-zinc-100 truncate max-w-[220px]" title={log.productName || log.productId}>
                      {log.productName || log.productId}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-surface-elevated text-slate-700 dark:text-zinc-300 border hairline-border">
                        {getReasonLabel(log.reason)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-bold">
                      <span className={log.changeAmount > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
                        {log.changeAmount > 0 ? `+${log.changeAmount}` : log.changeAmount}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-slate-900 dark:text-zinc-100">
                      {log.newStock ?? log.resultingStock ?? '-'}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-zinc-400 truncate max-w-[180px]">
                      {log.note || '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    {/* Quick Restock Modal */}
    {selectedProduct && (
      <div
        className="fixed inset-0 z-50 !mt-0 font-sans bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
        role="presentation"
        onClick={() => {
          if (!modalLoading) setSelectedProduct(null);
        }}
      >
        <div
          ref={restockModalRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="warehouse-restock-title"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl bg-surface-card hairline-border surface-bevel p-5 sm:p-6 space-y-4 shadow-2xl"
        >
          <div className="flex items-center justify-between pb-3 border-b hairline-border">
            <h3 id="warehouse-restock-title" className="font-bold text-base text-slate-900 dark:text-zinc-100 flex items-center gap-2">
              <Boxes className="w-4 h-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
              <span>Nhập hàng nhanh / Điều chỉnh tồn kho</span>
            </h3>
            <button
              type="button"
              onClick={() => {
                if (!modalLoading) setSelectedProduct(null);
              }}
              aria-label="Đóng hộp thoại nhập kho"
              className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-surface-elevated transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="p-3 rounded-xl bg-surface-elevated/70 hairline-border space-y-1">
            <p className="font-semibold text-sm text-slate-900 dark:text-zinc-100">{selectedProduct.name}</p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-zinc-400">
              <span>
                Tồn hiện tại:{' '}
                <strong className="font-mono tabular-nums text-amber-800 dark:text-amber-400 font-bold">
                  {selectedProduct.stock}
                </strong>{' '}
                chiếc
              </span>
              <span>•</span>
              <span className="font-mono tabular-nums">Giá: {formatVND(selectedProduct.price)}</span>
            </div>
          </div>

          <form onSubmit={handleAdjustStock} noValidate className="space-y-4">
            <div>
              <label htmlFor="warehouse-restock-reason" className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5">
                Mục đích điều chỉnh
              </label>
              <select
                id="warehouse-restock-reason"
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value as 'restock' | 'manual_adjustment');
                  setValidationError(null);
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-surface-elevated hairline-border text-sm font-sans text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
              >
                <option value="restock">Nhập thêm hàng từ nhà cung cấp</option>
                <option value="manual_adjustment">Kiểm kê sai lệch / Điều chỉnh thủ công</option>
              </select>
            </div>

            <div>
              <label htmlFor="warehouse-restock-amount" className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5">
                {reason === 'manual_adjustment'
                  ? 'Số lượng điều chỉnh (+/- chiếc)'
                  : 'Số lượng nhập thêm (+ chiếc)'}
              </label>
              <input
                id="warehouse-restock-amount"
                type="number"
                required
                step={1}
                min={reason === 'manual_adjustment' ? (selectedProduct.stock > 0 ? -selectedProduct.stock : 0) : 1}
                value={changeAmountInput}
                onChange={(e) => {
                  setChangeAmountInput(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-surface-elevated hairline-border font-mono tabular-nums font-bold text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
              />
              {hasValidNumericPreview && (
                <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1.5">
                  Tồn kho mới dự kiến:{' '}
                  <strong
                    className={`font-mono tabular-nums font-bold ${
                      selectedProduct.stock + parsedChange < 0
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {selectedProduct.stock + parsedChange} chiếc
                  </strong>
                  {selectedProduct.stock + parsedChange < 0 && (
                    <span className="ml-1.5 text-rose-700 dark:text-rose-400 font-medium">
                      (Không hợp lệ: tồn kho không được âm)
                    </span>
                  )}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="warehouse-restock-note" className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5">
                Ghi chú chứng từ / Lô hàng
              </label>
              <input
                id="warehouse-restock-note"
                type="text"
                placeholder="Ví dụ: Nhập lô hàng đợt 2 theo phiếu XK-09..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-surface-elevated hairline-border text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
              />
            </div>

            {validationError && (
              <p
                role="alert"
                className="text-xs font-semibold text-rose-700 dark:text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2"
              >
                {validationError}
              </p>
            )}

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                disabled={modalLoading}
                onClick={() => setSelectedProduct(null)}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg hairline-border bg-surface-elevated hover:bg-surface-subtle text-sm font-semibold text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={modalLoading}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {modalLoading
                  ? 'Đang cập nhật...'
                  : reason === 'manual_adjustment'
                  ? 'Xác nhận điều chỉnh'
                  : 'Xác nhận nhập kho'}
              </button>
            </div>
          </form>
        </div>
      </div>
    )}
    </>
  );
}
