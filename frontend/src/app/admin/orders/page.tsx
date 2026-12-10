'use client';

import { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  ShoppingCart,
  Search,
  CheckCircle2,
  Eye,
  X,
  Zap,
  Truck,
  PackageCheck,
  RefreshCw,
  Clock,
  RotateCcw,
  Check,
} from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { formatVND, formatDate, ORDER_STATUS_MAP } from '@/lib/utils';
import { getAdminRoleInfo } from '@/lib/rbac';
import { useAuthStore } from '@/store/authStore';
import { useToast } from '@/components/ui/Toast';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import AccessDenied from '@/components/admin/AccessDenied';
import { ROLE_BADGE_STYLES, type OrderRecord } from '@/components/admin/dashboards/types';

function OrdersContent({ initialStatus }: { initialStatus: string }) {
  const { user, hasPermission } = useAuthStore();
  const { toast } = useToast();
  const roleInfo = getAdminRoleInfo(user);
  const badgeStyle = ROLE_BADGE_STYLES[roleInfo.id];
  const canManageOrders = hasPermission('orders');

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoSync, setAutoSync] = useState(true);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<OrderRecord | null>(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const orderModalRef = useRef<HTMLDivElement>(null);

  const buildOrdersUrl = useCallback((searchQuery: string, status: string) => {
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('search', searchQuery.trim());
    if (status) params.set('status', status);
    params.set('limit', '50');
    return `/orders?${params.toString()}`;
  }, []);

  const refreshOrders = useCallback(
    async (silent = false) => {
      if (!canManageOrders) return;
      if (!silent) setIsRefreshing(true);

      try {
        const res = await fetchApi(buildOrdersUrl(appliedSearch, statusFilter));
        if (res.success && res.data) {
          setOrders(res.data.orders || []);
        } else if (!silent) {
          toast.error(res.message || 'Không thể tải danh sách đơn hàng');
        }
      } catch {
        if (!silent) {
          toast.error('Lỗi kết nối khi tải danh sách đơn hàng');
        }
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [canManageOrders, appliedSearch, statusFilter, buildOrdersUrl, toast]
  );

  // Fetch on mount & whenever appliedSearch or statusFilter changes
  useEffect(() => {
    if (!canManageOrders) return;
    let active = true;

    fetchApi(buildOrdersUrl(appliedSearch, statusFilter))
      .then((res) => {
        if (!active) return;
        if (res.success && res.data) {
          setOrders(res.data.orders || []);
        } else {
          toast.error(res.message || 'Không thể tải danh sách đơn hàng');
        }
      })
      .catch(() => {
        if (active) {
          toast.error('Lỗi kết nối khi tải danh sách đơn hàng');
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          setIsRefreshing(false);
        }
      });

    return () => {
      active = false;
    };
  }, [canManageOrders, appliedSearch, statusFilter, buildOrdersUrl, toast]);

  // Auto-sync polling every 10 seconds
  useEffect(() => {
    if (!autoSync || !canManageOrders) return;
    const interval = setInterval(() => {
      refreshOrders(true);
    }, 10000);
    return () => clearInterval(interval);
  }, [autoSync, canManageOrders, refreshOrders]);

  // Focus trap, Escape key & scroll lock for Order Detail Modal
  useFocusTrap({
    active: Boolean(selectedOrder),
    containerRef: orderModalRef,
    canEscape: !cancelTarget,
    onEscape: () => setSelectedOrder(null),
  });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = search.trim();
    if (trimmed === appliedSearch) {
      refreshOrders(false);
    } else {
      setIsRefreshing(true);
      setAppliedSearch(trimmed);
    }
  };

  // 1. Automatic Payment Verification
  const handleAutoVerifyPayment = async (orderId: string) => {
    setActionLoadingId(orderId);
    try {
      const res = await fetchApi(`/orders/${orderId}/verify-payment`, {
        method: 'POST',
      });
      if (res.success && res.data) {
        setOrders((prev) =>
          prev.map((o) => (o._id === orderId ? { ...o, ...res.data } : o))
        );
        toast.success(res.message || 'Đã xác nhận thanh toán và chuyển đơn sang "Đang xử lý"');
      } else {
        toast.error(res.message || 'Không thể xác nhận thanh toán tự động');
      }
    } catch {
      toast.error('Lỗi kết nối khi xác thực thanh toán');
    } finally {
      setActionLoadingId(null);
    }
  };

  // 2. Auto-Advance Next Order Progression
  const handleAutoAdvance = async (order: OrderRecord) => {
    setActionLoadingId(order._id);
    try {
      const res = await fetchApi(`/orders/${order._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ autoAdvance: true }),
      });
      if (res.success && res.data) {
        setOrders((prev) =>
          prev.map((o) => (o._id === order._id ? { ...o, ...res.data } : o))
        );
        toast.success(res.message || 'Đã chuyển trạng thái đơn hàng sang bước tiếp theo');
      } else {
        toast.error(res.message || 'Không thể chuyển trạng thái');
      }
    } catch {
      toast.error('Lỗi kết nối khi cập nhật tiến trình');
    } finally {
      setActionLoadingId(null);
    }
  };

  // 3. Manual Specific Status Transition (e.g. Cancel)
  const handleConfirmCancelOrder = async () => {
    if (!cancelTarget) return;
    setCancelLoading(true);
    setActionLoadingId(cancelTarget._id);
    try {
      const res = await fetchApi(`/orders/${cancelTarget._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ orderStatus: 'cancelled' }),
      });
      if (res.success && res.data) {
        setOrders((prev) =>
          prev.map((o) => (o._id === cancelTarget._id ? { ...o, ...res.data } : o))
        );
        toast.success(
          res.message || `Đã hủy đơn #${cancelTarget.orderCode} và hoàn trả tồn kho`
        );
        setCancelTarget(null);
      } else {
        toast.error(res.message || 'Không thể hủy đơn hàng');
        await refreshOrders(false);
      }
    } catch {
      toast.error('Lỗi kết nối khi hủy đơn hàng');
      await refreshOrders(false);
    } finally {
      setCancelLoading(false);
      setActionLoadingId(null);
    }
  };

  const getOrderStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 whitespace-nowrap">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{ORDER_STATUS_MAP.pending.label}</span>
          </span>
        );
      case 'processing':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-sky-500/15 text-sky-800 dark:text-sky-300 border border-sky-500/30 whitespace-nowrap">
            <Zap className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{ORDER_STATUS_MAP.processing.label}</span>
          </span>
        );
      case 'shipping':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-indigo-500/15 text-indigo-800 dark:text-indigo-300 border border-indigo-500/30 whitespace-nowrap">
            <Truck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{ORDER_STATUS_MAP.shipping.label}</span>
          </span>
        );
      case 'delivered':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 whitespace-nowrap">
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{ORDER_STATUS_MAP.delivered.label}</span>
          </span>
        );
      case 'cancelled':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-500/30 whitespace-nowrap">
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Đã hủy (Hoàn kho)</span>
          </span>
        );
      default:
        return <span className="text-xs font-medium text-slate-600 dark:text-zinc-400">{status}</span>;
    }
  };

  const getPaymentStatusBadge = (status: string, paymentMethod?: string) => {
    if ((paymentMethod === 'ONLINE' || paymentMethod === 'QR') && status === 'pending') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 whitespace-nowrap">
          <Clock className="w-3 h-3" aria-hidden="true" />
          <span>Chờ đối soát chuyển khoản</span>
        </span>
      );
    }
    switch (status) {
      case 'paid':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 whitespace-nowrap">
            Đã thanh toán
          </span>
        );
      case 'unpaid':
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/25 whitespace-nowrap">
            Chưa thanh toán
          </span>
        );
      case 'refunded':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/25 whitespace-nowrap">
            Đã hoàn tiền
          </span>
        );
      default:
        return <span className="text-xs font-medium text-slate-600 dark:text-zinc-400">{status}</span>;
    }
  };

  // Metrics summary
  const totalOrders = orders.length;
  const pendingOrders = orders.filter((o) => o.orderStatus === 'pending' || o.paymentStatus === 'pending').length;
  const shippingOrders = orders.filter((o) => o.orderStatus === 'shipping' || o.orderStatus === 'processing').length;
  const paidRevenue = orders
    .filter((o) => o.paymentStatus === 'paid')
    .reduce((sum, o) => sum + (o.totalAmount || 0), 0);

  if (!canManageOrders) {
    return <AccessDenied requiredPermission="orders" />;
  }

  return (
    <>
    <div className="space-y-6 pb-12 font-sans">
      {/* Compact Role-Aware Header + Auto-Sync Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5 rounded-xl bg-surface-card hairline-border surface-bevel shadow-sm">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-2.5 py-0.5 rounded-md text-xs font-semibold border ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border}`}>
              {roleInfo.badgeLabel}
            </span>
            <span className="text-xs text-slate-600 dark:text-zinc-400 font-medium">
              Xử lý tiến trình đơn hàng
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-zinc-100 tracking-tight flex items-center gap-2.5">
            <ShoppingCart className="w-7 h-7 text-sky-700 dark:text-sky-400 shrink-0" aria-hidden="true" />
            <span>Quản lý đơn hàng</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400">
            Xin chào <strong className="text-slate-900 dark:text-zinc-100 font-semibold">{user?.fullName || roleInfo.name}</strong>. Tiếp nhận đơn mới, xác thực thanh toán và cập nhật tiến trình giao hàng.
          </p>
        </div>

        {/* Real-time controls */}
        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setAutoSync((prev) => !prev)}
            aria-pressed={autoSync}
            className="min-h-[40px] flex items-center gap-2 px-3 py-2 rounded-lg bg-surface-elevated hover:bg-surface-subtle border hairline-border shadow-sm text-xs font-semibold text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                autoSync ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-zinc-500'
              }`}
              aria-hidden="true"
            />
            <span>{autoSync ? 'Tự động đồng bộ: Bật' : 'Tự động đồng bộ: Tắt'}</span>
          </button>

          <button
            type="button"
            onClick={() => refreshOrders(false)}
            disabled={loading || isRefreshing}
            className="min-h-[40px] flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface-elevated hover:bg-surface-subtle text-slate-900 dark:text-zinc-100 border hairline-border text-sm font-semibold transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
            title="Làm mới danh sách đơn hàng"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* 4 Metric Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 sm:p-5 rounded-xl bg-surface-card hairline-border surface-bevel shadow-sm">
          <span className="text-xs font-semibold text-slate-600 dark:text-zinc-400 block">Tổng đơn hàng</span>
          <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-zinc-100 font-mono tabular-nums mt-1">{totalOrders}</p>
          <span className="text-xs text-slate-600 dark:text-zinc-400">Trong bộ lọc hiện tại</span>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-surface-card hairline-border surface-bevel shadow-sm">
          <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 block">Cần xử lý / Chưa thanh toán</span>
          <p className="text-2xl sm:text-3xl font-extrabold text-amber-700 dark:text-amber-400 font-mono tabular-nums mt-1">{pendingOrders}</p>
          <span className="text-xs text-slate-600 dark:text-zinc-400">Chờ duyệt &amp; đối soát</span>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-surface-card hairline-border surface-bevel shadow-sm">
          <span className="text-xs font-semibold text-sky-700 dark:text-sky-400 block">Đang đóng gói / Giao</span>
          <p className="text-2xl sm:text-3xl font-extrabold text-sky-700 dark:text-sky-400 font-mono tabular-nums mt-1">{shippingOrders}</p>
          <span className="text-xs text-slate-600 dark:text-zinc-400">Đang trong tiến trình</span>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-surface-card hairline-border surface-bevel shadow-sm">
          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 block">Doanh thu thực nhận</span>
          <p className="text-xl sm:text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums mt-1">{formatVND(paidRevenue)}</p>
          <span className="text-xs text-slate-600 dark:text-zinc-400">Đã thanh toán thành công</span>
        </div>
      </div>

      {/* Filter and Table Card */}
      <div className="rounded-xl hairline-border surface-bevel bg-surface-card p-4 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <form onSubmit={handleSearchSubmit} className="flex gap-2 w-full lg:max-w-md min-w-0">
            <div className="relative flex-1 min-w-0">
              <label htmlFor="orders-search" className="sr-only">
                Tìm kiếm đơn hàng theo mã đơn, tên hoặc số điện thoại
              </label>
              <input
                id="orders-search"
                type="text"
                placeholder="Tìm mã đơn (#TG...), tên, SĐT khách..."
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
              Lọc
            </button>
          </form>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full lg:w-auto min-w-0">
            <label htmlFor="orders-status-filter" className="text-sm font-semibold text-slate-700 dark:text-zinc-300 shrink-0">
              Trạng thái:
            </label>
            <select
              id="orders-status-filter"
              value={statusFilter}
              onChange={(e) => {
                setIsRefreshing(true);
                setStatusFilter(e.target.value);
              }}
              className="flex-1 lg:flex-initial min-w-0 max-w-full min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium bg-surface-elevated hairline-border text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
            >
              <option value="" className="bg-surface-card text-slate-900 dark:text-zinc-100">Tất cả trạng thái</option>
              <option value="pending" className="bg-surface-card text-slate-900 dark:text-zinc-100">{ORDER_STATUS_MAP.pending.label}</option>
              <option value="processing" className="bg-surface-card text-slate-900 dark:text-zinc-100">{ORDER_STATUS_MAP.processing.label}</option>
              <option value="shipping" className="bg-surface-card text-slate-900 dark:text-zinc-100">{ORDER_STATUS_MAP.shipping.label}</option>
              <option value="delivered" className="bg-surface-card text-slate-900 dark:text-zinc-100">{ORDER_STATUS_MAP.delivered.label}</option>
              <option value="cancelled" className="bg-surface-card text-slate-900 dark:text-zinc-100">{ORDER_STATUS_MAP.cancelled.label}</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-600 dark:text-zinc-400 font-medium flex flex-col items-center gap-2">
            <RefreshCw className="w-5 h-5 animate-spin text-sky-700 dark:text-sky-400" aria-hidden="true" />
            <span>Đang tải danh sách đơn hàng...</span>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[840px] text-left text-sm">
              <thead className="border-b hairline-border text-slate-600 dark:text-zinc-400 text-xs font-semibold">
                <tr>
                  <th className="pb-3 px-3">Mã đơn &amp; Ngày</th>
                  <th className="pb-3 px-3">Khách hàng</th>
                  <th className="pb-3 px-3">Tổng tiền</th>
                  <th className="pb-3 px-3">Thanh toán</th>
                  <th className="pb-3 px-3">Tiến trình đơn</th>
                  <th className="pb-3 px-3 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y hairline-border">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-sm text-slate-600 dark:text-zinc-400 font-medium">
                      Chưa có đơn hàng nào phù hợp với bộ lọc tìm kiếm.
                    </td>
                  </tr>
                ) : (
                  orders.map((o) => {
                    const isOrderActionLoading = actionLoadingId === o._id;
                    const canAdvance = o.orderStatus === 'pending' || o.orderStatus === 'processing' || o.orderStatus === 'shipping';
                    const canCancel = o.orderStatus !== 'delivered' && o.orderStatus !== 'cancelled';

                    return (
                      <tr key={o._id} className="hover:bg-surface-subtle/30 dark:hover:bg-surface-elevated/40 transition-colors">
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-zinc-100 block tracking-tight">
                            #{o.orderCode?.replace(/^#/, '')}
                          </span>
                          <span className="text-xs text-slate-600 dark:text-zinc-400 font-mono tabular-nums">
                            {formatDate(o.createdAt)}
                          </span>
                        </td>

                        <td className="py-3 px-3">
                          <p className="font-semibold text-slate-900 dark:text-zinc-100">
                            {o.customerInfo?.name}
                          </p>
                          <span className="text-xs text-slate-600 dark:text-zinc-400 font-mono tabular-nums block">
                            {o.customerInfo?.phone}
                          </span>
                          {o.userId && typeof o.userId === 'object' && o.userId.fullName && (
                            <span
                              className="text-xs text-sky-700 dark:text-sky-400 block mt-0.5"
                              title={`Tài khoản đặt: ${o.userId.fullName} (${o.userId.email})`}
                            >
                              TK: {o.userId.fullName}
                              {o.userId.fullName !== o.customerInfo?.name ? ` (${o.userId.email})` : ''}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="font-bold text-slate-900 dark:text-zinc-100 font-mono tabular-nums block">
                            {formatVND(o.totalAmount)}
                          </span>
                          <span className="text-xs text-slate-600 dark:text-zinc-400 font-mono tabular-nums">
                            {o.items?.reduce((sum, i) => sum + i.quantity, 0) || 0} sản phẩm
                          </span>
                        </td>

                        <td className="py-3 px-3">
                          <div className="flex flex-col gap-1.5 items-start">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-surface-elevated border hairline-border text-slate-700 dark:text-zinc-300">
                                {o.paymentMethod || 'COD'}
                              </span>
                              {getPaymentStatusBadge(o.paymentStatus, o.paymentMethod)}
                            </div>

                            {o.paymentStatus === 'pending' && canCancel && (
                              <button
                                type="button"
                                onClick={() => handleAutoVerifyPayment(o._id)}
                                disabled={isOrderActionLoading}
                                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white dark:bg-emerald-400 dark:hover:bg-emerald-300 dark:text-slate-950 font-sans text-xs font-semibold whitespace-nowrap shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
                                title="Xác nhận đã nhận tiền chuyển khoản và chuyển trạng thái sang Đã thanh toán"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Xác nhận đã nhận tiền</span>
                              </button>
                            )}

                            {o.vnpayTransactionNo && (
                              <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-zinc-400">
                                Ref: {o.vnpayTransactionNo}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-3">
                          <div className="flex flex-col gap-2 items-start">
                            <div>{getOrderStatusBadge(o.orderStatus)}</div>

                            {canAdvance && (
                              <div className="flex flex-wrap items-center gap-2">
                                {o.orderStatus === 'pending' && (
                                  <button
                                    type="button"
                                    onClick={() => handleAutoAdvance(o)}
                                    disabled={isOrderActionLoading}
                                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-sans text-xs font-semibold whitespace-nowrap shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
                                  >
                                    <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Xác nhận &amp; Đóng gói</span>
                                  </button>
                                )}

                                {o.orderStatus === 'processing' && (
                                  <button
                                    type="button"
                                    onClick={() => handleAutoAdvance(o)}
                                    disabled={isOrderActionLoading}
                                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-sans text-xs font-semibold whitespace-nowrap shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
                                  >
                                    <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Xuất kho giao hàng</span>
                                  </button>
                                )}

                                {o.orderStatus === 'shipping' && (
                                  <button
                                    type="button"
                                    onClick={() => handleAutoAdvance(o)}
                                    disabled={isOrderActionLoading}
                                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white dark:bg-emerald-400 dark:hover:bg-emerald-300 dark:text-slate-950 font-sans text-xs font-semibold whitespace-nowrap shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
                                    title="Nhân viên xác nhận thay thế khi khách nhận hàng trực tiếp"
                                  >
                                    <PackageCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Xác nhận đã giao</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => setCancelTarget(o)}
                                  disabled={isOrderActionLoading}
                                  className="min-h-[40px] px-3 py-2 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-sans font-semibold text-rose-700 dark:text-rose-300 transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  Hủy đơn
                                </button>
                              </div>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(o)}
                            className="w-10 h-10 inline-flex items-center justify-center rounded-lg border hairline-border bg-surface-elevated text-slate-700 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-surface-subtle transition-colors cursor-pointer"
                            aria-label={`Xem chi tiết đơn hàng #${o.orderCode}`}
                            title="Xem chi tiết đơn hàng"
                          >
                            <Eye className="w-4 h-4" aria-hidden="true" />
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
    </div>

    {/* Order Detail Modal */}
    {selectedOrder && (
      <div
        className="fixed inset-0 z-50 !mt-0 font-sans bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
        role="presentation"
        onClick={() => setSelectedOrder(null)}
      >
        <div
          ref={orderModalRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-detail-modal-title"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-lg rounded-xl bg-surface-card hairline-border surface-bevel p-5 sm:p-6 space-y-4 shadow-2xl overflow-y-auto max-h-[90vh]"
        >
          <div className="flex items-center justify-between pb-3 border-b hairline-border">
            <h3 id="order-detail-modal-title" className="font-bold text-base text-slate-900 dark:text-zinc-100 flex items-center gap-2">
              <span>Chi tiết đơn hàng</span>
              <span className="font-mono tabular-nums text-sky-700 dark:text-sky-400 font-bold">#{selectedOrder.orderCode?.replace(/^#/, '')}</span>
            </h3>
            <button
              type="button"
              onClick={() => setSelectedOrder(null)}
              aria-label="Đóng chi tiết đơn hàng"
              className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-surface-elevated transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-surface-elevated/70 hairline-border text-sm space-y-2.5">
            <div className="flex justify-between items-center gap-2">
              <span className="text-slate-600 dark:text-zinc-400">Phương thức:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-zinc-100">{selectedOrder.paymentMethod || 'COD'}</span>
            </div>
            <div className="flex justify-between items-center gap-2">
              <span className="text-slate-600 dark:text-zinc-400">Thanh toán:</span>
              <div>{getPaymentStatusBadge(selectedOrder.paymentStatus, selectedOrder.paymentMethod)}</div>
            </div>
            <div className="flex justify-between items-center gap-2">
              <span className="text-slate-600 dark:text-zinc-400">Trạng thái:</span>
              <div>{getOrderStatusBadge(selectedOrder.orderStatus)}</div>
            </div>
            {selectedOrder.vnpayTransactionNo && (
              <div className="flex justify-between items-center gap-2 pt-2 border-t hairline-border">
                <span className="text-slate-600 dark:text-zinc-400">Mã giao dịch:</span>
                <span className="font-mono tabular-nums font-bold text-sky-700 dark:text-sky-400">{selectedOrder.vnpayTransactionNo}</span>
              </div>
            )}
          </div>

          <div className="p-3.5 rounded-xl bg-surface-elevated/70 hairline-border text-sm space-y-1.5">
            <p>
              <strong className="font-semibold text-slate-900 dark:text-zinc-100">Người nhận hàng:</strong>{' '}
              {selectedOrder.customerInfo?.name}
            </p>
            {selectedOrder.userId && typeof selectedOrder.userId === 'object' && selectedOrder.userId.fullName && (
              <p>
                <strong className="font-semibold text-slate-900 dark:text-zinc-100">Tài khoản đặt:</strong>{' '}
                <span className="text-sky-700 dark:text-sky-400 font-semibold">
                  {selectedOrder.userId.fullName}
                </span>{' '}
                <span className="text-slate-600 dark:text-zinc-400 font-mono text-xs">({selectedOrder.userId.email})</span>
              </p>
            )}
            <p>
              <strong className="font-semibold text-slate-900 dark:text-zinc-100">Số điện thoại:</strong>{' '}
              <span className="font-mono tabular-nums">{selectedOrder.customerInfo?.phone}</span>
            </p>
            <p>
              <strong className="font-semibold text-slate-900 dark:text-zinc-100">Địa chỉ:</strong>{' '}
              {selectedOrder.customerInfo?.address}
            </p>
            {selectedOrder.customerInfo?.note && (
              <p className="italic text-slate-600 dark:text-zinc-400">
                Ghi chú: {selectedOrder.customerInfo.note}
              </p>
            )}
          </div>

          <div className="space-y-2 text-sm">
            <h4 className="font-semibold text-slate-800 dark:text-zinc-200">Danh sách sản phẩm:</h4>
            <div className="divide-y hairline-border rounded-xl border hairline-border overflow-hidden">
              {selectedOrder.items?.map((item, i) => (
                <div key={`${item.productId || item.name}-${i}`} className="p-3 flex justify-between items-center gap-3 hover:bg-surface-subtle/20">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 dark:text-zinc-100">{item.name}</p>
                    <span className="text-slate-600 dark:text-zinc-400 font-mono text-xs tabular-nums">
                      {formatVND(item.price)} × {item.quantity}
                    </span>
                  </div>
                  <span className="font-bold text-slate-900 dark:text-zinc-100 font-mono tabular-nums shrink-0">
                    {formatVND(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t hairline-border flex justify-between items-center text-sm">
            <span className="font-semibold text-slate-700 dark:text-zinc-300">Tổng thanh toán:</span>
            <span className="text-lg font-extrabold text-slate-900 dark:text-zinc-100 font-mono tabular-nums">
              {formatVND(selectedOrder.totalAmount)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setSelectedOrder(null)}
            className="w-full min-h-[44px] py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-sans font-semibold text-sm transition-colors shadow-sm cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    )}

    {/* Cancel Order Confirmation Dialog */}
    <ConfirmDialog
      open={Boolean(cancelTarget)}
      variant="danger"
      title="Hủy đơn hàng?"
      description={
        cancelTarget
          ? `Bạn có chắc muốn hủy đơn hàng #${cancelTarget.orderCode?.replace(/^#/, '')}? Tồn kho sản phẩm trong đơn sẽ được tự động hoàn lại.`
          : ''
      }
      confirmLabel="Xác nhận hủy đơn"
      cancelLabel="Giữ lại"
      loading={cancelLoading}
      onConfirm={handleConfirmCancelOrder}
      onCancel={() => {
        if (!cancelLoading) setCancelTarget(null);
      }}
    />
    </>
  );
}

function OrdersContainer() {
  const searchParams = useSearchParams();
  const statusParam = searchParams.get('status') || '';
  return <OrdersContent key={statusParam} initialStatus={statusParam} />;
}

export default function AdminOrdersPage() {
  const { hasPermission } = useAuthStore();

  if (!hasPermission('orders')) {
    return <AccessDenied requiredPermission="orders" />;
  }

  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm font-sans font-medium text-slate-600 dark:text-zinc-400">
          Đang tải danh sách đơn hàng...
        </div>
      }
    >
      <OrdersContainer />
    </Suspense>
  );
}
