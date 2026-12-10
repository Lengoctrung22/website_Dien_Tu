'use client';

import { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Boxes,
  AlertTriangle,
  Search,
  PlusCircle,
  History,
  X,
} from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { formatDate, CATEGORIES_CONFIG } from '@/lib/utils';
import { getAdminRoleInfo } from '@/lib/rbac';
import { useAuthStore } from '@/store/authStore';
import { useToast } from '@/components/ui/Toast';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import AccessDenied from '@/components/admin/AccessDenied';
import { ROLE_BADGE_STYLES, type InventoryLogItem, type InventoryProductItem } from '@/components/admin/dashboards/types';

function getCategoryLabel(slug: string): string {
  const key = slug as keyof typeof CATEGORIES_CONFIG;
  return CATEGORIES_CONFIG[key]?.label || slug;
}

function getReasonLabel(reason: string): string {
  switch (reason) {
    case 'restock':
      return 'Nhập hàng thêm';
    case 'manual_adjustment':
      return 'Kiểm kê thủ công';
    case 'order_deduction':
      return 'Khách mua hàng';
    default:
      return 'Hủy đơn hoàn kho';
  }
}

function InventoryContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const filterLowStock = searchParams.get('lowStock') === 'true';

  const { user, hasPermission } = useAuthStore();
  const { toast } = useToast();
  const roleInfo = getAdminRoleInfo(user);
  const badgeStyle = ROLE_BADGE_STYLES[roleInfo.id];
  const canManageInventory = hasPermission('inventory');

  const [products, setProducts] = useState<InventoryProductItem[]>([]);
  const [logs, setLogs] = useState<InventoryLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  // Stock Adjustment Modal
  const [selectedProduct, setSelectedProduct] = useState<InventoryProductItem | null>(null);
  const [changeAmountInput, setChangeAmountInput] = useState<string>('10');
  const [reason, setReason] = useState<'restock' | 'manual_adjustment'>('restock');
  const [note, setNote] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);

  const buildInventoryUrl = useCallback((lowOnly: boolean, searchQuery: string) => {
    const params = new URLSearchParams();
    if (lowOnly) params.set('lowStockOnly', 'true');
    if (searchQuery.trim()) params.set('search', searchQuery.trim());
    return `/admin/inventory?${params.toString()}`;
  }, []);

  const refreshInventory = useCallback(async () => {
    if (!canManageInventory) return;
    try {
      const res = await fetchApi(buildInventoryUrl(filterLowStock, appliedSearch));
      if (res.success && res.data) {
        setProducts(res.data.products || []);
        setLogs(res.data.recentLogs || []);
      } else {
        toast.error(res.message || 'Không thể tải danh sách tồn kho');
      }
    } catch {
      toast.error('Lỗi kết nối khi tải danh sách tồn kho');
    } finally {
      setLoading(false);
    }
  }, [canManageInventory, filterLowStock, appliedSearch, buildInventoryUrl, toast]);

  useEffect(() => {
    if (!canManageInventory) return;
    let active = true;

    fetchApi(buildInventoryUrl(filterLowStock, appliedSearch))
      .then((res) => {
        if (!active) return;
        if (res.success && res.data) {
          setProducts(res.data.products || []);
          setLogs(res.data.recentLogs || []);
        } else {
          toast.error(res.message || 'Không thể tải danh sách tồn kho');
        }
      })
      .catch(() => {
        if (active) {
          toast.error('Lỗi kết nối khi tải danh sách tồn kho');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [canManageInventory, filterLowStock, appliedSearch, buildInventoryUrl, toast]);

  // Focus trap, Escape key & scroll lock for Stock Adjust Modal
  useFocusTrap({
    active: Boolean(selectedProduct),
    containerRef: modalRef,
    canEscape: !modalLoading,
    onEscape: () => setSelectedProduct(null),
  });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = search.trim();
    if (trimmed === appliedSearch) {
      setLoading(true);
      refreshInventory();
    } else {
      setLoading(true);
      setAppliedSearch(trimmed);
    }
  };

  const handleToggleLowStock = () => {
    const next = !filterLowStock;
    const params = new URLSearchParams(searchParams.toString());
    if (next) {
      params.set('lowStock', 'true');
    } else {
      params.delete('lowStock');
    }
    const query = params.toString();
    setLoading(true);
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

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

    if (selectedProduct.stock + parsedAmount < 0) {
      const msg = `Tồn kho sau điều chỉnh không thể âm (hiện tại: ${selectedProduct.stock} chiếc${
        selectedProduct.stock > 0 ? `, tối thiểu: -${selectedProduct.stock}` : ', không thể giảm thêm'
      }).`;
      setValidationError(msg);
      toast.error(msg);
      return;
    }

    if (reason === 'restock' && parsedAmount <= 0) {
      const msg = 'Hình thức nhập thêm hàng yêu cầu số lượng lớn hơn 0. Để giảm tồn kho, hãy chọn "Điều chỉnh kiểm kê kho".';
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
        await refreshInventory();
      } else {
        toast.error(res.message || 'Không thể cập nhật tồn kho');
      }
    } catch {
      toast.error('Không thể cập nhật tồn kho');
    } finally {
      setModalLoading(false);
    }
  };

  const lowStockCount = products.filter((p) => p.stock < 5).length;
  const parsedChange = Number(changeAmountInput.trim());
  const hasValidNumericPreview =
    changeAmountInput.trim() !== '' && !Number.isNaN(parsedChange) && Number.isInteger(parsedChange);

  if (!canManageInventory) {
    return <AccessDenied requiredPermission="inventory" />;
  }

  return (
    <>
    <div className="space-y-6 pb-10 font-sans">
      {/* Compact Role-Aware Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-xl bg-surface-card hairline-border surface-bevel shadow-sm">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-2.5 py-0.5 rounded-md text-xs font-semibold border ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border}`}>
              {roleInfo.badgeLabel}
            </span>
            <span className="text-xs text-slate-600 dark:text-zinc-400 font-medium">
              Quản lý kho hàng &amp; tồn kho
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-zinc-100 tracking-tight flex items-center gap-2.5">
            <Boxes className="w-7 h-7 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
            <span>Quản lý kho hàng &amp; cảnh báo tồn kho</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400">
            Xin chào <strong className="text-slate-900 dark:text-zinc-100 font-semibold">{user?.fullName || roleInfo.name}</strong>. Theo dõi tồn kho thực tế, cảnh báo sản phẩm dưới 5 chiếc và cập nhật nhập kho.
          </p>
        </div>
      </div>

      {/* Low stock warning banner */}
      {lowStockCount > 0 && !filterLowStock && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-100 flex flex-wrap items-center gap-2">
                <span>Cảnh báo tồn kho thấp</span>
                <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-800 dark:text-amber-300 font-mono tabular-nums text-xs font-semibold border border-amber-500/30">
                  {lowStockCount} sản phẩm &lt; 5 chiếc
                </span>
              </h2>
              <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5">
                Một số sản phẩm trong kho đang sắp hết hàng. Vui lòng kiểm tra và nhập thêm hàng kịp thời.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleToggleLowStock}
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-slate-950 font-sans font-semibold text-sm transition-colors self-start sm:self-auto flex-shrink-0 shadow-sm cursor-pointer"
          >
            Xem danh sách cần nhập
          </button>
        </div>
      )}

      {/* Search, Filter Toggle & Stock Table */}
      <div className="rounded-xl hairline-border surface-bevel bg-surface-card p-4 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <form onSubmit={handleSearchSubmit} className="flex gap-2 w-full lg:max-w-md min-w-0">
            <div className="relative flex-1 min-w-0">
              <label htmlFor="inventory-search" className="sr-only">
                Tìm kiếm sản phẩm theo tên
              </label>
              <input
                id="inventory-search"
                type="text"
                placeholder="Tìm theo tên sản phẩm..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full min-h-[44px] pl-9 pr-3 py-2 text-sm rounded-lg bg-surface-elevated hairline-border text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
              />
              <Search className="w-4 h-4 text-slate-600 dark:text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            </div>
            <button
              type="submit"
              className="min-h-[44px] px-4 py-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 text-sm font-semibold transition-colors shadow-sm cursor-pointer shrink-0"
            >
              Tìm kiếm
            </button>
          </form>

          <button
            type="button"
            onClick={handleToggleLowStock}
            aria-pressed={filterLowStock}
            className={`min-h-[40px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold border transition-colors self-start lg:self-auto shrink-0 cursor-pointer ${
              filterLowStock
                ? 'bg-amber-700 hover:bg-amber-800 text-white border-amber-700 dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-slate-950 dark:border-amber-400 shadow-sm'
                : 'bg-surface-elevated hover:bg-surface-subtle text-slate-700 dark:text-zinc-200 hairline-border'
            }`}
          >
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            <span>{filterLowStock ? 'Đang lọc: Sắp hết (< 5)' : 'Sắp hết (< 5)'}</span>
          </button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-600 dark:text-zinc-400 font-medium">
            Đang tải danh sách tồn kho...
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b hairline-border text-slate-600 dark:text-zinc-400 text-xs font-semibold">
                <tr>
                  <th className="pb-3 px-3">Tên sản phẩm</th>
                  <th className="pb-3 px-3">Danh mục</th>
                  <th className="pb-3 px-3">Hãng</th>
                  <th className="pb-3 px-3">Đã bán</th>
                  <th className="pb-3 px-3">Tồn kho hiện tại</th>
                  <th className="pb-3 px-3">Trạng thái cảnh báo</th>
                  <th className="pb-3 px-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y hairline-border">
                {products.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-slate-600 dark:text-zinc-400 font-medium">
                      Không tìm thấy sản phẩm nào phù hợp với điều kiện lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                  products.map((p) => {
                    const isLow = p.stock < 5;
                    const isOut = p.stock <= 0;
                    return (
                      <tr key={p._id} className="hover:bg-surface-subtle/30 dark:hover:bg-surface-elevated/40 transition-colors">
                        <td className="py-3 px-3 font-medium text-slate-900 dark:text-zinc-100 max-w-xs truncate" title={p.name}>
                          {p.name}
                        </td>
                        <td className="py-3 px-3 text-slate-700 dark:text-zinc-300">{getCategoryLabel(p.category)}</td>
                        <td className="py-3 px-3 font-semibold text-slate-900 dark:text-zinc-100">{p.brand}</td>
                        <td className="py-3 px-3 font-medium text-slate-700 dark:text-zinc-300 tabular-nums font-mono">{p.soldCount || 0}</td>
                        <td className="py-3 px-3">
                          <span className="text-sm font-bold text-slate-900 dark:text-zinc-100 tabular-nums font-mono">
                            {p.stock}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          {isOut ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20 whitespace-nowrap">
                              Hết hàng
                            </span>
                          ) : isLow ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-amber-500/10 text-amber-800 dark:text-amber-400 border border-amber-500/20 whitespace-nowrap">
                              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Sắp hết (&lt; 5)</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 whitespace-nowrap">
                              Đầy đủ tồn
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProduct(p);
                              setChangeAmountInput('10');
                              setReason('restock');
                              setNote('');
                              setValidationError(null);
                            }}
                            className="min-h-[40px] px-3 py-2 rounded-lg bg-surface-elevated hover:bg-surface-subtle text-slate-900 dark:text-zinc-100 font-sans font-semibold text-xs whitespace-nowrap inline-flex items-center gap-1.5 border hairline-border transition-colors shadow-sm cursor-pointer"
                          >
                            <PlusCircle className="w-4 h-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
                            <span>Nhập / Sửa kho</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inventory Audit Log */}
      <div className="rounded-xl hairline-border surface-bevel bg-surface-card p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b hairline-border">
          <History className="w-5 h-5 text-sky-700 dark:text-sky-400" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100">
            Lịch sử nhập hàng &amp; điều chỉnh tồn kho gần đây
          </h2>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b hairline-border text-slate-600 dark:text-zinc-400 text-xs font-semibold">
              <tr>
                <th className="pb-2.5 px-3">Thời gian</th>
                <th className="pb-2.5 px-3">Sản phẩm</th>
                <th className="pb-2.5 px-3">Biến động</th>
                <th className="pb-2.5 px-3">Tồn trước → sau</th>
                <th className="pb-2.5 px-3">Lý do</th>
                <th className="pb-2.5 px-3">Người cập nhật</th>
              </tr>
            </thead>
            <tbody className="divide-y hairline-border">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-600 dark:text-zinc-400 font-medium">
                    Chưa có lịch sử điều chỉnh tồn kho nào.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log._id} className="hover:bg-surface-subtle/30 dark:hover:bg-surface-elevated/40 transition-colors">
                    <td className="py-2.5 px-3 text-slate-600 dark:text-zinc-400 font-mono text-xs tabular-nums whitespace-nowrap">
                      {formatDate(log.createdAt)}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-zinc-100 max-w-xs truncate" title={log.productName}>
                      {log.productName}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          log.changeAmount > 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {log.changeAmount > 0 ? `+${log.changeAmount}` : log.changeAmount}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-zinc-400 font-mono text-xs tabular-nums whitespace-nowrap">
                      {log.previousStock ?? '-'} → <strong className="text-slate-900 dark:text-zinc-100 font-bold">{log.newStock ?? log.resultingStock ?? '-'}</strong>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-surface-elevated hairline-border text-slate-700 dark:text-zinc-300 text-xs font-medium">
                        {getReasonLabel(log.reason)}
                      </span>
                      {log.note && (
                        <span className="text-xs text-slate-600 dark:text-zinc-400 block mt-0.5">
                          {log.note}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-zinc-400 text-xs font-medium">
                      {log.updatedBy || 'Hệ thống'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    {/* Adjust Stock Modal */}
    {selectedProduct && (
      <div
        className="fixed inset-0 z-50 !mt-0 font-sans bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
        role="presentation"
        onClick={() => {
          if (!modalLoading) setSelectedProduct(null);
        }}
      >
        <div
          ref={modalRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="stock-adjust-modal-title"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl bg-surface-card hairline-border surface-bevel p-5 sm:p-6 space-y-4 shadow-2xl"
        >
          <div className="flex items-center justify-between pb-3 border-b hairline-border">
            <h3 id="stock-adjust-modal-title" className="font-bold text-base text-slate-900 dark:text-zinc-100">
              Điều chỉnh tồn kho
            </h3>
            <button
              type="button"
              onClick={() => {
                if (!modalLoading) setSelectedProduct(null);
              }}
              aria-label="Đóng hộp thoại điều chỉnh tồn kho"
              className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-surface-elevated transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="p-3 rounded-xl bg-surface-elevated/70 hairline-border space-y-1">
            <p className="text-sm font-medium text-slate-600 dark:text-zinc-300">
              Sản phẩm: <strong className="text-slate-900 dark:text-zinc-100">{selectedProduct.name}</strong>
            </p>
            <p className="text-xs text-slate-600 dark:text-zinc-400">
              Tồn kho hiện tại:{' '}
              <strong className="text-slate-900 dark:text-zinc-100 font-mono font-bold tabular-nums">
                {selectedProduct.stock}
              </strong>{' '}
              chiếc
            </p>
          </div>

          <form onSubmit={handleAdjustStock} noValidate className="space-y-4">
            <div>
              <label htmlFor="stock-reason" className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5">
                Hình thức điều chỉnh
              </label>
              <select
                id="stock-reason"
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value as 'restock' | 'manual_adjustment');
                  setValidationError(null);
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-surface-elevated hairline-border text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-sky-500/50 font-medium"
              >
                <option value="restock">Nhập thêm hàng mới vào kho (+)</option>
                <option value="manual_adjustment">Điều chỉnh kiểm kê kho</option>
              </select>
            </div>

            <div>
              <label htmlFor="stock-amount" className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5">
                {reason === 'manual_adjustment'
                  ? 'Số lượng thay đổi (dương là cộng thêm, âm là trừ đi)'
                  : 'Số lượng nhập thêm (+ chiếc)'}
              </label>
              <input
                id="stock-amount"
                type="number"
                required
                step={1}
                min={reason === 'manual_adjustment' ? (selectedProduct.stock > 0 ? -selectedProduct.stock : 0) : 1}
                value={changeAmountInput}
                onChange={(e) => {
                  setChangeAmountInput(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-surface-elevated hairline-border font-mono font-bold tabular-nums text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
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
              <label htmlFor="stock-note" className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5">
                Ghi chú nội bộ
              </label>
              <input
                id="stock-note"
                type="text"
                placeholder="Ví dụ: Nhập lô hàng tháng 9, PO-1029..."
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
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 text-sm font-semibold transition-colors disabled:opacity-50 shadow-sm cursor-pointer"
              >
                {modalLoading ? 'Đang lưu...' : 'Xác nhận lưu'}
              </button>
            </div>
          </form>
        </div>
      </div>
    )}
    </>
  );
}

function InventoryContainer() {
  return <InventoryContent />;
}

export default function InventoryPage() {
  const { hasPermission } = useAuthStore();

  if (!hasPermission('inventory')) {
    return <AccessDenied requiredPermission="inventory" />;
  }

  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm font-sans font-medium text-slate-600 dark:text-zinc-400">
          Đang tải kho hàng...
        </div>
      }
    >
      <InventoryContainer />
    </Suspense>
  );
}
