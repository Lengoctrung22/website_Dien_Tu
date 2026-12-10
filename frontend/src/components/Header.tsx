'use client';

import { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShoppingBag,
  Search,
  User,
  ShieldCheck,
  PackageCheck,
  Menu,
  X,
  LogOut,
  ChevronDown,
} from 'lucide-react';
import { useCartStore } from '@/store/cartStore';
import { useAuthStore } from '@/store/authStore';
import { getAdminRoleInfo } from '@/lib/rbac';
import ThemeToggle from '@/components/ThemeToggle';

const emptySubscribe = () => () => {};

function useIsMounted() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

export default function Header() {
  const router = useRouter();
  const isMounted = useIsMounted();
  const [searchQuery, setSearchQuery] = useState('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const totalItems = useCartStore((state) => state.getTotalItems());
  const { user, logout, isStaff } = useAuthStore();
  const displayName = (user?.fullName || '').trim() || user?.email || 'Người dùng';
  const avatarInitial = displayName.charAt(0).toUpperCase();
  const roleLabel = user ? getAdminRoleInfo(user).badgeLabel : '';

  // Dismiss user menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    if (isUserMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isUserMenuOpen]);

  // Keyboard shortcut: Ctrl + K / Cmd + K to focus search, Escape to blur/close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.isContentEditable) &&
          target !== searchInputRef.current
        ) {
          return;
        }
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        if (document.activeElement === searchInputRef.current) {
          searchInputRef.current?.blur();
        }
        setIsUserMenuOpen(false);
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/products?search=${encodeURIComponent(searchQuery.trim())}`);
      setIsMobileMenuOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full backdrop-blur-md bg-white/95 dark:bg-surface-canvas/95 border-b hairline-border transition-colors">
      {/* Storefront Benefit Strip */}
      <div className="bg-slate-900 text-slate-100 dark:bg-surface-elevated dark:text-zinc-200 text-xs py-1.5 px-4 text-center font-sans border-b hairline-border">
        <p className="max-w-7xl mx-auto flex items-center justify-center flex-wrap gap-x-2.5 gap-y-0.5 text-xs font-medium">
          <span>Miễn phí vận chuyển đơn từ 1.000.000₫</span>
          <span className="hidden sm:inline text-slate-500 dark:text-zinc-500" aria-hidden="true">•</span>
          <span className="hidden sm:inline">Bảo hành chính hãng 24 tháng</span>
          <span className="hidden md:inline text-slate-500 dark:text-zinc-500" aria-hidden="true">•</span>
          <span className="hidden md:inline">Giao hỏa tốc 2H</span>
        </p>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-2 sm:gap-4 min-w-0">
          {/* Brand Wordmark */}
          <Link href="/" className="flex items-center gap-2 sm:gap-2.5 sm:shrink-0 group min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-surface-card border hairline-border flex items-center justify-center group-hover:border-sky-700/50 dark:group-hover:border-sky-400/50 transition-colors shadow-sm shrink-0">
              <span className="font-sans font-extrabold text-xs sm:text-sm tracking-tight text-sky-700 dark:text-sky-400">
                TG
              </span>
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-sans font-extrabold text-base sm:text-lg tracking-tight text-slate-900 dark:text-zinc-100 group-hover:text-sky-700 dark:group-hover:text-sky-400 transition-colors truncate">
                  TECH<span className="text-sky-700 dark:text-sky-400">GEAR</span>
                </span>
                <span className="hidden sm:inline-block text-[11px] font-sans font-semibold px-1.5 py-0.5 rounded border hairline-border bg-surface-elevated text-slate-700 dark:text-zinc-300 shrink-0">
                  PRO
                </span>
              </div>
              <span className="hidden sm:block text-[11px] font-sans text-muted-foreground -mt-0.5 truncate">
                Thiết bị &amp; Phụ kiện PC
              </span>
            </div>
          </Link>

          {/* Desktop Search Bar */}
          <form
            role="search"
            onSubmit={handleSearchSubmit}
            className="hidden md:flex flex-1 max-w-md min-w-[180px] relative mx-0 xl:mx-2"
          >
            <label htmlFor="header-desktop-search" className="sr-only">
              Tìm kiếm sản phẩm
            </label>
            <input
              id="header-desktop-search"
              ref={searchInputRef}
              type="text"
              aria-label="Tìm kiếm sản phẩm"
              placeholder="Tìm phím cơ, chuột gaming, màn hình..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[40px] pl-9 pr-3 lg:pr-20 py-2 text-sm font-sans rounded-lg bg-surface-elevated dark:bg-surface-card border hairline-border text-slate-900 dark:text-zinc-100 placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20 transition-colors"
            />
            <Search
              className="w-4 h-4 text-slate-500 dark:text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none hidden lg:inline-flex items-center gap-1 whitespace-nowrap px-1.5 py-0.5 rounded text-[11px] font-sans font-medium text-slate-600 dark:text-zinc-400 bg-surface-card dark:bg-surface-subtle border hairline-border select-none">
              Ctrl + K
            </kbd>
          </form>

          {/* Desktop Nav Links */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden xl:flex items-center gap-5 text-sm font-sans font-semibold text-slate-700 dark:text-zinc-200 shrink-0"
          >
            <Link href="/products" className="hover:text-sky-700 dark:hover:text-sky-400 transition-colors whitespace-nowrap">
              Sản phẩm
            </Link>
            <Link href="/products?category=monitor" className="hover:text-sky-700 dark:hover:text-sky-400 transition-colors whitespace-nowrap">
              Màn hình
            </Link>
            <Link href="/products?category=keyboard" className="hover:text-sky-700 dark:hover:text-sky-400 transition-colors whitespace-nowrap">
              Bàn phím
            </Link>
            <Link href="/products?category=mouse" className="hover:text-sky-700 dark:hover:text-sky-400 transition-colors whitespace-nowrap">
              Chuột
            </Link>
            <Link href="/products?category=headphone" className="hover:text-sky-700 dark:hover:text-sky-400 transition-colors whitespace-nowrap">
              Tai nghe
            </Link>
            <Link
              href="/order-tracking"
              className="hover:text-sky-700 dark:hover:text-sky-400 transition-colors flex items-center gap-1.5 text-slate-700 dark:text-zinc-200 group whitespace-nowrap"
            >
              <PackageCheck
                className="w-4 h-4 text-slate-500 dark:text-zinc-400 group-hover:text-sky-700 dark:group-hover:text-sky-400 transition-colors"
                aria-hidden="true"
              />
              <span>Tra cứu</span>
            </Link>
          </nav>

          {/* Action Buttons: ThemeToggle, Cart, Auth, Mobile Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeToggle compact />

            {/* Cart Icon with tabular-nums badge */}
            <Link
              href="/cart"
              aria-label={isMounted && totalItems > 0 ? `Giỏ hàng (${totalItems} sản phẩm)` : 'Giỏ hàng'}
              title="Giỏ hàng"
              className="relative inline-flex items-center justify-center min-w-[40px] min-h-[40px] sm:min-w-[42px] sm:min-h-[42px] rounded-lg border hairline-border bg-surface-card hover:bg-surface-elevated text-slate-700 dark:text-zinc-200 hover:text-sky-700 dark:hover:text-sky-400 transition-colors"
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              {isMounted && totalItems > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-rose-600 text-white text-[11px] font-sans font-bold rounded-full px-1 min-w-[18px] h-[18px] flex items-center justify-center tabular-nums shadow-sm">
                  {totalItems > 99 ? '99+' : totalItems}
                </span>
              )}
            </Link>

            {/* Auth / Profile */}
            {!isMounted ? (
              <div
                aria-hidden="true"
                className="hidden sm:inline-flex items-center h-10 w-24 rounded-lg border hairline-border bg-surface-elevated"
              />
            ) : user ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setIsUserMenuOpen((prev) => !prev)}
                  aria-expanded={isUserMenuOpen}
                  aria-haspopup="menu"
                  aria-label={`Tài khoản ${displayName}`}
                  className="inline-flex items-center justify-center sm:justify-start gap-2 min-w-[40px] min-h-[40px] py-1.5 px-1.5 sm:px-3 rounded-lg border hairline-border bg-surface-card hover:bg-surface-elevated text-sm font-sans font-medium transition-colors text-slate-800 dark:text-zinc-100"
                >
                  <div className="w-6 h-6 rounded-md bg-sky-600/10 dark:bg-sky-400/15 border border-sky-600/20 dark:border-sky-400/20 flex items-center justify-center text-sky-700 dark:text-sky-300 text-xs font-sans font-bold uppercase shrink-0">
                    {avatarInitial}
                  </div>
                  <span className="hidden sm:inline max-w-[110px] truncate">{displayName}</span>
                  <ChevronDown className="hidden sm:block w-3.5 h-3.5 text-slate-500 dark:text-zinc-400 shrink-0" aria-hidden="true" />
                </button>

                {isUserMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 bg-white dark:bg-surface-elevated rounded-xl shadow-xl border hairline-border py-2 z-50"
                  >
                    <div className="px-4 py-2.5 border-b hairline-border">
                      <p className="text-xs font-sans text-muted-foreground">Tài khoản</p>
                      <p className="text-sm font-sans font-semibold text-slate-900 dark:text-zinc-100 truncate">
                        {displayName}
                      </p>
                      <span className="inline-block mt-1 px-2 py-0.5 text-xs font-sans font-medium rounded-md border hairline-border bg-surface-card text-slate-700 dark:text-zinc-300">
                        {roleLabel}
                      </span>
                    </div>

                    {isStaff() && (
                      <Link
                        role="menuitem"
                        href="/admin"
                        onClick={() => setIsUserMenuOpen(false)}
                        className="flex items-center gap-2.5 min-h-[40px] px-4 py-2 text-sm font-sans text-slate-900 dark:text-zinc-100 hover:bg-surface-subtle font-semibold transition-colors"
                      >
                        <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                        <span>Trang Quản Trị</span>
                      </Link>
                    )}

                    <Link
                      role="menuitem"
                      href="/profile"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 min-h-[40px] px-4 py-2 text-sm font-sans text-slate-700 dark:text-zinc-200 hover:bg-surface-subtle font-medium transition-colors"
                    >
                      <User className="w-4 h-4 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
                      <span>Thông tin &amp; Lịch sử</span>
                    </Link>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        logout();
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 min-h-[40px] px-4 py-2 text-sm font-sans text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-left font-medium transition-colors"
                    >
                      <LogOut className="w-4 h-4" aria-hidden="true" />
                      <span>Đăng xuất</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/auth/login"
                className="hidden sm:inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-sm font-sans font-semibold text-white bg-sky-700 hover:bg-sky-800 dark:bg-sky-400 dark:text-slate-950 dark:hover:bg-sky-300 rounded-lg transition-colors shadow-sm"
              >
                <User className="w-4 h-4" aria-hidden="true" />
                <span>Đăng nhập</span>
              </Link>
            )}

            {/* Mobile menu hamburger */}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              aria-expanded={isMobileMenuOpen}
              aria-label={isMobileMenuOpen ? 'Đóng menu' : 'Mở menu'}
              className="xl:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg text-slate-700 dark:text-zinc-200 bg-surface-card hover:bg-surface-elevated border hairline-border transition-colors"
            >
              {isMobileMenuOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile menu dropdown */}
        {isMobileMenuOpen && (
          <div className="xl:hidden max-h-[calc(100dvh-6rem)] overflow-y-auto overflow-x-hidden overscroll-contain py-4 border-t hairline-border space-y-3">
            <form role="search" onSubmit={handleSearchSubmit} className="relative">
              <label htmlFor="header-mobile-search" className="sr-only">
                Tìm kiếm sản phẩm
              </label>
              <input
                id="header-mobile-search"
                type="text"
                aria-label="Tìm kiếm sản phẩm"
                placeholder="Tìm phím cơ, chuột gaming, màn hình..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 text-base sm:text-sm font-sans rounded-lg bg-surface-elevated dark:bg-surface-card border hairline-border text-slate-900 dark:text-zinc-100 placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
              />
              <Search
                className="w-4 h-4 text-slate-500 dark:text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            </form>

            <nav aria-label="Menu di động" className="flex flex-col space-y-1 text-sm font-sans">
              <Link
                href="/products"
                onClick={() => setIsMobileMenuOpen(false)}
                className="min-h-[44px] px-3 py-2 rounded-lg flex items-center hover:bg-surface-elevated text-slate-800 dark:text-zinc-100 font-medium transition-colors"
              >
                Tất cả sản phẩm
              </Link>
              <Link
                href="/products?category=monitor"
                onClick={() => setIsMobileMenuOpen(false)}
                className="min-h-[44px] px-3 py-2 rounded-lg flex items-center hover:bg-surface-elevated text-slate-800 dark:text-zinc-100 font-medium transition-colors"
              >
                Màn hình máy tính
              </Link>
              <Link
                href="/products?category=keyboard"
                onClick={() => setIsMobileMenuOpen(false)}
                className="min-h-[44px] px-3 py-2 rounded-lg flex items-center hover:bg-surface-elevated text-slate-800 dark:text-zinc-100 font-medium transition-colors"
              >
                Bàn phím cơ
              </Link>
              <Link
                href="/products?category=mouse"
                onClick={() => setIsMobileMenuOpen(false)}
                className="min-h-[44px] px-3 py-2 rounded-lg flex items-center hover:bg-surface-elevated text-slate-800 dark:text-zinc-100 font-medium transition-colors"
              >
                Chuột gaming
              </Link>
              <Link
                href="/products?category=headphone"
                onClick={() => setIsMobileMenuOpen(false)}
                className="min-h-[44px] px-3 py-2 rounded-lg flex items-center hover:bg-surface-elevated text-slate-800 dark:text-zinc-100 font-medium transition-colors"
              >
                Tai nghe cao cấp
              </Link>
              <Link
                href="/order-tracking"
                onClick={() => setIsMobileMenuOpen(false)}
                className="min-h-[44px] px-3 py-2 rounded-lg flex items-center gap-2 hover:bg-surface-elevated text-slate-900 dark:text-zinc-100 font-semibold transition-colors"
              >
                <PackageCheck className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                <span>Tra cứu đơn hàng</span>
              </Link>

              <div className="pt-2 border-t hairline-border flex items-center justify-between px-3 py-1.5">
                <span className="text-sm font-sans font-medium text-slate-700 dark:text-zinc-300">
                  Giao diện hiển thị
                </span>
                <ThemeToggle className="min-h-[44px]" />
              </div>

              {isMounted && !user && (
                <Link
                  href="/auth/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="mt-2 min-h-[44px] flex items-center justify-center px-4 py-2.5 bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 rounded-lg font-semibold text-sm transition-colors"
                >
                  Đăng nhập / Đăng ký
                </Link>
              )}

              {isMounted && user && (
                <div className="pt-2 border-t hairline-border space-y-1">
                  <div className="px-3 py-1.5 flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">
                      {displayName}
                    </span>
                    <span className="text-xs font-sans font-medium px-2 py-0.5 rounded-md bg-surface-elevated text-slate-700 dark:text-zinc-300 border hairline-border shrink-0">
                      {roleLabel}
                    </span>
                  </div>
                  {isStaff() && (
                    <Link
                      href="/admin"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="min-h-[44px] px-3 py-2 rounded-lg hover:bg-surface-elevated text-slate-900 dark:text-zinc-100 font-semibold flex items-center gap-2"
                    >
                      <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                      <span>Trang Quản Trị</span>
                    </Link>
                  )}
                  <Link
                    href="/profile"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="min-h-[44px] px-3 py-2 rounded-lg hover:bg-surface-elevated text-slate-800 dark:text-zinc-200 font-medium flex items-center gap-2"
                  >
                    <User className="w-4 h-4 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
                    <span>Thông tin &amp; Lịch sử</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setIsMobileMenuOpen(false);
                    }}
                    className="w-full min-h-[44px] text-left px-3 py-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-700 dark:text-rose-400 font-semibold flex items-center gap-2"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    <span>Đăng xuất</span>
                  </button>
                </div>
              )}
            </nav>
          </div>
        )}
      </div>
    </header>
  );
}
