'use client';

import { useState, useEffect, useId, useRef } from 'react';
import {
  Users,
  UserPlus,
  ShieldCheck,
  Search,
  Lock,
  Unlock,
  X,
  Edit2,
  Boxes,
  ShoppingCart,
  Shield,
  Loader2,
} from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { formatVND, formatDate } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import AccessDenied from '@/components/admin/AccessDenied';
import { useToast } from '@/components/ui/Toast';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useFocusTrap } from '@/hooks/useFocusTrap';

interface UserItem {
  _id: string;
  fullName: string;
  email: string;
  phone?: string;
  role: 'admin' | 'staff' | 'customer';
  permissions?: string[];
  isActive: boolean;
  ordersCount?: number;
  totalSpent?: number;
  createdAt: string;
}

const PRESETS: Array<{
  name: string;
  role: 'admin' | 'staff';
  permissions: string[];
  description: string;
  badgeColor: string;
}> = [
  {
    name: 'Super Admin',
    role: 'admin',
    permissions: ['all'],
    description: 'Toàn quyền quản trị hệ thống',
    badgeColor: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
  },
  {
    name: 'Nhân viên Kho',
    role: 'staff',
    permissions: ['inventory'],
    description: 'Quản lý kho và nhập hàng',
    badgeColor: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30',
  },
  {
    name: 'Nhân viên Đơn hàng',
    role: 'staff',
    permissions: ['orders'],
    description: 'Xử lý tiến trình đơn hàng',
    badgeColor: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  },
];

export default function AdminUsersPage() {
  const { isAdmin } = useAuthStore();
  const { toast } = useToast();
  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFiltering, setIsFiltering] = useState(false);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  const editModalRef = useRef<HTMLDivElement>(null);
  const createModalRef = useRef<HTMLDivElement>(null);

  // Lock/Unlock ConfirmDialog state
  const [statusTarget, setStatusTarget] = useState<{
    id: string;
    fullName: string;
    isActive: boolean;
  } | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);

  // Selected user for editing permissions
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);
  const [editRole, setEditRole] = useState<'admin' | 'staff' | 'customer'>('staff');
  const [editPermissions, setEditPermissions] = useState<string[]>([]);

  // New staff form state
  const [newStaff, setNewStaff] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    role: 'staff' as 'admin' | 'staff',
    preset: 'Nhân viên Kho',
    permissions: ['inventory'],
  });

  // Accessible IDs
  const searchInputId = useId();
  const roleFilterId = useId();
  const editModalTitleId = useId();
  const editRoleId = useId();
  const createModalTitleId = useId();
  const staffPresetId = useId();
  const staffNameId = useId();
  const staffEmailId = useId();
  const staffPasswordId = useId();
  const staffPasswordHintId = useId();
  const staffPhoneId = useId();

  useEffect(() => {
    if (!isAdmin()) return;
    let ignore = false;

    const run = async () => {
      const params = new URLSearchParams();
      if (appliedSearch) params.set('search', appliedSearch);
      if (roleFilter) params.set('role', roleFilter);

      try {
        const res = await fetchApi<UserItem[]>(`/admin/users?${params.toString()}`);
        if (!ignore) {
          if (res.success && res.data) {
            setUsers(res.data || []);
          } else {
            toast.error(res.message || 'Không thể tải danh sách người dùng');
          }
        }
      } catch {
        if (!ignore) {
          toast.error('Không thể tải danh sách người dùng');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
          setIsFiltering(false);
        }
      }
    };

    void run();
    return () => {
      ignore = true;
    };
  }, [roleFilter, appliedSearch, reloadTick, isAdmin, toast]);

  // Modal Focus trap, Escape key & body scroll lock
  useFocusTrap({
    active: editModalOpen && Boolean(editingUser),
    containerRef: editModalRef,
    canEscape: !modalLoading && !statusTarget,
    onEscape: () => setEditModalOpen(false),
  });

  useFocusTrap({
    active: modalOpen,
    containerRef: createModalRef,
    canEscape: !modalLoading && !statusTarget,
    onEscape: () => {
      setCreateError(null);
      setModalOpen(false);
    },
  });

  const triggerSearch = () => {
    setIsFiltering(true);
    setAppliedSearch(search.trim());
    setReloadTick((t) => t + 1);
  };

  const handleRoleFilterChange = (nextRole: string) => {
    setIsFiltering(true);
    if (nextRole) {
      setUsers((prev) => prev.filter((u) => u.role === nextRole));
    }
    setRoleFilter(nextRole);
  };

  const confirmToggleStatus = async () => {
    if (!statusTarget) return;
    const newStatus = !statusTarget.isActive;
    setStatusLoading(true);
    try {
      const res = await fetchApi(`/admin/users/${statusTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: newStatus }),
      });
      if (res.success) {
        setUsers((prev) =>
          prev.map((u) => (u._id === statusTarget.id ? { ...u, isActive: newStatus } : u))
        );
        toast.success(`Đã ${newStatus ? 'mở khóa' : 'khóa'} tài khoản ${statusTarget.fullName}`);
        setStatusTarget(null);
      } else {
        toast.error(res.message || 'Không thể cập nhật trạng thái tài khoản');
      }
    } catch {
      toast.error('Không thể cập nhật trạng thái tài khoản');
    } finally {
      setStatusLoading(false);
    }
  };

  const handlePresetChange = (presetName: string) => {
    const found = PRESETS.find((p) => p.name === presetName);
    if (found) {
      setNewStaff((prev) => ({
        ...prev,
        preset: found.name,
        role: found.role,
        permissions: [...found.permissions],
      }));
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    const trimmedName = newStaff.fullName.trim();
    const trimmedEmail = newStaff.email.trim();
    const trimmedPhone = newStaff.phone.trim();
    const trimmedPassword = newStaff.password.trim();

    if (!trimmedName) {
      const msg = 'Vui lòng nhập họ và tên nhân viên hợp lệ';
      setCreateError(msg);
      toast.error(msg);
      return;
    }

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      const msg = 'Vui lòng nhập địa chỉ email nhân viên hợp lệ';
      setCreateError(msg);
      toast.error(msg);
      return;
    }

    if (!trimmedPassword || trimmedPassword.length < 6) {
      const msg = 'Mật khẩu khởi tạo phải có ít nhất 6 ký tự và không chỉ gồm khoảng trắng';
      setCreateError(msg);
      toast.error(msg);
      return;
    }

    setModalLoading(true);

    try {
      const res = await fetchApi('/admin/users/staff', {
        method: 'POST',
        body: JSON.stringify({
          fullName: trimmedName,
          email: trimmedEmail,
          password: newStaff.password,
          phone: trimmedPhone,
          role: newStaff.role,
          permissions: newStaff.permissions,
        }),
      });

      if (res.success) {
        toast.success(`Đã tạo tài khoản "${trimmedName}" thành công`);
        setCreateError(null);
        setModalOpen(false);
        setNewStaff({
          fullName: '',
          email: '',
          password: '',
          phone: '',
          role: 'staff',
          preset: 'Nhân viên Kho',
          permissions: ['inventory'],
        });
        setIsFiltering(true);
        setReloadTick((t) => t + 1);
      } else {
        const msg = res.message || 'Lỗi khi tạo tài khoản';
        setCreateError(msg);
        toast.error(msg);
      }
    } catch {
      const msg = 'Không thể kết nối máy chủ';
      setCreateError(msg);
      toast.error(msg);
    } finally {
      setModalLoading(false);
    }
  };

  const openEditModal = (user: UserItem) => {
    setEditingUser(user);
    setEditRole(user.role || 'staff');
    setEditPermissions(user.permissions ? [...user.permissions] : []);
    setEditModalOpen(true);
  };

  const applyEditPreset = (preset: (typeof PRESETS)[0]) => {
    setEditRole(preset.role);
    setEditPermissions([...preset.permissions]);
  };

  const handleEditRoleChange = (nextRole: 'admin' | 'staff' | 'customer') => {
    setEditRole(nextRole);
    if (nextRole === 'customer') {
      setEditPermissions([]);
    } else if (nextRole === 'staff') {
      setEditPermissions((prev) => prev.filter((p) => p !== 'all'));
    } else if (nextRole === 'admin') {
      setEditPermissions(['all']);
    }
  };

  const togglePermission = (perm: string) => {
    if (editRole === 'customer') return;
    if (editRole === 'staff' && perm === 'all') return;
    setEditPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleSaveUserRBAC = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setModalLoading(true);

    const sanitizedPermissions =
      editRole === 'customer'
        ? []
        : editRole === 'staff'
        ? editPermissions.filter((p) => p !== 'all')
        : editPermissions;

    try {
      const res = await fetchApi(`/admin/users/${editingUser._id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          role: editRole,
          permissions: sanitizedPermissions,
        }),
      });

      if (res.success) {
        setUsers((prev) =>
          prev.map((u) =>
            u._id === editingUser._id
              ? { ...u, role: editRole, permissions: sanitizedPermissions }
              : u
          )
        );
        toast.success(`Đã cập nhật vai trò & quyền hạn cho "${editingUser.fullName}"`);
        setEditModalOpen(false);
        setEditingUser(null);
      } else {
        toast.error(res.message || 'Lỗi khi cập nhật quyền');
      }
    } catch {
      toast.error('Không thể kết nối máy chủ');
    } finally {
      setModalLoading(false);
    }
  };

  const getUserBadge = (user: UserItem) => {
    if (user.role === 'admin') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-sans font-semibold bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30">
          <Shield className="w-3.5 h-3.5" aria-hidden="true" />
          Super Admin
        </span>
      );
    }

    if (user.role === 'staff') {
      if (user.permissions?.includes('inventory')) {
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-sans font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
            <Boxes className="w-3.5 h-3.5" aria-hidden="true" />
            Nhân viên Kho
          </span>
        );
      }
      if (user.permissions?.includes('orders')) {
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-sans font-semibold bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30">
            <ShoppingCart className="w-3.5 h-3.5" aria-hidden="true" />
            Nhân viên Đơn hàng
          </span>
        );
      }
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-sans font-semibold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30">
          Nhân viên
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-sans font-semibold bg-slate-100 dark:bg-surface-subtle text-slate-700 dark:text-zinc-300 border border-slate-300 dark:border-white/10">
        Khách hàng
      </span>
    );
  };

  if (!isAdmin()) {
    return <AccessDenied requiredPermission="admin_only" />;
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <Users className="w-6 h-6 text-sky-700 dark:text-sky-400 flex-shrink-0" aria-hidden="true" />
            <span>Quản lý người dùng &amp; Phân quyền</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400 mt-1">
            Phân quyền chi tiết cho 3 vai trò: <strong>Super Admin</strong>,{' '}
            <strong>Nhân viên Kho</strong> và <strong>Nhân viên Đơn hàng</strong>.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="min-h-[44px] px-4 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-sans font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-colors self-start sm:self-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
        >
          <UserPlus className="w-4 h-4" aria-hidden="true" />
          <span>Thêm nhân viên mới</span>
        </button>
      </div>

      {/* 3 Core Roles Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {PRESETS.map((preset) => (
          <div
            key={preset.name}
            className="p-4 rounded-xl bg-surface-card hairline-border surface-bevel shadow-sm space-y-2"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span
                className={`text-xs font-sans font-semibold px-2.5 py-0.5 rounded-md border ${preset.badgeColor}`}
              >
                {preset.name}
              </span>
              <span className="text-xs text-slate-600 dark:text-zinc-400">
                Quyền:{' '}
                <span className="font-mono font-semibold text-slate-800 dark:text-zinc-200">
                  {preset.permissions.join(', ')}
                </span>
              </span>
            </div>
            <p className="text-sm text-slate-600 dark:text-zinc-400 font-medium">
              {preset.description}
            </p>
          </div>
        ))}
      </div>

      {/* Users Table Card */}
      <div className="rounded-xl hairline-border surface-bevel bg-surface-card p-4 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex gap-2 max-w-md w-full">
            <div className="relative flex-1">
              <label htmlFor={searchInputId} className="sr-only">
                Tìm kiếm theo họ tên, email hoặc số điện thoại
              </label>
              <input
                id={searchInputId}
                type="text"
                placeholder="Tìm theo họ tên, email, điện thoại..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && triggerSearch()}
                className="w-full min-h-[44px] pl-10 pr-3 py-2 text-sm font-sans rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated hairline-border text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
              />
              <Search
                className="w-4 h-4 text-slate-500 dark:text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            </div>
            <button
              type="button"
              onClick={triggerSearch}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-surface-elevated hover:bg-surface-subtle text-slate-900 dark:text-white hairline-border text-sm font-sans font-semibold transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
            >
              Lọc
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <label
              htmlFor={roleFilterId}
              className="text-sm font-sans text-slate-700 dark:text-zinc-300 font-semibold whitespace-nowrap"
            >
              Lọc vai trò:
            </label>
            <select
              id={roleFilterId}
              value={roleFilter}
              onChange={(e) => handleRoleFilterChange(e.target.value)}
              className="min-h-[44px] px-3.5 py-2 rounded-lg text-sm font-sans font-medium bg-surface-elevated/60 dark:bg-surface-elevated hairline-border text-slate-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
            >
              <option value="">Tất cả người dùng</option>
              <option value="admin">Super Admin</option>
              <option value="staff">Nhân viên</option>
              <option value="customer">Khách hàng</option>
            </select>
          </div>
        </div>

        {loading || (isFiltering && users.length === 0) ? (
          <div className="p-8 flex items-center justify-center gap-2 text-sm text-slate-600 dark:text-zinc-400 font-sans font-medium">
            <Loader2 className="w-4 h-4 animate-spin text-sky-700 dark:text-sky-400" aria-hidden="true" />
            <span>Đang tải danh sách người dùng...</span>
          </div>
        ) : users.length === 0 ? (
          <div className="p-10 text-center space-y-2 text-sm text-slate-600 dark:text-zinc-400">
            <p className="font-semibold text-slate-800 dark:text-zinc-200">
              Không tìm thấy người dùng phù hợp
            </p>
            <p>Thử đổi từ khóa tìm kiếm hoặc chọn vai trò khác.</p>
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className={`md:hidden space-y-3 ${isFiltering ? 'opacity-70 transition-opacity' : ''}`}>
              {users.map((u) => (
                <div
                  key={u._id}
                  className="p-3.5 rounded-xl bg-surface-elevated/40 dark:bg-surface-elevated/50 hairline-border space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-slate-900 dark:text-white truncate">
                        {u.fullName}
                      </p>
                      <p className="text-xs font-mono text-slate-600 dark:text-zinc-400 truncate mt-0.5">
                        {u.email}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5">
                        {u.phone ? (
                          <span className="font-mono tabular-nums">{u.phone}</span>
                        ) : (
                          'Chưa cập nhật SĐT'
                        )}{' '}
                        • <span className="font-mono tabular-nums">{formatDate(u.createdAt)}</span>
                      </p>
                    </div>
                    {u.isActive ? (
                      <span className="px-2.5 py-0.5 rounded-lg text-xs font-sans font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 flex-shrink-0">
                        Hoạt động
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-lg text-xs font-sans font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/25 flex-shrink-0">
                        Đã khóa
                      </span>
                    )}
                  </div>

                  <div className="flex items-center flex-wrap gap-2">
                    {getUserBadge(u)}
                    {u.permissions && u.permissions.length > 0 && u.role !== 'admin' && (
                      <span className="text-xs text-slate-600 dark:text-zinc-400 font-mono">
                        [{u.permissions.join(', ')}]
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-sm pt-2 border-t hairline-border">
                    <div>
                      <span className="text-xs text-slate-600 dark:text-zinc-400 block">Đơn hàng</span>
                      <span className="font-semibold text-slate-800 dark:text-zinc-200">
                        {u.ordersCount !== undefined ? (
                          <>
                            <span className="font-mono tabular-nums">{u.ordersCount}</span> đơn
                          </>
                        ) : (
                          <span className="font-mono">-</span>
                        )}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-slate-600 dark:text-zinc-400 block">Tổng chi tiêu</span>
                      <span className="font-bold text-slate-950 dark:text-white font-mono tabular-nums">
                        {u.totalSpent ? formatVND(u.totalSpent) : '-'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t hairline-border">
                    <button
                      type="button"
                      onClick={() => openEditModal(u)}
                      className="min-h-[40px] px-3 rounded-lg border hairline-border bg-surface-card hover:bg-surface-elevated text-slate-700 dark:text-zinc-200 text-sm font-sans font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Phân quyền</span>
                    </button>

                    {u.role !== 'admin' && (
                      <button
                        type="button"
                        onClick={() =>
                          setStatusTarget({
                            id: u._id,
                            fullName: u.fullName,
                            isActive: Boolean(u.isActive),
                          })
                        }
                        className={`min-h-[40px] px-3 rounded-lg border text-sm font-sans font-semibold inline-flex items-center gap-1.5 transition-colors ${
                          u.isActive
                            ? 'text-rose-700 dark:text-rose-400 hover:bg-rose-500/10 border-rose-500/30'
                            : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 border-emerald-500/30'
                        }`}
                      >
                        {u.isActive ? (
                          <>
                            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Khóa</span>
                          </>
                        ) : (
                          <>
                            <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Mở khóa</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className={`hidden md:block overflow-x-auto ${isFiltering ? 'opacity-70 transition-opacity' : ''}`}>
              <table className="w-full text-left text-sm">
                <thead className="border-b hairline-border text-slate-700 dark:text-zinc-300 font-sans text-xs uppercase tracking-wider font-bold">
                  <tr>
                    <th className="pb-3 px-3">Họ và tên</th>
                    <th className="pb-3 px-3">Email &amp; SĐT</th>
                    <th className="pb-3 px-3">Vai trò &amp; Quyền hạn</th>
                    <th className="pb-3 px-3">Đơn hàng</th>
                    <th className="pb-3 px-3">Tổng chi tiêu</th>
                    <th className="pb-3 px-3">Trạng thái</th>
                    <th className="pb-3 px-3 text-right">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y hairline-border">
                  {users.map((u) => (
                    <tr
                      key={u._id}
                      className="hover:bg-surface-subtle/30 dark:hover:bg-surface-elevated/40 transition-colors"
                    >
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-900 dark:text-zinc-100">{u.fullName}</p>
                        <span className="text-xs text-slate-600 dark:text-zinc-400">
                          Tạo: <span className="font-mono tabular-nums">{formatDate(u.createdAt)}</span>
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        <span className="font-mono text-slate-800 dark:text-zinc-200 block text-xs font-medium">
                          {u.email}
                        </span>
                        <span className="text-xs text-slate-600 dark:text-zinc-400">
                          {u.phone ? (
                            <span className="font-mono tabular-nums">{u.phone}</span>
                          ) : (
                            'Chưa cập nhật SĐT'
                          )}
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        {getUserBadge(u)}
                        {u.permissions && u.permissions.length > 0 && u.role !== 'admin' && (
                          <span className="text-xs text-slate-600 dark:text-zinc-400 block mt-1">
                            Quyền chi tiết:{' '}
                            <span className="font-mono">[{u.permissions.join(', ')}]</span>
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 font-semibold text-slate-800 dark:text-zinc-200">
                        {u.ordersCount !== undefined ? (
                          <>
                            <span className="font-mono tabular-nums">{u.ordersCount}</span> đơn
                          </>
                        ) : (
                          <span className="font-mono">-</span>
                        )}
                      </td>

                      <td className="py-3 px-3 font-bold text-slate-950 dark:text-white font-mono tabular-nums">
                        {u.totalSpent ? formatVND(u.totalSpent) : '-'}
                      </td>

                      <td className="py-3 px-3">
                        {u.isActive ? (
                          <span className="inline-flex px-2.5 py-0.5 rounded-lg text-xs font-sans font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25">
                            Hoạt động
                          </span>
                        ) : (
                          <span className="inline-flex px-2.5 py-0.5 rounded-lg text-xs font-sans font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/25">
                            Đã khóa
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            aria-label={`Chỉnh sửa vai trò & phân quyền của ${u.fullName}`}
                            className="w-10 h-10 inline-flex items-center justify-center rounded-lg border hairline-border hover:bg-surface-elevated text-slate-700 dark:text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                            title="Chỉnh sửa vai trò & phân quyền"
                          >
                            <Edit2 className="w-4 h-4" aria-hidden="true" />
                          </button>

                          {u.role !== 'admin' && (
                            <button
                              type="button"
                              onClick={() =>
                                setStatusTarget({
                                  id: u._id,
                                  fullName: u.fullName,
                                  isActive: Boolean(u.isActive),
                                })
                              }
                              aria-label={
                                u.isActive
                                  ? `Khóa tài khoản ${u.fullName}`
                                  : `Mở khóa tài khoản ${u.fullName}`
                              }
                              className={`w-10 h-10 inline-flex items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 ${
                                u.isActive
                                  ? 'text-rose-700 dark:text-rose-400 hover:bg-rose-500/10 border-rose-500/30'
                                  : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 border-emerald-500/30'
                              }`}
                              title={u.isActive ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                            >
                              {u.isActive ? (
                                <Lock className="w-4 h-4" aria-hidden="true" />
                              ) : (
                                <Unlock className="w-4 h-4" aria-hidden="true" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Edit Role & Permissions Modal */}
      {editModalOpen && editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
          role="presentation"
        >
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
            aria-hidden="true"
            onClick={() => {
              if (!modalLoading) setEditModalOpen(false);
            }}
          />
          <div
            ref={editModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={editModalTitleId}
            onMouseDown={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-lg rounded-xl bg-surface-card hairline-border surface-bevel p-4 sm:p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b hairline-border gap-3">
              <h2
                id={editModalTitleId}
                className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2"
              >
                <ShieldCheck className="w-5 h-5 text-sky-700 dark:text-sky-400 flex-shrink-0" aria-hidden="true" />
                <span>Chỉnh sửa vai trò &amp; phân quyền</span>
              </h2>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                disabled={modalLoading}
                aria-label="Đóng hộp thoại phân quyền"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-surface-elevated transition-colors disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-subtle/40 dark:bg-surface-elevated/60 hairline-border space-y-1">
              <p className="font-bold text-sm text-slate-900 dark:text-white">{editingUser.fullName}</p>
              <p className="text-xs font-mono text-slate-600 dark:text-zinc-400">{editingUser.email}</p>
            </div>

            {/* Quick Presets */}
            <div className="space-y-2">
              <span className="text-xs font-sans font-bold text-slate-700 dark:text-zinc-300 block">
                Gán nhanh theo chức vụ:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => applyEditPreset(p)}
                    className="min-h-[44px] p-2.5 rounded-lg text-xs font-sans font-semibold border hairline-border bg-surface-elevated/50 hover:bg-surface-elevated text-slate-800 dark:text-zinc-200 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                  >
                    <span className="block truncate">{p.name}</span>
                    <span className="text-xs font-mono text-slate-600 dark:text-zinc-400 font-normal">
                      {p.permissions[0]}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSaveUserRBAC} className="space-y-4 text-sm">
              <div>
                <label
                  htmlFor={editRoleId}
                  className="block font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
                >
                  Vai trò chính
                </label>
                <select
                  id={editRoleId}
                  value={editRole}
                  onChange={(e) =>
                    handleEditRoleChange(e.target.value as 'admin' | 'staff' | 'customer')
                  }
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-sans rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated hairline-border text-slate-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                >
                  <option value="admin">Quản trị viên</option>
                  <option value="staff">Nhân viên hệ thống</option>
                  <option value="customer">Khách hàng thông thường</option>
                </select>
              </div>

              <div>
                <span className="block font-semibold text-slate-800 dark:text-zinc-200 mb-1.5">
                  Quyền hạn chi tiết
                </span>
                {editRole === 'customer' && (
                  <p className="text-xs text-slate-600 dark:text-zinc-400 mb-2">
                    Khách hàng thông thường không có quyền quản trị.
                  </p>
                )}
                {editRole === 'staff' && (
                  <p className="text-xs text-slate-600 dark:text-zinc-400 mb-2">
                    Nhân viên chỉ được cấp quyền chi tiết bên dưới (không áp dụng Toàn quyền).
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {[
                    { key: 'all', label: 'Toàn quyền' },
                    { key: 'inventory', label: 'Kho hàng' },
                    { key: 'orders', label: 'Đơn hàng' },
                    { key: 'products', label: 'Sản phẩm' },
                    { key: 'reports', label: 'Báo cáo doanh thu' },
                  ].map((perm) => {
                    const checked = editPermissions.includes(perm.key);
                    const isDisabled =
                      editRole === 'customer' || (editRole === 'staff' && perm.key === 'all');
                    return (
                      <label
                        key={perm.key}
                        className={`min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg border transition-all ${
                          isDisabled
                            ? 'opacity-50 cursor-not-allowed bg-surface-subtle/20 dark:bg-surface-elevated/20 hairline-border text-slate-700 dark:text-zinc-300'
                            : checked
                            ? 'cursor-pointer bg-sky-500/10 border-sky-600/40 dark:border-sky-400/40 text-sky-800 dark:text-sky-300'
                            : 'cursor-pointer bg-surface-subtle/30 dark:bg-surface-elevated/40 hairline-border text-slate-700 dark:text-zinc-300'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={isDisabled}
                            onChange={() => togglePermission(perm.key)}
                            className="w-4 h-4 rounded border-slate-300 dark:border-zinc-600 text-sky-700 dark:text-sky-400 accent-sky-700 dark:accent-sky-400 focus:ring-sky-600 dark:focus:ring-sky-400 disabled:cursor-not-allowed"
                          />
                          <span className="text-sm font-sans font-semibold">{perm.label}</span>
                        </span>
                        <span className="font-mono text-xs text-slate-600 dark:text-zinc-400">
                          {perm.key}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  disabled={modalLoading}
                  className="flex-1 min-h-[44px] py-2.5 px-4 rounded-lg hairline-border bg-surface-elevated hover:bg-surface-subtle font-semibold text-sm text-slate-700 dark:text-zinc-200 transition-colors disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="flex-1 min-h-[44px] py-2.5 px-4 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-semibold text-sm transition-colors disabled:opacity-50 shadow-sm"
                >
                  {modalLoading ? 'Đang lưu...' : 'Lưu phân quyền'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Staff Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
          role="presentation"
        >
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
            aria-hidden="true"
            onClick={() => {
              if (!modalLoading) {
                setCreateError(null);
                setModalOpen(false);
              }
            }}
          />
          <div
            ref={createModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={createModalTitleId}
            onMouseDown={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-md rounded-xl bg-surface-card hairline-border surface-bevel p-4 sm:p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b hairline-border gap-3">
              <h2
                id={createModalTitleId}
                className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2"
              >
                <ShieldCheck className="w-5 h-5 text-sky-700 dark:text-sky-400 flex-shrink-0" aria-hidden="true" />
                <span>Tạo tài khoản nhân viên mới</span>
              </h2>
              <button
                type="button"
                onClick={() => {
                  setCreateError(null);
                  setModalOpen(false);
                }}
                disabled={modalLoading}
                aria-label="Đóng hộp thoại tạo nhân viên"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-surface-elevated transition-colors disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {createError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs sm:text-sm font-medium text-rose-700 dark:text-rose-300"
              >
                {createError}
              </div>
            )}

            <form noValidate onSubmit={handleCreateStaff} className="space-y-3.5 text-sm">
              <div>
                <label
                  htmlFor={staffPresetId}
                  className="block font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
                >
                  Vị trí &amp; Chức vụ phân quyền
                </label>
                <select
                  id={staffPresetId}
                  value={newStaff.preset}
                  onChange={(e) => handlePresetChange(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-sans rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated hairline-border text-slate-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                >
                  {PRESETS.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name} — {p.description}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor={staffNameId}
                  className="block font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
                >
                  Họ và tên nhân viên
                </label>
                <input
                  id={staffNameId}
                  type="text"
                  required
                  placeholder="Ví dụ: Hoàng Văn Kho"
                  value={newStaff.fullName}
                  onChange={(e) => {
                    if (createError) setCreateError(null);
                    setNewStaff({ ...newStaff, fullName: e.target.value });
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-sans rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated hairline-border text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                />
              </div>

              <div>
                <label
                  htmlFor={staffEmailId}
                  className="block font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
                >
                  Email nhân viên
                </label>
                <input
                  id={staffEmailId}
                  type="email"
                  required
                  placeholder="staff@techgear.vn"
                  value={newStaff.email}
                  onChange={(e) => {
                    if (createError) setCreateError(null);
                    setNewStaff({ ...newStaff, email: e.target.value });
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-sans rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated hairline-border text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                />
              </div>

              <div>
                <label
                  htmlFor={staffPasswordId}
                  className="block font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
                >
                  Mật khẩu khởi tạo
                </label>
                <input
                  id={staffPasswordId}
                  type="password"
                  required
                  minLength={6}
                  aria-describedby={staffPasswordHintId}
                  placeholder="••••••••"
                  value={newStaff.password}
                  onChange={(e) => {
                    if (createError) setCreateError(null);
                    setNewStaff({ ...newStaff, password: e.target.value });
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-sans rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated hairline-border text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                />
                <p
                  id={staffPasswordHintId}
                  className="text-xs text-slate-600 dark:text-zinc-400 mt-1"
                >
                  Tối thiểu 6 ký tự
                </p>
              </div>

              <div>
                <label
                  htmlFor={staffPhoneId}
                  className="block font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
                >
                  Số điện thoại
                </label>
                <input
                  id={staffPhoneId}
                  type="tel"
                  placeholder="0912..."
                  value={newStaff.phone}
                  onChange={(e) => setNewStaff({ ...newStaff, phone: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-sans rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated hairline-border text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                />
              </div>

              <div className="p-3.5 rounded-xl bg-surface-subtle/30 dark:bg-surface-elevated/70 hairline-border text-xs space-y-1">
                <span className="text-slate-600 dark:text-zinc-400 block font-sans font-semibold">
                  Quyền hạn gán:
                </span>
                <p className="font-mono text-slate-900 dark:text-white font-bold">
                  [{newStaff.permissions.join(', ')}]
                </p>
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setCreateError(null);
                    setModalOpen(false);
                  }}
                  disabled={modalLoading}
                  className="flex-1 min-h-[44px] py-2.5 px-4 rounded-lg hairline-border bg-surface-elevated hover:bg-surface-subtle font-semibold text-sm text-slate-700 dark:text-zinc-200 transition-colors disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="flex-1 min-h-[44px] py-2.5 px-4 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-semibold text-sm transition-colors disabled:opacity-50 shadow-sm"
                >
                  {modalLoading ? 'Đang tạo...' : 'Tạo nhân viên'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(statusTarget)}
        title={statusTarget?.isActive ? 'Xác nhận khóa tài khoản' : 'Xác nhận mở khóa tài khoản'}
        description={
          statusTarget?.isActive
            ? `Bạn có chắc chắn muốn khóa tài khoản "${statusTarget.fullName}"? Người dùng này sẽ không thể đăng nhập cho đến khi được mở khóa.`
            : `Bạn có chắc chắn muốn mở khóa tài khoản "${statusTarget?.fullName || ''}" để khôi phục quyền truy cập?`
        }
        confirmLabel={statusTarget?.isActive ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
        cancelLabel="Hủy"
        variant={statusTarget?.isActive ? 'danger' : 'default'}
        loading={statusLoading}
        onConfirm={confirmToggleStatus}
        onCancel={() => {
          if (!statusLoading) setStatusTarget(null);
        }}
      />
    </div>
  );
}
