'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  SlidersHorizontal,
  Search,
  RotateCcw,
  Check,
  ChevronRight,
  Filter,
  X,
  Layers,
  AlertCircle,
} from 'lucide-react';
import ProductCard from '@/components/ProductCard';
import { fetchApi } from '@/lib/api';
import { useFocusTrap } from '@/hooks/useFocusTrap';

function CatalogSearchForm({
  initialKeyword,
  onSubmit,
}: {
  initialKeyword: string;
  onSubmit: (keyword: string) => void;
}) {
  const [keyword, setKeyword] = useState(initialKeyword);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(keyword.trim());
  };

  return (
    <form onSubmit={handleSubmit} className="relative w-full sm:w-64">
      <label htmlFor="catalog-search" className="sr-only">
        Tìm kiếm sản phẩm
      </label>
      <input
        id="catalog-search"
        type="text"
        placeholder="Tìm theo tên, hãng..."
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
        className="w-full min-h-[44px] pl-10 pr-3 py-2 text-sm font-sans rounded-lg bg-surface-card border hairline-border text-foreground placeholder:text-slate-500 dark:placeholder:text-zinc-400 font-medium focus:outline-none focus:ring-2 focus:ring-sky-600/25 focus:border-sky-600 dark:focus:ring-sky-400/25 dark:focus:border-sky-400 transition-colors"
      />
      <Search
        className="w-4 h-4 text-slate-500 dark:text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
        aria-hidden="true"
      />
    </form>
  );
}

function ProductsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Query states
  const categoryParam = searchParams.get('category') || '';
  const brandParam = searchParams.get('brand') || '';
  const minPriceParam = searchParams.get('minPrice') || '';
  const maxPriceParam = searchParams.get('maxPrice') || '';
  const searchParam = searchParams.get('search') || '';
  const switchTypeParam = searchParams.get('switchType') || '';
  const refreshRateParam = searchParams.get('refreshRate') || '';
  const connectionParam = searchParams.get('connection') || '';
  const isHotParam = searchParams.get('isHot') === 'true';
  const sortByParam = searchParams.get('sortBy') || 'newest';

  // Local states
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1, page: 1, limit: 12 });
  const [availableBrands, setAvailableBrands] = useState<string[]>([]);
  const [categoriesCount, setCategoriesCount] = useState<Record<string, number>>({});
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const filterDrawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mediaQuery = window.matchMedia('(min-width: 1024px)');
    const handleViewportChange = () => {
      if (mediaQuery.matches) {
        setIsMobileFilterOpen(false);
      }
    };
    handleViewportChange();
    mediaQuery.addEventListener('change', handleViewportChange);
    return () => mediaQuery.removeEventListener('change', handleViewportChange);
  }, []);

  useFocusTrap({
    active: isMobileFilterOpen,
    containerRef: filterDrawerRef,
    onEscape: () => setIsMobileFilterOpen(false),
  });

  // Fetch filter metadata
  useEffect(() => {
    let active = true;
    async function loadFilters() {
      const res = await fetchApi('/products/filters');
      if (active && res.success && res.data) {
        setAvailableBrands(res.data.brands || []);
        setCategoriesCount(res.data.categoriesCount || {});
      }
    }
    loadFilters();
    return () => {
      active = false;
    };
  }, []);

  // Fetch products whenever searchParams or reloadTick change
  useEffect(() => {
    let active = true;
    async function fetchProducts() {
      setLoading(true);
      setFetchError(null);
      const queryStr = searchParams.toString();
      const res = await fetchApi(`/products?${queryStr}`);
      if (!active) return;
      if (res.success && res.data) {
        setProducts(res.data.products || []);
        setPagination(res.data.pagination || { total: 0, totalPages: 1, page: 1, limit: 12 });
      } else {
        setProducts([]);
        setPagination({ total: 0, totalPages: 1, page: 1, limit: 12 });
        setFetchError(res.message || 'Không thể tải danh sách sản phẩm. Vui lòng thử lại.');
      }
      setLoading(false);
    }
    fetchProducts();
    return () => {
      active = false;
    };
  }, [searchParams, reloadTick]);

  const updateParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    if (key === 'category') {
      if (value !== 'keyboard') params.delete('switchType');
      if (value !== 'monitor') params.delete('refreshRate');
    }
    if (key !== 'page') {
      params.set('page', '1');
    }
    router.push(`/products?${params.toString()}`);
  };

  const handleResetFilters = () => {
    router.push('/products');
    setIsMobileFilterOpen(false);
  };

  const totalAllCategories = Object.values(categoriesCount).reduce((acc, count) => acc + count, 0);
  const categories = [
    { id: '', label: 'Tất cả sản phẩm', count: totalAllCategories || pagination.total },
    { id: 'monitor', label: 'Màn hình máy tính', count: categoriesCount['monitor'] || 0 },
    { id: 'keyboard', label: 'Bàn phím cơ', count: categoriesCount['keyboard'] || 0 },
    { id: 'mouse', label: 'Chuột gaming', count: categoriesCount['mouse'] || 0 },
    { id: 'headphone', label: 'Tai nghe cao cấp', count: categoriesCount['headphone'] || 0 },
  ];

  const showSwitchFilter = categoryParam === 'keyboard' || Boolean(switchTypeParam);
  const showRefreshFilter = categoryParam === 'monitor' || Boolean(refreshRateParam);

  const hasActiveFilters = Boolean(
    searchParam ||
      categoryParam ||
      brandParam ||
      minPriceParam ||
      maxPriceParam ||
      switchTypeParam ||
      refreshRateParam ||
      connectionParam ||
      isHotParam
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      {/* Breadcrumb & Header Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b hairline-border">
        <div>
          <nav aria-label="Breadcrumb" className="mb-1.5">
            <ol className="flex items-center gap-1.5 text-sm font-sans text-slate-600 dark:text-zinc-400">
              <li>
                <Link href="/" className="hover:text-sky-700 dark:hover:text-sky-400 transition-colors">
                  Trang chủ
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="w-3.5 h-3.5" />
              </li>
              <li className="text-foreground font-semibold" aria-current="page">
                Sản phẩm
              </li>
            </ol>
          </nav>

          <h1 className="text-2xl sm:text-3xl font-sans font-bold text-foreground flex items-center gap-3 flex-wrap">
            <span>Tất cả sản phẩm</span>
            <span className="text-sm font-sans font-semibold tabular-nums px-2.5 py-0.5 rounded-md bg-surface-elevated border hairline-border text-slate-700 dark:text-zinc-200">
              {pagination.total} sản phẩm
            </span>
          </h1>
        </div>

        {/* Top Controls: Search, Sort & Mobile Filter */}
        <div className="flex flex-wrap items-center gap-3">
          <CatalogSearchForm
            key={searchParam}
            initialKeyword={searchParam}
            onSubmit={(q) => updateParam('search', q)}
          />

          <div>
            <label htmlFor="catalog-sort" className="sr-only">
              Sắp xếp sản phẩm
            </label>
            <select
              id="catalog-sort"
              value={sortByParam}
              onChange={(e) => updateParam('sortBy', e.target.value)}
              className="min-h-[44px] px-3 py-2 text-sm font-sans font-medium rounded-lg bg-surface-card border hairline-border text-foreground focus:outline-none focus:ring-2 focus:ring-sky-600/25 focus:border-sky-600 dark:focus:ring-sky-400/25 dark:focus:border-sky-400 transition-colors"
            >
              <option value="newest">Mới nhất trước</option>
              <option value="best_seller">Bán chạy nhất</option>
              <option value="price_asc">Giá tăng dần</option>
              <option value="price_desc">Giá giảm dần</option>
              <option value="hot_order">Ưu tiên HOT</option>
            </select>
          </div>

          {/* Mobile Filter Toggle */}
          <button
            type="button"
            onClick={() => setIsMobileFilterOpen(true)}
            aria-expanded={isMobileFilterOpen}
            aria-controls="catalog-filter-aside"
            className="lg:hidden min-h-[44px] px-4 py-2 rounded-lg bg-surface-card hover:bg-surface-elevated border hairline-border text-foreground inline-flex items-center gap-2 text-sm font-sans font-semibold transition-colors"
          >
            <Filter className="w-4 h-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
            <span>Bộ lọc</span>
          </button>
        </div>
      </div>

      {/* Active Filter Chips Bar */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-surface-card border hairline-border shadow-sm">
          <span className="text-xs font-sans font-semibold text-slate-700 dark:text-zinc-300 inline-flex items-center gap-1.5 mr-1">
            <Filter className="w-4 h-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
            Đang lọc:
          </span>

          {searchParam && (
            <span className="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-md text-xs font-sans bg-surface-elevated border hairline-border text-foreground font-medium">
              <span>Từ khóa: &quot;{searchParam}&quot;</span>
              <button
                type="button"
                onClick={() => updateParam('search', '')}
                className="w-7 h-7 inline-flex items-center justify-center rounded hover:bg-rose-500/10 text-slate-500 hover:text-rose-700 dark:text-zinc-400 dark:hover:text-rose-400 transition-colors"
                title="Xóa lọc từ khóa"
                aria-label="Xóa lọc từ khóa"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </span>
          )}

          {categoryParam && (
            <span className="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-md text-xs font-sans bg-surface-elevated border hairline-border text-foreground font-medium">
              <span>Danh mục: {categories.find((c) => c.id === categoryParam)?.label || categoryParam}</span>
              <button
                type="button"
                onClick={() => updateParam('category', '')}
                className="w-7 h-7 inline-flex items-center justify-center rounded hover:bg-rose-500/10 text-slate-500 hover:text-rose-700 dark:text-zinc-400 dark:hover:text-rose-400 transition-colors"
                title="Xóa lọc danh mục"
                aria-label="Xóa lọc danh mục"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </span>
          )}

          {brandParam && (
            <span className="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-md text-xs font-sans bg-surface-elevated border hairline-border text-foreground font-medium">
              <span>Hãng: {brandParam}</span>
              <button
                type="button"
                onClick={() => updateParam('brand', '')}
                className="w-7 h-7 inline-flex items-center justify-center rounded hover:bg-rose-500/10 text-slate-500 hover:text-rose-700 dark:text-zinc-400 dark:hover:text-rose-400 transition-colors"
                title="Xóa lọc hãng"
                aria-label="Xóa lọc hãng"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </span>
          )}

          {(minPriceParam || maxPriceParam) && (
            <span className="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-md text-xs font-sans tabular-nums bg-surface-elevated border hairline-border text-foreground font-medium">
              <span>
                Giá: {minPriceParam ? `${Number(minPriceParam) / 1000000}tr` : '0'} -{' '}
                {maxPriceParam ? `${Number(maxPriceParam) / 1000000}tr` : '∞'}
              </span>
              <button
                type="button"
                onClick={() => {
                  const params = new URLSearchParams(searchParams.toString());
                  params.delete('minPrice');
                  params.delete('maxPrice');
                  params.set('page', '1');
                  router.push(`/products?${params.toString()}`);
                }}
                className="w-7 h-7 inline-flex items-center justify-center rounded hover:bg-rose-500/10 text-slate-500 hover:text-rose-700 dark:text-zinc-400 dark:hover:text-rose-400 transition-colors"
                title="Xóa lọc giá"
                aria-label="Xóa lọc giá"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </span>
          )}

          {switchTypeParam && (
            <span className="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-md text-xs font-sans bg-surface-elevated border hairline-border text-foreground font-medium">
              <span>Switch: {switchTypeParam}</span>
              <button
                type="button"
                onClick={() => updateParam('switchType', '')}
                className="w-7 h-7 inline-flex items-center justify-center rounded hover:bg-rose-500/10 text-slate-500 hover:text-rose-700 dark:text-zinc-400 dark:hover:text-rose-400 transition-colors"
                title="Xóa lọc switch"
                aria-label="Xóa lọc switch"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </span>
          )}

          {refreshRateParam && (
            <span className="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-md text-xs font-sans tabular-nums bg-surface-elevated border hairline-border text-foreground font-medium">
              <span>Tần số: {refreshRateParam}</span>
              <button
                type="button"
                onClick={() => updateParam('refreshRate', '')}
                className="w-7 h-7 inline-flex items-center justify-center rounded hover:bg-rose-500/10 text-slate-500 hover:text-rose-700 dark:text-zinc-400 dark:hover:text-rose-400 transition-colors"
                title="Xóa lọc tần số quét"
                aria-label="Xóa lọc tần số quét"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </span>
          )}

          {connectionParam && (
            <span className="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-md text-xs font-sans bg-surface-elevated border hairline-border text-foreground font-medium">
              <span>Kết nối: {connectionParam}</span>
              <button
                type="button"
                onClick={() => updateParam('connection', '')}
                className="w-7 h-7 inline-flex items-center justify-center rounded hover:bg-rose-500/10 text-slate-500 hover:text-rose-700 dark:text-zinc-400 dark:hover:text-rose-400 transition-colors"
                title="Xóa lọc kết nối"
                aria-label="Xóa lọc kết nối"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </span>
          )}

          {isHotParam && (
            <span className="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-md text-xs font-sans bg-surface-elevated border hairline-border text-foreground font-medium">
              <span>Sản phẩm HOT</span>
              <button
                type="button"
                onClick={() => updateParam('isHot', '')}
                className="w-7 h-7 inline-flex items-center justify-center rounded hover:bg-rose-500/10 text-slate-500 hover:text-rose-700 dark:text-zinc-400 dark:hover:text-rose-400 transition-colors"
                title="Xóa lọc sản phẩm HOT"
                aria-label="Xóa lọc sản phẩm HOT"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            </span>
          )}

          <button
            type="button"
            onClick={handleResetFilters}
            className="ml-auto min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-sans font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-500/10 inline-flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Xóa tất cả</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* SIDEBAR FILTER (Desktop static & Left-aligned Mobile Drawer) */}
        <aside
          id="catalog-filter-aside"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsMobileFilterOpen(false);
            }
          }}
          className={
            isMobileFilterOpen
              ? 'fixed inset-0 z-50 bg-black/60 flex justify-start lg:static lg:block lg:bg-transparent lg:z-auto'
              : 'hidden lg:block'
          }
        >
          <div
            ref={filterDrawerRef}
            tabIndex={isMobileFilterOpen ? -1 : undefined}
            role={isMobileFilterOpen ? 'dialog' : undefined}
            aria-modal={isMobileFilterOpen ? 'true' : undefined}
            aria-label={isMobileFilterOpen ? 'Bộ lọc sản phẩm' : undefined}
            className="w-[min(82vw,310px)] lg:w-full h-full lg:h-auto bg-surface-card border-r lg:border hairline-border lg:rounded-xl p-5 space-y-6 overflow-y-auto shadow-xl lg:shadow-sm"
          >
            {/* Header of Sidebar */}
            <div className="flex items-center justify-between pb-3 border-b hairline-border">
              <div className="flex items-center gap-2 font-sans font-bold text-sm text-foreground">
                <SlidersHorizontal className="w-4 h-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
                <span>Bộ lọc sản phẩm</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-sans font-semibold text-slate-600 dark:text-zinc-400 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-surface-elevated transition-colors inline-flex items-center gap-1"
                  title="Xóa bộ lọc"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Xóa</span>
                </button>
                {isMobileFilterOpen && (
                  <button
                    type="button"
                    onClick={() => setIsMobileFilterOpen(false)}
                    aria-label="Đóng bộ lọc"
                    className="lg:hidden w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-foreground dark:text-zinc-400 hover:bg-surface-elevated transition-colors"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* 1. Categories Filter */}
            <div className="space-y-2">
              <h3 className="text-xs font-sans font-semibold text-slate-700 dark:text-zinc-300">
                Danh mục sản phẩm
              </h3>
              <div className="space-y-1">
                {categories.map((c) => {
                  const isActive = categoryParam === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        updateParam('category', c.id);
                        setIsMobileFilterOpen(false);
                      }}
                      className={`w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-lg text-sm font-sans transition-colors ${
                        isActive
                          ? 'bg-sky-700 text-white dark:bg-sky-400 dark:text-slate-950 font-semibold shadow-sm'
                          : 'text-slate-700 dark:text-zinc-300 hover:bg-surface-elevated font-medium'
                      }`}
                    >
                      <span>{c.label}</span>
                      {c.count !== undefined && (
                        <span
                          className={`text-xs font-sans tabular-nums ${
                            isActive ? 'opacity-90' : 'text-muted-foreground'
                          }`}
                        >
                          ({c.count})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Price Filter Presets */}
            <div className="space-y-2">
              <h3 className="text-xs font-sans font-semibold text-slate-700 dark:text-zinc-300">
                Khoảng giá
              </h3>
              <div className="space-y-1">
                {[
                  { label: 'Tất cả giá', min: '', max: '' },
                  { label: 'Dưới 3.000.000đ', min: '0', max: '3000000' },
                  { label: '3.000.000đ - 6.000.000đ', min: '3000000', max: '6000000' },
                  { label: '6.000.000đ - 15.000.000đ', min: '6000000', max: '15000000' },
                  { label: 'Trên 15.000.000đ', min: '15000000', max: '' },
                ].map((range, idx) => {
                  const isSelected = minPriceParam === range.min && maxPriceParam === range.max;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        const params = new URLSearchParams(searchParams.toString());
                        if (range.min) params.set('minPrice', range.min);
                        else params.delete('minPrice');
                        if (range.max) params.set('maxPrice', range.max);
                        else params.delete('maxPrice');
                        params.set('page', '1');
                        router.push(`/products?${params.toString()}`);
                        setIsMobileFilterOpen(false);
                      }}
                      className={`w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-lg text-sm font-sans transition-colors ${
                        isSelected
                          ? 'bg-sky-700 text-white dark:bg-sky-400 dark:text-slate-950 font-semibold shadow-sm'
                          : 'text-slate-700 dark:text-zinc-300 hover:bg-surface-elevated font-medium'
                      }`}
                    >
                      <span className="tabular-nums">{range.label}</span>
                      {isSelected && (
                        <Check
                          className="w-4 h-4 text-white dark:text-slate-950 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Brands */}
            {availableBrands.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-sans font-semibold text-slate-700 dark:text-zinc-300">
                  Thương hiệu
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      updateParam('brand', '');
                      setIsMobileFilterOpen(false);
                    }}
                    className={`min-h-[40px] px-3 py-1.5 rounded-lg text-sm font-sans transition-colors border ${
                      !brandParam
                        ? 'bg-sky-700 text-white border-sky-700 dark:bg-sky-400 dark:text-slate-950 dark:border-sky-400 font-semibold shadow-sm'
                        : 'hairline-border text-slate-700 dark:text-zinc-300 hover:border-sky-600/50 dark:hover:border-sky-400/50 bg-surface-elevated font-medium'
                    }`}
                  >
                    Tất cả
                  </button>
                  {availableBrands.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => {
                        updateParam('brand', brandParam === b ? '' : b);
                        setIsMobileFilterOpen(false);
                      }}
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg text-sm font-sans transition-colors border ${
                        brandParam === b
                          ? 'bg-sky-700 text-white border-sky-700 dark:bg-sky-400 dark:text-slate-950 dark:border-sky-400 font-semibold shadow-sm'
                          : 'hairline-border text-slate-700 dark:text-zinc-300 hover:border-sky-600/50 dark:hover:border-sky-400/50 bg-surface-elevated font-medium'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 4. Context-aware Switch Type Filter (Keyboards) */}
            {showSwitchFilter && (
              <div className="space-y-2">
                <h3 className="text-xs font-sans font-semibold text-slate-700 dark:text-zinc-300">
                  Loại switch
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Tất cả', val: '' },
                    { label: 'Magnetic', val: 'Magnetic' },
                    { label: 'Linear', val: 'Linear' },
                    { label: 'Tactile', val: 'Tactile' },
                    { label: 'Optical', val: 'Optical' },
                  ].map((s) => (
                    <button
                      key={s.val}
                      type="button"
                      onClick={() => {
                        updateParam('switchType', s.val);
                        setIsMobileFilterOpen(false);
                      }}
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg text-sm font-sans transition-colors border ${
                        switchTypeParam === s.val
                          ? 'bg-sky-700 text-white border-sky-700 dark:bg-sky-400 dark:text-slate-950 dark:border-sky-400 font-semibold shadow-sm'
                          : 'hairline-border text-slate-700 dark:text-zinc-300 hover:border-sky-600/50 dark:hover:border-sky-400/50 bg-surface-elevated font-medium'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 5. Context-aware Refresh Rate Filter (Monitors) */}
            {showRefreshFilter && (
              <div className="space-y-2">
                <h3 className="text-xs font-sans font-semibold text-slate-700 dark:text-zinc-300">
                  Tần số quét
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {['', '240Hz', '165Hz', '144Hz'].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        updateParam('refreshRate', r);
                        setIsMobileFilterOpen(false);
                      }}
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg text-sm font-sans tabular-nums transition-colors border ${
                        refreshRateParam === r
                          ? 'bg-sky-700 text-white border-sky-700 dark:bg-sky-400 dark:text-slate-950 dark:border-sky-400 font-semibold shadow-sm'
                          : 'hairline-border text-slate-700 dark:text-zinc-300 hover:border-sky-600/50 dark:hover:border-sky-400/50 bg-surface-elevated font-medium'
                      }`}
                    >
                      {r || 'Tất cả'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 6. Connection Filter */}
            <div className="space-y-2">
              <h3 className="text-xs font-sans font-semibold text-slate-700 dark:text-zinc-300">
                Kiểu kết nối
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {['', 'Không dây', 'Có dây'].map((conn) => (
                  <button
                    key={conn}
                    type="button"
                    onClick={() => {
                      updateParam('connection', conn);
                      setIsMobileFilterOpen(false);
                    }}
                    className={`min-h-[40px] px-3 py-1.5 rounded-lg text-sm font-sans transition-colors border ${
                      connectionParam === conn
                        ? 'bg-sky-700 text-white border-sky-700 dark:bg-sky-400 dark:text-slate-950 dark:border-sky-400 font-semibold shadow-sm'
                        : 'hairline-border text-slate-700 dark:text-zinc-300 hover:border-sky-600/50 dark:hover:border-sky-400/50 bg-surface-elevated font-medium'
                    }`}
                  >
                    {conn || 'Tất cả'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* PRODUCTS GRID */}
        <div className="lg:col-span-3 space-y-6">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(6)].map((_, i) => (
                <div
                  key={i}
                  className="h-80 bg-surface-card border hairline-border rounded-xl motion-safe:animate-pulse"
                />
              ))}
            </div>
          ) : fetchError ? (
            <div className="py-14 text-center space-y-4 rounded-xl bg-surface-card border hairline-border p-8">
              <div className="w-12 h-12 rounded-xl bg-rose-500/10 border border-rose-500/20 mx-auto flex items-center justify-center text-rose-700 dark:text-rose-400">
                <AlertCircle className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-sans font-bold text-foreground">
                Không thể tải danh sách sản phẩm
              </h3>
              <p className="text-sm font-sans text-muted-foreground max-w-md mx-auto">
                {fetchError}
              </p>
              <button
                type="button"
                onClick={() => setReloadTick((n) => n + 1)}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 text-sm font-sans font-semibold shadow-sm transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Thử lại</span>
              </button>
            </div>
          ) : products.length === 0 ? (
            <div className="py-16 text-center space-y-4 rounded-xl bg-surface-card border hairline-border p-8">
              <div className="w-14 h-14 rounded-xl bg-surface-elevated border hairline-border mx-auto flex items-center justify-center text-muted-foreground">
                <Layers className="w-7 h-7" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-sans font-bold text-foreground">
                Không tìm thấy sản phẩm phù hợp
              </h3>
              <p className="text-sm font-sans text-muted-foreground max-w-sm mx-auto">
                Hãy thử điều chỉnh bộ lọc hoặc từ khóa tìm kiếm để tìm được sản phẩm mong muốn.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 text-sm font-sans font-semibold shadow-sm transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Đặt lại toàn bộ lọc</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          )}

          {/* Pagination */}
          {!loading && !fetchError && pagination.totalPages > 1 && (
            <nav aria-label="Phân trang sản phẩm" className="pt-6 flex items-center justify-center gap-2 flex-wrap">
              {[...Array(pagination.totalPages)].map((_, idx) => {
                const pageNum = idx + 1;
                const isActive = pageNum === pagination.page;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => updateParam('page', String(pageNum))}
                    aria-current={isActive ? 'page' : undefined}
                    aria-label={`Trang ${pageNum}`}
                    className={`min-w-[44px] h-11 px-3 rounded-lg text-sm font-sans font-semibold tabular-nums transition-colors border ${
                      isActive
                        ? 'bg-sky-700 text-white border-sky-700 dark:bg-sky-400 dark:text-slate-950 dark:border-sky-400 shadow-sm'
                        : 'bg-surface-card hairline-border text-foreground hover:bg-surface-elevated'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm font-sans text-muted-foreground">Đang tải sản phẩm...</div>}>
      <ProductsContent />
    </Suspense>
  );
}
