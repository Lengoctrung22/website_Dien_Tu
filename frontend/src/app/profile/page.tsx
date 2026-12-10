'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Package,
  ArrowRight,
  PackageCheck,
  AlertCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useAuthStore, useIsAuthHydrated, type UserProfile } from '@/store/authStore';
import { fetchApi } from '@/lib/api';
import { formatVND, formatDate, ORDER_STATUS_MAP } from '@/lib/utils';
import { useToast } from '@/components/ui/Toast';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

interface ProfileOrder {
  _id: string;
  orderCode: string;
  orderStatus: string;
  totalAmount: number;
  createdAt: string;
  items?: unknown[];
  customerInfo?: {
    phone?: string;
  };
}

const ROLE_LABELS: Record<string, string> = {
  customer: 'Khách hàng',
  admin: 'Quản trị viên',
  orders: 'Nhân viên đơn hàng',
  warehouse: 'Nhân viên kho',
  staff: 'Nhân viên',
};

export default function ProfilePage() {
  const router = useRouter();
  const { user, token, updateUser, logout } = useAuthStore();
  const isHydrated = useIsAuthHydrated();
  const { toast } = useToast();

  const [orders, setOrders] = useState<ProfileOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  const [fullNameDraft, setFullNameDraft] = useState<string | null>(null);
  const [phoneDraft, setPhoneDraft] = useState<string | null>(null);
  const fullName = fullNameDraft ?? user?.fullName ?? '';
  const phone = phoneDraft ?? user?.phone ?? '';

  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [confirmingOrderId, setConfirmingOrderId] = useState<string | null>(null);
  const [pendingConfirmOrder, setPendingConfirmOrder] = useState<{
    id: string;
    orderCode: string;
    phone?: string;
  } | null>(null);
  const isLoggingOutRef = useRef(false);

  const reloadOrders = useCallback(async () => {
    setLoadingOrders(true);
    setOrdersError(null);
    try {
      const res = await fetchApi<ProfileOrder[]>('/orders/my-orders');
      if (res.success && Array.isArray(res.data)) {
        setOrders(res.data);
      } else {
        setOrdersError(res.message || 'Không thể tải danh sách đơn hàng.');
      }
    } catch {
      setOrdersError('Lỗi kết nối khi tải danh sách đơn hàng.');
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  // Load latest profile from server and my-orders on mount / auth change
  useEffect(() => {
    if (!isHydrated) return;
    if (!token) {
      if (!isLoggingOutRef.current) {
        router.push('/auth/login');
      }
      return;
    }

    let isMounted = true;

    async function loadProfileAndOrders() {
      try {
        const [meRes, ordersRes] = await Promise.all([
          fetchApi<Partial<UserProfile>>('/auth/me'),
          fetchApi<ProfileOrder[]>('/orders/my-orders'),
        ]);
        if (!isMounted) return;

        if (meRes.success && meRes.data) {
          updateUser(meRes.data);
        }

        if (ordersRes.success && Array.isArray(ordersRes.data)) {
          setOrders(ordersRes.data);
          setOrdersError(null);
        } else {
          setOrdersError(ordersRes.message || 'Không thể tải danh sách đơn hàng.');
        }
      } catch {
        if (isMounted) {
          setOrdersError('Lỗi kết nối khi tải dữ liệu tài khoản.');
        }
      } finally {
        if (isMounted) {
          setLoadingOrders(false);
        }
      }
    }

    loadProfileAndOrders();

    return () => {
      isMounted = false;
    };
  }, [isHydrated, token, router, updateUser]);

  const executeConfirmReceipt = async () => {
    if (!pendingConfirmOrder) return;
    const { id: orderId, phone: customerPhone } = pendingConfirmOrder;

    setConfirmingOrderId(orderId);
    try {
      const res = await fetchApi<ProfileOrder>(`/orders/${orderId}/confirm-receipt`, {
        method: 'POST',
        body: JSON.stringify({ phone: customerPhone || user?.phone }),
      });
      if (res.success && res.data) {
        setOrders((prev) =>
          prev.map((o) => (o._id === orderId ? { ...o, ...res.data } : o))
        );
        toast.success(res.message || 'Xác nhận nhận hàng thành công! Đơn hàng đã hoàn tất.');
      } else if (res.data && res.data.orderStatus === 'delivered') {
        setOrders((prev) =>
          prev.map((o) => (o._id === orderId ? { ...o, ...res.data } : o))
        );
        toast.success('Đơn hàng đã được xác nhận hoàn tất thành công!');
      } else {
        toast.error(res.message || 'Không thể xác nhận nhận hàng');
      }
    } catch {
      toast.error('Lỗi kết nối khi xác nhận nhận hàng');
    } finally {
      setConfirmingOrderId(null);
      setPendingConfirmOrder(null);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    const trimmedName = fullName.trim();
    if (!trimmedName) {
      const msg = 'Họ và tên không được để trống hoặc chỉ chứa khoảng trắng.';
      setProfileError(msg);
      toast.error(msg);
      return;
    }
    setSaving(true);
    try {
      const res = await fetchApi<Partial<UserProfile>>('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ fullName: trimmedName, phone: phone.trim() }),
      });
      if (res.success && res.data) {
        updateUser(res.data);
        setFullNameDraft(null);
        setPhoneDraft(null);
        toast.success('Đã lưu thông tin tài khoản!');
      } else {
        toast.error(res.message || 'Không thể cập nhật thông tin tài khoản');
      }
    } catch {
      toast.error('Lỗi kết nối máy chủ khi lưu thông tin');
    } finally {
      setSaving(false);
    }
  };

  if (!isHydrated) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center text-sm font-semibold text-slate-700 dark:text-zinc-300 font-sans">
        <div className="flex items-center gap-3">
          <Loader2 className="w-5 h-5 animate-spin text-sky-700 dark:text-sky-400" aria-hidden="true" />
          <span>Đang tải thông tin tài khoản...</span>
        </div>
      </div>
    );
  }

  if (!user || !token) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center text-sm font-semibold text-slate-700 dark:text-zinc-300 gap-3 font-sans px-4 text-center">
        <p>Đang chuyển hướng tới trang đăng nhập...</p>
        <Link
          href="/auth/login"
          className="min-h-[40px] inline-flex items-center text-sm font-semibold text-sky-700 dark:text-sky-400 underline underline-offset-4 hover:opacity-80"
        >
          Nhấn vào đây nếu không tự động chuyển hướng →
        </Link>
      </div>
    );
  }

  const roleLabel = ROLE_LABELS[user.role] || user.role;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 font-sans">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-zinc-100">
          Tài khoản &amp; lịch sử đơn hàng
        </h1>
        <p className="text-sm text-slate-600 dark:text-zinc-400 mt-1">
          Quản lý thông tin liên hệ và theo dõi các đơn hàng bạn đã đặt
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Personal info form (4 cols) */}
        <div className="lg:col-span-4 space-y-6">
          <div className="rounded-xl border hairline-border surface-bevel bg-surface-card p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex items-center gap-3.5 pb-4 border-b hairline-border">
              <div className="w-12 h-12 rounded-xl bg-sky-700 dark:bg-sky-400 flex items-center justify-center text-white dark:text-slate-950 font-bold text-lg uppercase shrink-0">
                {(user.fullName || user.email || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h2 className="font-bold text-base text-slate-900 dark:text-zinc-100 truncate">
                  {user.fullName}
                </h2>
                <span className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400 font-sans font-medium break-all block">
                  {user.email}
                </span>
                <div className="mt-1.5 flex items-center gap-1.5">
                  {user.isGoogleLinked ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20">
                      <svg className="w-3 h-3 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                      </svg>
                      <span>Tài khoản Google</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-surface-elevated text-slate-700 dark:text-zinc-300 border hairline-border">
                      Tài khoản mật khẩu
                    </span>
                  )}
                </div>
              </div>
            </div>

            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div>
                <label
                  htmlFor="profile-fullname"
                  className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
                >
                  Họ và tên
                </label>
                <input
                  id="profile-fullname"
                  type="text"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => {
                    setFullNameDraft(e.target.value);
                    if (profileError) setProfileError(null);
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm rounded-lg bg-surface-elevated border hairline-border text-slate-900 dark:text-zinc-100 font-medium focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
                />
                {profileError && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-rose-700 dark:text-rose-400">
                    {profileError}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="profile-phone"
                  className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
                >
                  Số điện thoại
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="Chưa cập nhật (nhập để nhận hàng)"
                  value={phone}
                  onChange={(e) => setPhoneDraft(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm rounded-lg bg-surface-elevated border hairline-border text-slate-900 dark:text-zinc-100 placeholder:text-slate-600 dark:placeholder:text-zinc-400 font-medium focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-role"
                  className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
                >
                  Vai trò tài khoản
                </label>
                <input
                  id="profile-role"
                  type="text"
                  disabled
                  value={roleLabel}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm rounded-lg bg-surface-elevated/70 border hairline-border text-slate-700 dark:text-zinc-300 font-semibold"
                />
              </div>

              <div>
                <span className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-1.5">
                  Phương thức xác thực
                </span>
                <div className="p-3.5 rounded-lg bg-surface-elevated border hairline-border text-sm text-slate-800 dark:text-zinc-200">
                  {user.isGoogleLinked ? (
                    <div className="space-y-1">
                      <p className="font-semibold text-sky-700 dark:text-sky-400">
                        Đã liên kết tài khoản Google
                      </p>
                      <p className="text-xs text-slate-600 dark:text-zinc-400">
                        Tài khoản đăng nhập trực tiếp qua Google, không cần ghi nhớ mật khẩu riêng.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <p className="font-semibold text-slate-800 dark:text-zinc-200">
                        Email &amp; mật khẩu
                      </p>
                      <p className="text-xs text-slate-600 dark:text-zinc-400">
                        Đăng nhập bằng email và mật khẩu của bạn.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-sans font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm disabled:opacity-50"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{saving ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
              </button>
            </form>

            <div className="pt-3 border-t hairline-border">
              <button
                type="button"
                onClick={() => {
                  isLoggingOutRef.current = true;
                  logout();
                  router.push('/');
                }}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-lg text-rose-700 dark:text-rose-400 hover:bg-rose-500/10 text-sm font-semibold transition-colors"
              >
                Đăng xuất tài khoản
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Past Orders (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-xl border hairline-border surface-bevel bg-surface-card p-5 sm:p-6 space-y-5 shadow-sm">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-zinc-100 pb-3 border-b hairline-border flex items-center justify-between">
              <span>Lịch sử đơn hàng ({orders.length})</span>
            </h2>

            {loadingOrders ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3 text-sm text-slate-600 dark:text-zinc-400">
                <Loader2 className="w-6 h-6 animate-spin text-sky-700 dark:text-sky-400" aria-hidden="true" />
                <span>Đang tải danh sách đơn hàng...</span>
              </div>
            ) : ordersError ? (
              <div className="py-10 px-4 text-center space-y-3 rounded-xl bg-rose-500/5 border border-rose-500/20">
                <AlertCircle className="w-8 h-8 text-rose-600 dark:text-rose-400 mx-auto" aria-hidden="true" />
                <p className="text-sm font-medium text-rose-700 dark:text-rose-300">{ordersError}</p>
                <button
                  type="button"
                  onClick={reloadOrders}
                  className="min-h-[40px] px-4 py-2 rounded-lg border hairline-border bg-surface-card hover:bg-surface-elevated text-sm font-semibold text-slate-800 dark:text-zinc-200 inline-flex items-center gap-2 transition-colors"
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  <span>Thử lại</span>
                </button>
              </div>
            ) : orders.length === 0 ? (
              <div className="text-center py-12 space-y-3">
                <Package className="w-12 h-12 text-slate-400 dark:text-zinc-600 mx-auto" aria-hidden="true" />
                <p className="text-sm text-slate-600 dark:text-zinc-400 font-medium">
                  Bạn chưa có đơn hàng nào.
                </p>
                <Link
                  href="/products"
                  className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-semibold text-sm shadow-sm transition-colors"
                >
                  Mua sắm ngay
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {orders.map((order) => {
                  const statusInfo = ORDER_STATUS_MAP[order.orderStatus] || {
                    label: order.orderStatus,
                    color: 'text-slate-600 dark:text-zinc-400',
                  };
                  return (
                    <div
                      key={order._id}
                      className="p-4 rounded-xl border hairline-border bg-surface-elevated/60 flex flex-col gap-3 text-sm"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-zinc-100">
                              {order.orderCode}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full font-semibold border hairline-border text-xs ${statusInfo.color}`}
                            >
                              {statusInfo.label}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400 font-medium">
                            {formatDate(order.createdAt)} · {order.items?.length || 0} sản phẩm
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5">
                          <span className="font-mono font-bold text-base text-slate-900 dark:text-zinc-100 tabular-nums">
                            {formatVND(order.totalAmount)}
                          </span>

                          {order.orderStatus === 'shipping' && (
                            <button
                              type="button"
                              onClick={() =>
                                setPendingConfirmOrder({
                                  id: order._id,
                                  orderCode: order.orderCode,
                                  phone: order.customerInfo?.phone,
                                })
                              }
                              disabled={confirmingOrderId === order._id}
                              className="min-h-[40px] sm:min-h-[44px] px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-sm transition-colors disabled:opacity-50"
                              title="Xác nhận khi bạn đã nhận được hàng"
                            >
                              <PackageCheck className="w-4 h-4" aria-hidden="true" />
                              <span>
                                {confirmingOrderId === order._id ? 'Đang xử lý...' : 'Đã nhận được hàng'}
                              </span>
                            </button>
                          )}

                          <Link
                            href={`/order-tracking?orderCode=${order.orderCode}&phone=${encodeURIComponent(order.customerInfo?.phone || '')}`}
                            className="min-h-[40px] sm:min-h-[44px] px-3.5 py-2 rounded-lg bg-surface-card border hairline-border font-semibold text-xs sm:text-sm text-slate-800 dark:text-zinc-200 hover:bg-surface-subtle inline-flex items-center gap-1.5 shadow-sm transition-colors"
                          >
                            <span>Xem chi tiết</span>
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={pendingConfirmOrder !== null}
        title="Xác nhận đã nhận được hàng?"
        description={
          pendingConfirmOrder
            ? `Bạn xác nhận đã nhận được đầy đủ kiện hàng cho đơn ${pendingConfirmOrder.orderCode} và muốn hoàn tất đơn hàng?`
            : ''
        }
        confirmLabel="Xác nhận hoàn tất"
        cancelLabel="Chưa nhận"
        loading={confirmingOrderId !== null}
        onConfirm={executeConfirmReceipt}
        onCancel={() => {
          if (confirmingOrderId === null) setPendingConfirmOrder(null);
        }}
      />
    </div>
  );
}
