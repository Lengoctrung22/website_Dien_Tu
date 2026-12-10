'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Zap,
  ArrowRight,
  Monitor,
  Keyboard,
  Mouse,
  Headphones,
  TrendingUp,
  Clock,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import HeroSlider from '@/components/HeroSlider';
import QuickFilterBar from '@/components/QuickFilterBar';
import ProductCard from '@/components/ProductCard';
import { fetchApi } from '@/lib/api';

export default function HomePage() {
  const [hotProducts, setHotProducts] = useState<any[]>([]);
  const [tabProducts, setTabProducts] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'newest' | 'best_seller'>('newest');
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [loadingHot, setLoadingHot] = useState(true);
  const [loadingTab, setLoadingTab] = useState(true);
  const [hotError, setHotError] = useState<string | null>(null);
  const [tabError, setTabError] = useState<string | null>(null);
  const [hotReloadTick, setHotReloadTick] = useState(0);
  const [tabReloadTick, setTabReloadTick] = useState(0);

  // Fetch Hot Products
  useEffect(() => {
    let active = true;
    async function loadHot() {
      setLoadingHot(true);
      setHotError(null);
      const res = await fetchApi('/products?isHot=true&sortBy=hot_order&limit=8');
      if (!active) return;
      if (res.success && res.data?.products) {
        setHotProducts(res.data.products);
      } else {
        setHotProducts([]);
        setHotError(res.message || 'Không thể tải danh sách sản phẩm nổi bật.');
      }
      setLoadingHot(false);
    }
    loadHot();
    return () => {
      active = false;
    };
  }, [hotReloadTick]);

  // Fetch New Arrivals or Best Sellers based on tab
  useEffect(() => {
    let active = true;
    async function loadTabProducts() {
      setLoadingTab(true);
      setTabError(null);
      const res = await fetchApi(`/products?sortBy=${activeTab}&limit=8`);
      if (!active) return;
      if (res.success && res.data?.products) {
        setTabProducts(res.data.products);
      } else {
        setTabProducts([]);
        setTabError(res.message || 'Không thể tải danh sách sản phẩm.');
      }
      setLoadingTab(false);
    }
    loadTabProducts();
    return () => {
      active = false;
    };
  }, [activeTab, tabReloadTick]);

  // Fetch filter metadata (categories count)
  useEffect(() => {
    let active = true;
    async function loadMeta() {
      const res = await fetchApi('/products/filters');
      if (active && res.success && res.data?.categoriesCount) {
        setCategoryCounts(res.data.categoriesCount);
      }
    }
    loadMeta();
    return () => {
      active = false;
    };
  }, []);

  const categories = [
    {
      id: 'monitor',
      name: 'Màn Hình Máy Tính',
      sub: 'OLED 240Hz, Mini-LED, 4K UHD',
      count: categoryCounts['monitor'] ?? 0,
      icon: Monitor,
      image: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=600&q=80',
    },
    {
      id: 'keyboard',
      name: 'Bàn Phím Cơ',
      sub: 'Rapid Trigger, Nhôm CNC, Custom',
      count: categoryCounts['keyboard'] ?? 0,
      icon: Keyboard,
      image: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80',
    },
    {
      id: 'mouse',
      name: 'Chuột Gaming & Esports',
      sub: 'Siêu nhẹ 31g-54g, 35K DPI, 8000Hz',
      count: categoryCounts['mouse'] ?? 0,
      icon: Mouse,
      image: 'https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=600&q=80',
    },
    {
      id: 'headphone',
      name: 'Tai Nghe Cao Cấp',
      sub: 'Chống ồn ANC, Pin 120H, Hi-Res',
      count: categoryCounts['headphone'] ?? 0,
      icon: Headphones,
      image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80',
    },
  ];

  return (
    <div className="space-y-12 sm:space-y-16 pb-16">
      {/* 1. Hero Carousel & Quick Search Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 space-y-6">
        <HeroSlider />
        <QuickFilterBar />
      </section>

      {/* 2. Featured Categories Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-sans font-bold text-foreground tracking-tight">
              Danh Mục Sản Phẩm Nổi Bật
            </h2>
            <p className="text-sm font-sans text-muted-foreground mt-1">
              Khám phá hệ sinh thái phụ kiện máy tính chuyên nghiệp được phân loại chi tiết
            </p>
          </div>
          <Link
            href="/products"
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg text-sm font-sans font-semibold text-sky-700 hover:text-sky-800 dark:text-sky-400 dark:hover:text-sky-300 transition-colors shrink-0"
          >
            <span>Xem tất cả</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {categories.map((cat) => {
            const Icon = cat.icon;
            return (
              <Link
                key={cat.id}
                href={`/products?category=${cat.id}`}
                className="group relative h-52 rounded-xl overflow-hidden bg-surface-card border hairline-border hover:border-sky-600/60 dark:hover:border-sky-400/60 shadow-sm hover:shadow-md transition-all duration-200 hover:-translate-y-1"
              >
                {/* Background Image */}
                <Image
                  src={cat.image}
                  alt={cat.name}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  className="object-cover object-center opacity-85 group-hover:opacity-95 group-hover:scale-105 transition-all duration-500"
                />

                {/* High-contrast text protection scrim */}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/15" />

                {/* Content */}
                <div className="absolute inset-0 p-5 flex flex-col justify-between z-10">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-lg bg-slate-900/85 border border-white/15 flex items-center justify-center text-sky-400 group-hover:bg-sky-400 group-hover:text-slate-950 transition-colors shadow-sm">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <span className="text-xs font-sans font-semibold px-2.5 py-1 rounded-md bg-slate-900/85 text-white border border-white/15 shadow-sm">
                      <span className="tabular-nums">{cat.count}</span> sản phẩm
                    </span>
                  </div>

                  <div>
                    <h3 className="font-sans font-bold text-base sm:text-lg text-white group-hover:text-sky-300 transition-colors tracking-tight">
                      {cat.name}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-200 font-sans line-clamp-1 mt-1">
                      {cat.sub}
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. Hot Products Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-xl bg-surface-card border hairline-border p-5 sm:p-8 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b hairline-border">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                <Zap className="w-5 h-5 fill-current" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-sans font-bold text-foreground tracking-tight">
                  Sản Phẩm HOT Bán Chạy Nhất
                </h2>
                <p className="text-sm font-sans text-muted-foreground mt-0.5">
                  Những mẫu thiết bị được người dùng và game thủ tin chọn nhiều nhất
                </p>
              </div>
            </div>

            <Link
              href="/products?isHot=true"
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg text-sm font-sans font-semibold bg-surface-elevated hover:bg-surface-subtle text-foreground border hairline-border transition-colors self-start sm:self-auto shrink-0"
            >
              <span>Xem tất cả HOT</span>
              <span className="tabular-nums text-muted-foreground">({hotProducts.length})</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>

          {loadingHot ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-72 bg-surface-elevated rounded-xl motion-safe:animate-pulse" />
              ))}
            </div>
          ) : hotError ? (
            <div className="py-10 px-4 text-center rounded-xl bg-surface-elevated/60 border hairline-border space-y-3">
              <div className="w-11 h-11 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 mx-auto flex items-center justify-center">
                <AlertCircle className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-sans font-medium text-foreground">{hotError}</p>
              <button
                type="button"
                onClick={() => setHotReloadTick((n) => n + 1)}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-sans font-semibold text-sm transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Thử lại</span>
              </button>
            </div>
          ) : hotProducts.length === 0 ? (
            <div className="py-10 px-4 text-center rounded-xl bg-surface-elevated/50 border hairline-border">
              <p className="text-sm font-sans text-muted-foreground">
                Hiện chưa có sản phẩm nổi bật nào.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {hotProducts.map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. Tab Section: New Arrivals / Best Sellers */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-sans font-bold text-foreground tracking-tight">
              Sản Phẩm Mới Về &amp; Bán Chạy
            </h2>
            <p className="text-sm font-sans text-muted-foreground mt-0.5">
              Cập nhật liên tục các mẫu gear mới nhất và các model thịnh hành nhất
            </p>
          </div>

          {/* Interactive Switcher Tabs */}
          <div
            role="tablist"
            aria-label="Lọc danh sách sản phẩm"
            className="inline-flex items-center p-1 rounded-xl bg-surface-card border hairline-border self-start sm:self-auto shadow-sm"
          >
            <button
              id="tab-newest"
              type="button"
              role="tab"
              aria-selected={activeTab === 'newest'}
              aria-controls="home-tab-panel"
              onClick={() => setActiveTab('newest')}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-sans font-semibold transition-colors ${
                activeTab === 'newest'
                  ? 'bg-sky-700 text-white dark:bg-sky-400 dark:text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-foreground'
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Hàng Mới Về</span>
            </button>

            <button
              id="tab-best-seller"
              type="button"
              role="tab"
              aria-selected={activeTab === 'best_seller'}
              aria-controls="home-tab-panel"
              onClick={() => setActiveTab('best_seller')}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-sans font-semibold transition-colors ${
                activeTab === 'best_seller'
                  ? 'bg-sky-700 text-white dark:bg-sky-400 dark:text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-foreground'
              }`}
            >
              <TrendingUp className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Bán Chạy Nhất</span>
            </button>
          </div>
        </div>

        <div
          id="home-tab-panel"
          role="tabpanel"
          aria-labelledby={activeTab === 'newest' ? 'tab-newest' : 'tab-best-seller'}
        >
          {loadingTab ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-72 bg-surface-elevated rounded-xl motion-safe:animate-pulse" />
              ))}
            </div>
          ) : tabError ? (
            <div className="py-10 px-4 text-center rounded-xl bg-surface-card border hairline-border space-y-3">
              <div className="w-11 h-11 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 mx-auto flex items-center justify-center">
                <AlertCircle className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-sans font-medium text-foreground">{tabError}</p>
              <button
                type="button"
                onClick={() => setTabReloadTick((n) => n + 1)}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-sans font-semibold text-sm transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Thử lại</span>
              </button>
            </div>
          ) : tabProducts.length === 0 ? (
            <div className="py-10 px-4 text-center rounded-xl bg-surface-card border hairline-border">
              <p className="text-sm font-sans text-muted-foreground">
                Không có sản phẩm nào trong mục này.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {tabProducts.map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Brand Partners Showcase */}
      <section className="border-t hairline-border py-10 sm:py-12 bg-surface-elevated/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-center text-sm font-sans font-semibold text-muted-foreground mb-6">
            Thương hiệu chính hãng tại TechGear Pro
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-6">
            {['ASUS ROG', 'LOGITECH G', 'RAZER', 'STEELSERIES', 'KEYCHRON', 'SAMSUNG', 'ZOWIE', 'CORSAIR'].map(
              (brand) => (
                <Link
                  key={brand}
                  href={`/products?brand=${encodeURIComponent(brand.split(' ')[0])}`}
                  className="inline-flex items-center justify-center min-h-[40px] px-3.5 py-2 rounded-lg font-sans font-bold text-sm text-slate-700 hover:text-sky-700 hover:bg-surface-card dark:text-zinc-300 dark:hover:text-sky-400 dark:hover:bg-surface-elevated transition-colors"
                >
                  {brand}
                </Link>
              )
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
