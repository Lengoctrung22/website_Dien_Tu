'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  ShoppingCart,
  Package,
  Clock,
  Truck,
  CheckCircle2,
  Zap,
  RefreshCw,
  ArrowUpRight,
} from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { formatVND, ORDER_STATUS_MAP } from '@/lib/utils';
import { getAdminRoleInfo } from '@/lib/rbac';
import { useToast } from '@/components/ui/Toast';
import { ROLE_BADGE_STYLES, type DashboardProps, type OrderRecord } from './types';

export default function OrdersDashboard({ user, embedded = false }: DashboardProps) {
  const { toast } = useToast();
  const roleInfo = getAdminRoleInfo(user);
  const badgeStyle = ROLE_BADGE_STYLES[roleInfo.id];

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<'all' | 'urgent' | 'shipping' | 'delivered'>('all');

  const refreshOrders = useCallback(async (showSpinner = true) => {
    if (showSpinner) setIsRefreshing(true);
    try {
      const res = await fetchApi('/orders?limit=50');
      if (res.success && res.data) {
        setOrders(res.data.orders || []);
      } else {
        toast.error(res.message || 'Không thể tải danh sách đơn hàng');
      }
    } catch {
      toast.error('Lỗi kết nối khi tải danh sách đơn hàng');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [toast]);

  useEffect(() => {
    let active = true;
    fetchApi('/orders?limit=50')
      .then((res) => {
        if (!active) return;
        if (res.success && res.data) {
          setOrders(res.data.orders || []);
        } else {
          toast.error(res.message || 'Không thể tải danh sách đơn hàng');
        }
      })
      .catch(() => {
        if (active) toast.error('Lỗi kết nối khi tải danh sách đơn hàng');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const interval = setInterval(() => {
      refreshOrders(false);
    }, 10000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [refreshOrders, toast]);

  const handleAutoVerifyPayment = async (orderId: string) => {
    setActionLoadingId(orderId);
    try {
      const res = await fetchApi(`/orders/${orderId}/verify-payment`, { method: 'POST' });
      if (res.success && res.data) {
        setOrders((prev) => prev.map((o) => (o._id === orderId ? { ...o, ...res.data } : o)));
        toast.success('Đã xác nhận thanh toán & chuyển đơn sang trạng thái Đang xử lý');
      } else {
        toast.error(res.message || 'Lỗi xác thực thanh toán');
      }
    } catch {
      toast.error('Không thể kết nối máy chủ');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleAutoAdvance = async (order: OrderRecord) => {
    setActionLoadingId(order._id);
    let nextStatus = '';
    if (order.orderStatus === 'pending') nextStatus = 'processing';
    else if (order.orderStatus === 'processing') nextStatus = 'shipping';
    else if (order.orderStatus === 'shipping') nextStatus = 'delivered';

    if (!nextStatus) {
      setActionLoadingId(null);
      return;
    }

    try {
      const res = await fetchApi(`/orders/${order._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ orderStatus: nextStatus }),
      });
      if (res.success && res.data) {
        setOrders((prev) => prev.map((o) => (o._id === order._id ? { ...o, ...res.data } : o)));
        const nextLabel = ORDER_STATUS_MAP[nextStatus]?.label || nextStatus;
        toast.success(`Đã chuyển đơn sang trạng thái "${nextLabel}"`);
      } else {
        toast.error(res.message || 'Không thể chuyển trạng thái');
      }
    } catch {
      toast.error('Không thể kết nối máy chủ');
    } finally {
      setActionLoadingId(null);
    }
  };

  const pendingCount = orders.filter((o) => o.orderStatus === 'pending').length;
  const processingCount = orders.filter((o) => o.orderStatus === 'processing').length;
  const shippingCount = orders.filter((o) => o.orderStatus === 'shipping').length;
  const deliveredCount = orders.filter((o) => o.orderStatus === 'delivered').length;

  const displayedOrders = orders.filter((o) => {
    if (filterTab === 'urgent') return o.orderStatus === 'pending' || o.orderStatus === 'processing';
    if (filterTab === 'shipping') return o.orderStatus === 'shipping';
    if (filterTab === 'delivered') return o.orderStatus === 'delivered';
    return true;
  });

  const renderOrderStatusBadge = (status: string) => {
    const info = ORDER_STATUS_MAP[status];
    if (!info) {
      return <span className="text-xs font-medium text-slate-600 dark:text-zinc-400">{status}</span>;
    }
    return (
      <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold border whitespace-nowrap ${info.color}`}>
        {info.label}
      </span>
    );
  };

  return (
    <div className="space-y-6 pb-10 font-sans">
      {!embedded && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-xl bg-surface-card hairline-border surface-bevel shadow-sm">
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
              <span>Bàn làm việc xử lý đơn hàng</span>
            </h1>
            <p className="text-sm text-slate-600 dark:text-zinc-400">
              Xin chào <strong className="text-slate-900 dark:text-zinc-100 font-semibold">{user?.fullName || roleInfo.name}</strong>. Tiếp nhận đơn mới, xác thực thanh toán và cập nhật giao hàng.
            </p>
          </div>

          <Link
            href="/admin/orders"
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 text-sm font-semibold transition-colors shadow-sm self-start sm:self-auto shrink-0"
          >
            <span>Quản lý đơn hàng chi tiết</span>
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      )}

      {/* 4 Orders KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 sm:p-5 rounded-xl bg-surface-card hairline-border surface-bevel shadow-sm border-l-4 border-l-amber-500">
          <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Chờ xác nhận</span>
          </span>
          <p className="text-3xl font-extrabold font-mono tabular-nums mt-1.5 text-amber-700 dark:text-amber-400">{pendingCount}</p>
          <span className="text-xs text-slate-600 dark:text-zinc-400 mt-1 block">Cần kiểm tra &amp; duyệt</span>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-surface-card hairline-border surface-bevel shadow-sm border-l-4 border-l-sky-500">
          <span className="text-xs font-semibold text-sky-700 dark:text-sky-400 flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Đang xử lý &amp; đóng gói</span>
          </span>
          <p className="text-3xl font-extrabold font-mono tabular-nums mt-1.5 text-sky-700 dark:text-sky-400">{processingCount}</p>
          <span className="text-xs text-slate-600 dark:text-zinc-400 mt-1 block">Chuẩn bị bàn giao vận chuyển</span>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-surface-card hairline-border surface-bevel shadow-sm border-l-4 border-l-indigo-500">
          <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-400 flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Đang giao hàng</span>
          </span>
          <p className="text-3xl font-extrabold font-mono tabular-nums mt-1.5 text-indigo-700 dark:text-indigo-400">{shippingCount}</p>
          <span className="text-xs text-slate-600 dark:text-zinc-400 mt-1 block">Đang trên đường giao</span>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-surface-card hairline-border surface-bevel shadow-sm border-l-4 border-l-emerald-500">
          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{ORDER_STATUS_MAP.delivered.label}</span>
          </span>
          <p className="text-3xl font-extrabold font-mono tabular-nums mt-1.5 text-emerald-700 dark:text-emerald-400">{deliveredCount}</p>
          <span className="text-xs text-slate-600 dark:text-zinc-400 mt-1 block">Hoàn tất quy trình</span>
        </div>
      </div>

      {/* Order Progression Queue */}
      <div className="rounded-xl hairline-border surface-bevel bg-surface-card p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b hairline-border">
          <div className="flex items-start sm:items-center gap-2.5">
            <Zap className="w-5 h-5 text-sky-700 dark:text-sky-400 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <div>
              <h2 className="font-bold text-base text-slate-900 dark:text-zinc-100">
                Danh sách tiến trình đơn hàng
              </h2>
              <p className="text-xs text-slate-600 dark:text-zinc-400">
                Tự động đồng bộ mỗi 10 giây. Khi khách hàng xác nhận đã nhận, đơn chuyển sang &ldquo;{ORDER_STATUS_MAP.delivered.label}&rdquo;.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => refreshOrders(true)}
              disabled={loading || isRefreshing}
              className="min-h-[40px] flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface-elevated hover:bg-surface-subtle text-slate-900 dark:text-zinc-100 border hairline-border text-sm font-semibold transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
              title="Làm mới danh sách đơn hàng"
            >
              <RefreshCw className={`w-4 h-4 ${loading || isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Làm mới</span>
            </button>
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold font-mono tabular-nums bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30">
              {displayedOrders.length} đơn
            </span>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setFilterTab('all')}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              filterTab === 'all'
                ? 'bg-sky-700 text-white dark:bg-sky-400 dark:text-slate-950 shadow-sm'
                : 'bg-surface-elevated text-slate-700 dark:text-zinc-300 hover:bg-surface-subtle hover:text-slate-900 dark:hover:text-zinc-100 border hairline-border'
            }`}
          >
            Tất cả (<span className="font-mono tabular-nums">{orders.length}</span>)
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('urgent')}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              filterTab === 'urgent'
                ? 'bg-amber-700 hover:bg-amber-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-slate-950 shadow-sm'
                : 'bg-surface-elevated text-slate-700 dark:text-zinc-300 hover:bg-surface-subtle hover:text-slate-900 dark:hover:text-zinc-100 border hairline-border'
            }`}
          >
            Cần xử lý (<span className="font-mono tabular-nums">{pendingCount + processingCount}</span>)
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('shipping')}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              filterTab === 'shipping'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-surface-elevated text-slate-700 dark:text-zinc-300 hover:bg-surface-subtle hover:text-slate-900 dark:hover:text-zinc-100 border hairline-border'
            }`}
          >
            Đang giao hàng (<span className="font-mono tabular-nums">{shippingCount}</span>)
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('delivered')}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              filterTab === 'delivered'
                ? 'bg-emerald-700 hover:bg-emerald-800 text-white dark:bg-emerald-400 dark:hover:bg-emerald-300 dark:text-slate-950 shadow-sm'
                : 'bg-surface-elevated text-slate-700 dark:text-zinc-300 hover:bg-surface-subtle hover:text-slate-900 dark:hover:text-zinc-100 border hairline-border'
            }`}
          >
            {ORDER_STATUS_MAP.delivered.label} (<span className="font-mono tabular-nums">{deliveredCount}</span>)
          </button>
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-slate-600 dark:text-zinc-400">Đang tải đơn hàng...</div>
        ) : displayedOrders.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-600 dark:text-zinc-400 font-medium flex flex-col items-center gap-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>Không có đơn hàng nào trong phân loại này.</span>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b hairline-border text-slate-600 dark:text-zinc-400 text-xs font-semibold">
                <tr>
                  <th className="pb-3 px-3">Mã đơn</th>
                  <th className="pb-3 px-3">Khách hàng</th>
                  <th className="pb-3 px-3">Tổng tiền</th>
                  <th className="pb-3 px-3">Thanh toán</th>
                  <th className="pb-3 px-3">Trạng thái đơn</th>
                  <th className="pb-3 px-3 text-right">Hành động nhanh</th>
                </tr>
              </thead>
              <tbody className="divide-y hairline-border">
                {displayedOrders.map((order) => (
                  <tr key={order._id} className="hover:bg-surface-subtle/40 transition-colors">
                    <td className="py-3 px-3 font-mono tabular-nums font-bold text-slate-900 dark:text-zinc-100 whitespace-nowrap">
                      #{order.orderCode?.replace(/^#/, '')}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-slate-900 dark:text-zinc-100">{order.customerInfo?.name || 'Khách lẻ'}</p>
                      <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-zinc-400">{order.customerInfo?.phone || '-'}</span>
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums font-semibold text-slate-900 dark:text-zinc-100 whitespace-nowrap">
                      {formatVND(order.totalAmount)}
                    </td>
                    <td className="py-3 px-3">
                      {order.paymentMethod === 'ONLINE' && order.paymentStatus === 'pending' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 whitespace-nowrap">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          Chờ đối soát chuyển khoản
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border whitespace-nowrap ${
                            order.paymentStatus === 'paid'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                              : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30'
                          }`}
                        >
                          {order.paymentStatus === 'paid' ? 'Đã thanh toán' : 'Chưa thanh toán'} ({order.paymentMethod || 'COD'})
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      {renderOrderStatusBadge(order.orderStatus)}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {order.paymentStatus !== 'paid' && order.orderStatus !== 'cancelled' && (
                          <button
                            type="button"
                            disabled={actionLoadingId === order._id}
                            onClick={() => handleAutoVerifyPayment(order._id)}
                            className="min-h-[40px] px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white dark:bg-emerald-400 dark:hover:bg-emerald-300 dark:text-slate-950 font-sans font-semibold text-xs whitespace-nowrap transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                            title="Xác nhận đã nhận tiền chuyển khoản và chuyển trạng thái sang Đã thanh toán"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Xác nhận đã nhận tiền</span>
                          </button>
                        )}
                        {order.orderStatus === 'pending' && (
                          <button
                            type="button"
                            disabled={actionLoadingId === order._id}
                            onClick={() => handleAutoAdvance(order)}
                            className="min-h-[40px] px-3 py-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-sans font-semibold text-xs whitespace-nowrap transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Duyệt đơn</span>
                          </button>
                        )}
                        {order.orderStatus === 'processing' && (
                          <button
                            type="button"
                            disabled={actionLoadingId === order._id}
                            onClick={() => handleAutoAdvance(order)}
                            className="min-h-[40px] px-3 py-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-sans font-semibold text-xs whitespace-nowrap transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Giao hàng</span>
                          </button>
                        )}
                        {order.orderStatus === 'shipping' && (
                          <button
                            type="button"
                            disabled={actionLoadingId === order._id}
                            onClick={() => handleAutoAdvance(order)}
                            className="min-h-[40px] px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white dark:bg-emerald-400 dark:hover:bg-emerald-300 dark:text-slate-950 font-sans font-semibold text-xs whitespace-nowrap transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                            title="Nhân viên xác nhận thay thế khi khách nhận hàng trực tiếp"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Xác nhận đã giao</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Processing Workflow Overview */}
      <div id="progression-map" className="p-4 sm:p-5 rounded-xl hairline-border surface-bevel bg-surface-card shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-200">Quy trình xử lý đơn hàng</h3>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center text-xs font-semibold">
          <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-800 dark:text-amber-300">
            1. Chờ xác nhận
          </div>
          <div className="p-2.5 rounded-lg bg-sky-500/10 border border-sky-500/25 text-sky-800 dark:text-sky-300">
            2. Đang xử lý
          </div>
          <div className="p-2.5 rounded-lg bg-indigo-500/10 border border-indigo-500/25 text-indigo-800 dark:text-indigo-300">
            3. Đang giao hàng
          </div>
          <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-800 dark:text-emerald-300">
            4. {ORDER_STATUS_MAP.delivered.label}
          </div>
          <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-800 dark:text-rose-300">
            5. Đã hủy (Hoàn kho)
          </div>
        </div>
      </div>
    </div>
  );
}
