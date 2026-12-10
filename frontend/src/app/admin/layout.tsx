'use client';

import { useEffect, useRef, useState, Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  LayoutDashboard,
  Package,
  Boxes,
  ShoppingCart,
  Users,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Sliders,
  type LucideIcon,
} from 'lucide-react';
import { useAuthStore, useIsAuthHydrated } from '@/store/authStore';
import { getAdminRoleInfo, type RoleMetadata } from '@/lib/rbac';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { ROLE_BADGE_STYLES } from '@/components/admin/dashboards/types';
import ThemeToggle from '@/components/ThemeToggle';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: string;
  badgeColor?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

function AdminNavLinks({
  navGroup,
  onLinkClick,
}: {
  navGroup: NavGroup;
  onLinkClick?: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const isItemActive = (href: string) => {
    if (href.includes('?')) {
      const [path, query] = href.split('?');
      if (pathname !== path) return false;
      const targetQuery = new URLSearchParams(query);
      for (const [key, val] of targetQuery.entries()) {
        if (searchParams.get(key) !== val) return false;
      }
      return true;
    }

    if (href === '/admin') {
      return pathname === '/admin';
    }

    if (href === '/admin/inventory') {
      return pathname === '/admin/inventory' && !searchParams.get('lowStock');
    }

    if (href === '/admin/orders') {
      return pathname === '/admin/orders' && !searchParams.get('status');
    }

    return pathname.startsWith(href);
  };

  return (
    <nav aria-label="Điều hướng quản trị" className="flex-1 flex flex-col gap-1 font-sans">
      <div className="px-2.5 pb-1.5 text-xs font-semibold text-slate-600 dark:text-zinc-400">
        {navGroup.title}
      </div>

      {navGroup.items.map((item) => {
        const Icon = item.icon;
        const active = isItemActive(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onLinkClick}
            aria-current={active ? 'page' : undefined}
            className={`min-h-[44px] flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors border-l-2 ${
              active
                ? 'bg-sky-50 dark:bg-sky-500/10 text-sky-800 dark:text-sky-300 border-sky-700 dark:border-sky-400 font-semibold shadow-sm'
                : 'border-transparent text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-surface-elevated/60 hover:text-slate-900 dark:hover:text-zinc-100 font-medium'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon
                className={`w-4 h-4 flex-shrink-0 ${
                  active
                    ? 'text-sky-700 dark:text-sky-400'
                    : 'text-slate-600 dark:text-zinc-400'
                }`}
                aria-hidden="true"
              />
              <span className="leading-snug">{item.label}</span>
            </div>

            {item.badge && (
              <span
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap border ${
                  item.badgeColor ||
                  'bg-slate-100 dark:bg-surface-elevated text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-white/10'
                }`}
              >
                {item.badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, isStaff, isAdmin, hasPermission, logout } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isHydrated = useIsAuthHydrated();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);

  const roleInfo: RoleMetadata = getAdminRoleInfo(user);
  const badgeStyle = ROLE_BADGE_STYLES[roleInfo.id];

  const getNavGroup = (): NavGroup => {
    if (
      roleInfo.id === 'warehouse' ||
      user?.role === 'warehouse' ||
      (hasPermission('inventory') && !hasPermission('orders') && !isAdmin())
    ) {
      return {
        title: 'Quản lý kho hàng',
        items: [
          {
            href: '/admin',
            label: 'Tổng quan kho',
            icon: Boxes,
          },
          {
            href: '/admin/inventory',
            label: 'Quản lý kho hàng',
            icon: Package,
          },
          {
            href: '/admin/inventory?lowStock=true',
            label: 'Cảnh báo tồn thấp',
            icon: AlertTriangle,
            badge: '< 5',
            badgeColor:
              'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30',
          },
        ],
      };
    }

    if (
      roleInfo.id === 'orders' ||
      user?.role === 'orders' ||
      (hasPermission('orders') && !hasPermission('inventory') && !isAdmin())
    ) {
      return {
        title: 'Quản lý đơn hàng',
        items: [
          {
            href: '/admin',
            label: 'Tổng quan đơn hàng',
            icon: ShoppingCart,
          },
          {
            href: '/admin/orders',
            label: 'Danh sách đơn hàng',
            icon: Package,
          },
          {
            href: '/admin/orders?status=pending',
            label: 'Đơn chờ xử lý',
            icon: Clock,
            badge: 'Chờ duyệt',
            badgeColor:
              'bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-500/30',
          },
        ],
      };
    }

    const items: NavItem[] = [];

    if (isAdmin() || hasPermission('all') || hasPermission('reports')) {
      items.push({
        href: '/admin',
        label: 'Báo cáo & Thống kê',
        icon: LayoutDashboard,
      });
    }

    if (isAdmin() || hasPermission('products')) {
      items.push({
        href: '/admin/products',
        label: 'Sản phẩm & Ghim HOT',
        icon: Package,
      });
      items.push({
        href: '/admin/banners',
        label: 'Banner & Trình chiếu',
        icon: Sliders,
      });
    }

    if (isAdmin() || hasPermission('inventory')) {
      items.push({
        href: '/admin/inventory',
        label: 'Kho hàng & Tồn kho',
        icon: Boxes,
      });
    }

    if (isAdmin() || hasPermission('orders')) {
      items.push({
        href: '/admin/orders',
        label: 'Quản lý đơn hàng',
        icon: ShoppingCart,
      });
    }

    if (isAdmin()) {
      items.push({
        href: '/admin/users',
        label: 'Người dùng & Phân quyền',
        icon: Users,
      });
    }

    return {
      title: 'Hệ thống quản trị',
      items,
    };
  };

  const navGroup = getNavGroup();

  const handleLogout = () => {
    if (mobileOpen) setMobileOpen(false);
    logout();
    router.push('/auth/login');
  };

  useEffect(() => {
    if (!isHydrated) return;
    if (!user || !isStaff()) {
      router.push('/auth/login');
    }
  }, [isHydrated, user, isStaff, router]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mediaQuery = window.matchMedia('(min-width: 768px)');
    const handleViewportChange = () => {
      if (mediaQuery.matches) {
        setMobileOpen(false);
      }
    };
    handleViewportChange();
    mediaQuery.addEventListener('change', handleViewportChange);
    return () => mediaQuery.removeEventListener('change', handleViewportChange);
  }, []);

  useFocusTrap({
    active: mobileOpen,
    containerRef: mobileDrawerRef,
    onEscape: () => setMobileOpen(false),
  });

  if (!isHydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-canvas text-sm font-sans font-semibold text-slate-700 dark:text-zinc-300">
        <div className="flex items-center gap-3">
          <div className="w-5 h-5 border-2 border-sky-700 dark:border-sky-400 border-t-transparent rounded-full animate-spin" />
          <span>Đang đồng bộ quyền hạn quản trị...</span>
        </div>
      </div>
    );
  }

  if (!user || !isStaff()) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-surface-canvas text-sm font-sans font-semibold text-slate-700 dark:text-zinc-300 gap-3 p-4 text-center">
        <div className="w-11 h-11 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-700 dark:text-amber-400">
          <ShieldCheck className="w-5 h-5" aria-hidden="true" />
        </div>
        <p className="text-slate-900 dark:text-zinc-100 font-bold text-base">Chưa xác thực quyền hạn quản trị</p>
        <p className="text-sm text-slate-600 dark:text-zinc-400 font-normal">Đang chuyển hướng tới trang đăng nhập...</p>
        <Link
          href="/auth/login"
          className="mt-1 min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 text-sm font-semibold transition-colors shadow-sm"
        >
          Chuyển đến trang đăng nhập
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-canvas text-slate-900 dark:text-zinc-100 font-sans flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-72 flex-col bg-surface-card border-r hairline-border p-4 space-y-4 flex-shrink-0 md:sticky md:top-0 md:h-screen md:overflow-y-auto">
        <div className="flex items-center justify-between gap-2 pb-4 border-b hairline-border">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-sky-700/10 dark:bg-sky-400/10 border border-sky-700/20 dark:border-sky-400/20 flex items-center justify-center flex-shrink-0">
              <span className="font-sans font-extrabold text-sky-700 dark:text-sky-400 text-sm tracking-tight">TG</span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-sm text-slate-900 dark:text-zinc-100 tracking-tight">
                  TechGear
                </span>
                <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-surface-elevated text-slate-700 dark:text-zinc-300 border hairline-border">
                  Pro
                </span>
              </div>
              <span className="text-xs font-medium text-slate-600 dark:text-zinc-400 block">
                Trang quản trị
              </span>
            </div>
          </div>

          <ThemeToggle compact />
        </div>

        {/* User Card with Logout */}
        <div className="p-3.5 rounded-xl bg-surface-elevated/70 hairline-border surface-bevel space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-surface-card text-slate-900 dark:text-zinc-100 border hairline-border flex items-center justify-center text-sm font-bold uppercase flex-shrink-0 shadow-sm">
              {(user?.fullName || user?.email || 'A').charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold truncate text-slate-900 dark:text-zinc-100" title={user?.fullName || user?.email}>
                {user?.fullName || 'Quản trị viên'}
              </p>
              <p className="text-xs text-slate-600 dark:text-zinc-400 truncate" title={user?.email}>
                {user?.email}
              </p>
            </div>
          </div>

          <div className="pt-2 border-t hairline-border flex items-center justify-between">
            <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md border ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border}`}>
              <ShieldCheck className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
              <span>{roleInfo.badgeLabel}</span>
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-rose-500/30 dark:border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-800 dark:text-rose-300 hover:text-rose-900 dark:hover:text-rose-200 transition-colors font-sans font-semibold text-sm shadow-sm cursor-pointer"
            title="Đăng xuất khỏi tài khoản quản trị"
          >
            <LogOut className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
            <span>Đăng xuất</span>
          </button>
        </div>

        <Suspense fallback={<div className="flex-1" />}>
          <AdminNavLinks navGroup={navGroup} />
        </Suspense>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky Mobile Bar */}
        <header className="md:hidden flex items-center justify-between gap-2 px-3.5 py-2.5 bg-surface-card border-b hairline-border sticky top-0 z-40">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-sky-700/10 dark:bg-sky-400/10 border border-sky-700/20 dark:border-sky-400/20 flex items-center justify-center flex-shrink-0">
              <span className="font-sans font-extrabold text-sky-700 dark:text-sky-400 text-xs">TG</span>
            </div>
            <div className="min-w-0">
              <span className="font-bold text-sm text-slate-900 dark:text-zinc-100 tracking-tight block truncate">
                TechGear Quản Trị
              </span>
              <span className={`block text-[11px] font-semibold truncate ${badgeStyle.text}`}>
                {roleInfo.badgeLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle compact />

            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border hairline-border bg-surface-elevated text-slate-700 dark:text-zinc-200 hover:bg-surface-subtle transition-colors cursor-pointer"
              aria-expanded={mobileOpen}
              aria-controls="admin-mobile-drawer"
              aria-label={mobileOpen ? 'Đóng menu quản trị' : 'Mở menu quản trị'}
            >
              {mobileOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
            </button>
          </div>
        </header>

        {/* Accessible Mobile Navigation Drawer */}
        {mobileOpen && (
          <div className="md:hidden fixed inset-0 z-50 flex" role="presentation">
            <div
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <div
              ref={mobileDrawerRef}
              tabIndex={-1}
              id="admin-mobile-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Điều hướng quản trị"
              onMouseDown={(e) => e.stopPropagation()}
              className="relative z-10 w-[85vw] max-w-xs h-full bg-surface-card border-r hairline-border p-4 flex flex-col gap-4 overflow-y-auto shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b hairline-border">
                <span className="font-bold text-base text-slate-900 dark:text-zinc-100">
                  Điều hướng quản trị
                </span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Đóng menu quản trị"
                  className="w-10 h-10 inline-flex items-center justify-center rounded-lg border hairline-border bg-surface-elevated text-slate-700 dark:text-zinc-200 hover:bg-surface-subtle transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {/* User Card + Logout */}
              <div className="p-3.5 rounded-xl bg-surface-elevated/70 hairline-border surface-bevel space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-surface-card text-slate-900 dark:text-zinc-100 border hairline-border flex items-center justify-center text-sm font-bold uppercase flex-shrink-0">
                    {(user?.fullName || user?.email || 'A').charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold truncate text-slate-900 dark:text-zinc-100">
                      {user?.fullName || 'Quản trị viên'}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-zinc-400 truncate">
                      {user?.email}
                    </p>
                  </div>
                </div>

                <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md border ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border}`}>
                  <ShieldCheck className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                  <span>{roleInfo.badgeLabel}</span>
                </span>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-800 dark:text-rose-300 border border-rose-500/25 font-sans font-semibold text-sm transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                  <span>Đăng xuất tài khoản</span>
                </button>
              </div>

              {/* Theme Toggle Row */}
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-sm font-medium text-slate-700 dark:text-zinc-300">
                  Giao diện hiển thị
                </span>
                <ThemeToggle />
              </div>

              <Suspense fallback={null}>
                <AdminNavLinks
                  navGroup={navGroup}
                  onLinkClick={() => setMobileOpen(false)}
                />
              </Suspense>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
}
