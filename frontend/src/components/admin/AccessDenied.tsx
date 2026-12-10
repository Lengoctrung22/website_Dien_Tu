'use client';

import { ShieldX, ArrowLeft, LogOut } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';
import { getAdminRoleInfo } from '@/lib/rbac';
import { ROLE_BADGE_STYLES } from '@/components/admin/dashboards/types';

interface AccessDeniedProps {
  requiredPermission?: string;
  customMessage?: string;
}

const PERMISSION_LABELS: Record<string, string> = {
  reports: 'Báo cáo doanh thu & thống kê',
  inventory: 'Quản lý kho hàng & nhập hàng',
  orders: 'Quản lý & xử lý đơn hàng',
  products: 'Quản lý sản phẩm & ghim HOT',
  admin_only: 'Quản trị viên hệ thống (Super Admin)',
};

export default function AccessDenied({ requiredPermission, customMessage }: AccessDeniedProps) {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const roleInfo = getAdminRoleInfo(user);
  const badgeStyle = ROLE_BADGE_STYLES[roleInfo.id];
  const label = requiredPermission ? PERMISSION_LABELS[requiredPermission] || requiredPermission : '';

  const handleLogout = () => {
    logout();
    router.push('/auth/login');
  };

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4 font-sans">
      <div className="text-center space-y-4 max-w-md w-full mx-auto p-6 sm:p-8 rounded-xl bg-surface-card hairline-border surface-bevel shadow-sm">
        <div className="w-14 h-14 mx-auto rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center">
          <ShieldX className="w-7 h-7 text-rose-600 dark:text-rose-400" aria-hidden="true" />
        </div>

        <div className="space-y-1.5">
          <span className={`inline-block text-xs font-sans font-semibold px-2.5 py-0.5 rounded-full border ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border}`}>
            {roleInfo.badgeLabel}
          </span>
          <h2 className="text-xl font-bold text-slate-900 dark:text-zinc-100">
            Không có quyền truy cập
          </h2>
        </div>

        <p className="text-sm text-slate-600 dark:text-zinc-400 leading-relaxed">
          {customMessage ? (
            customMessage
          ) : (
            <>
              Tài khoản của bạn thuộc vai trò <strong className="text-slate-900 dark:text-zinc-100 font-semibold">{roleInfo.name}</strong> không có quyền truy cập chức năng{' '}
              {label && (
                <span className="font-semibold text-slate-900 dark:text-zinc-100">&ldquo;{label}&rdquo;</span>
              )}
              . Chức năng này được bảo vệ bởi hệ thống phân quyền quản trị.
            </>
          )}
        </p>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/admin"
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 text-sm font-sans font-semibold transition-colors shadow-sm"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Về bàn làm việc của bạn</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-rose-500/30 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-sm font-sans font-semibold transition-colors shadow-sm cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </div>
    </div>
  );
}
