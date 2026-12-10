'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import { ChevronLeft, ChevronRight, Zap, ArrowRight, Award } from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { getBannerTheme } from '@/lib/bannerThemes';
import SafeImage from '@/components/ui/SafeImage';
import {
  useBlendedProductImage,
  getProductBlendStyles,
  getScenicFeatherStyles,
  ImageBlendMode,
} from '@/lib/imageBlender';

export interface HeroSlideItem {
  _id?: string;
  id?: string | number;
  badge?: string;
  title: string;
  subtitle?: string;
  desc?: string;
  cta?: string;
  link?: string;
  tag?: string;
  image: string;
  imageFit?: 'contain' | 'cover';
  removeWhiteBg?: boolean;
  theme?: string;
  color?: string;
  showSecondaryBtn?: boolean;
  secondaryCta?: string;
  secondaryLink?: string;
}

export const FALLBACK_HERO_SLIDES: HeroSlideItem[] = [
  {
    id: 1,
    badge: 'SIÊU PHẨM MÀN HÌNH OLED 2026',
    title: 'ASUS ROG Swift OLED PG27AQDM',
    subtitle: 'Tần số quét 240Hz • Phản hồi 0.03ms • Tản nhiệt buồng hơi Custom',
    desc: 'Đột phá hiển thị với màu đen vô cực và tốc độ phản hồi cực hạn cho game thủ đỉnh cao.',
    cta: 'Khám Phá Ngay',
    link: '/products/asus-rog-swift-oled-pg27aqdm-27-2k-240hz',
    tag: 'Chính Hãng ROG',
    image: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=1400&q=80',
    imageFit: 'contain',
    removeWhiteBg: true,
    theme: 'blue',
    showSecondaryBtn: true,
    secondaryCta: 'Xem tất cả sản phẩm',
    secondaryLink: '/products',
  },
  {
    id: 2,
    badge: 'CÔNG NGHỆ RAPID TRIGGER MỚI NHẤT',
    title: 'Bàn Phím Cơ Hall Effect & Magnetic Switch',
    subtitle: 'Kích hoạt phím từ 0.1mm • Tần số quét tín hiệu 8000Hz • Vỏ nhôm CNC',
    desc: 'Triệt tiêu hoàn toàn delay gõ phím. Định hình lại trải nghiệm thi đấu Esports CS2 và Valorant.',
    cta: 'Xem Bộ Sưu Tập',
    link: '/products?category=keyboard',
    tag: 'Trending #1',
    image: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=1400&q=80',
    imageFit: 'contain',
    removeWhiteBg: false,
    theme: 'purple',
    showSecondaryBtn: true,
    secondaryCta: 'Xem tất cả sản phẩm',
    secondaryLink: '/products',
  },
  {
    id: 3,
    badge: 'CHUỘT THI ĐẤU SIÊU NHẸ 54G',
    title: 'Razer Viper V3 Pro & Logitech Superlight 2',
    subtitle: 'Cảm biến Focus Pro 35K DPI • 8000Hz HyperPolling không dây',
    desc: 'Chuẩn mực mới của dòng chuột thi đấu chuyên nghiệp. Cầm chắc, lia chuẩn xác đến từng pixel.',
    cta: 'Sở Hữu Ngay',
    link: '/products?category=mouse',
    tag: 'Esports Pro Choice',
    image: 'https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=1400&q=80',
    imageFit: 'contain',
    theme: 'cyan',
    showSecondaryBtn: true,
    secondaryCta: 'Xem tất cả sản phẩm',
    secondaryLink: '/products',
  },
];

function HeroProductShowcase({
  slide,
  displaySrc,
  blendMode,
  isPriority,
}: {
  slide: HeroSlideItem;
  displaySrc: string;
  blendMode: ImageBlendMode;
  isPriority: boolean;
}) {
  const isCutout = blendMode === 'cutout';
  const isSoftbox = blendMode === 'softbox';
  const imageStyle = isCutout
    ? undefined
    : isSoftbox
    ? getProductBlendStyles(true, 'softbox')
    : getScenicFeatherStyles();

  return (
    <>
      {/* Desktop/Tablet: clean product showcase aligned on the right */}
      <div className="hidden md:flex md:w-[58%] lg:w-[60%] h-full items-center justify-center p-4 lg:p-6 relative">
        <div className="relative w-full h-[300px] sm:h-[360px] md:h-[390px] lg:h-[420px] max-h-[88%] transition-transform duration-500 ease-out hover:scale-[1.02] flex items-center justify-center">
          <SafeImage
            src={displaySrc || slide.image}
            alt={slide.title}
            fill
            sizes="(max-width: 768px) 100vw, 60vw"
            priority={isPriority}
            unoptimized={true}
            className={`${
              !isCutout ? 'object-cover rounded-xl' : 'object-contain'
            } object-center transition-all duration-500 ${
              isCutout
                ? 'drop-shadow-[0_20px_36px_rgba(0,0,0,0.7)]'
                : 'drop-shadow-[0_14px_28px_rgba(0,0,0,0.55)]'
            }`}
            style={imageStyle}
          />
        </div>
      </div>

      {/* Mobile: normal flow above copy so it never overlaps text or CTAs */}
      <div className="md:hidden relative w-full h-[170px] sm:h-[200px] flex items-center justify-center shrink-0 pointer-events-none">
        <div className="relative w-full h-full">
          <SafeImage
            src={displaySrc || slide.image}
            alt={slide.title}
            fill
            sizes="(max-width: 768px) 90vw, 50vw"
            priority={isPriority}
            unoptimized={true}
            className={`${
              !isCutout ? 'object-cover rounded-xl' : 'object-contain'
            } object-center drop-shadow-[0_12px_24px_rgba(0,0,0,0.6)]`}
            style={imageStyle}
          />
        </div>
      </div>
    </>
  );
}

function HeroSlideCard({
  slide,
  index,
}: {
  slide: HeroSlideItem;
  index: number;
}) {
  const themeConfig = slide.theme ? getBannerTheme(slide.theme) : getBannerTheme('purple');
  const gradientClass = themeConfig
    ? themeConfig.gradient
    : slide.color || 'from-purple-600/80 via-indigo-950/70 to-transparent';
  const accentColor = themeConfig?.accentColor || '#a855f7';
  const isCover = slide.imageFit === 'cover';

  const { displaySrc, blendMode } = useBlendedProductImage(
    slide.image,
    Boolean(slide.removeWhiteBg)
  );

  const HeadingTag = index === 0 ? 'h1' : 'h2';

  return (
    <div className="relative flex-[0_0_100%] min-w-0 min-h-[470px] h-auto sm:min-h-[500px] md:h-[500px] bg-slate-950 overflow-hidden">
      {/* 1. Background Layer (cover image only when isCover is enabled) */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {isCover && (
          <SafeImage
            src={slide.image}
            alt={slide.title}
            fill
            sizes="(max-width: 1280px) 100vw, 1280px"
            priority={index === 0}
            className="object-cover object-center opacity-85"
          />
        )}

        {/* Restrained directional theme tint */}
        <div
          className="absolute inset-0 opacity-25"
          style={{
            background: `radial-gradient(ellipse 65% 80% at 72% 48%, ${accentColor}40 0%, transparent 72%)`,
          }}
        />
      </div>

      {/* 2. Dark text-protection scrim */}
      <div
        className={`hidden md:block absolute inset-0 pointer-events-none z-[1] ${
          isCover
            ? 'bg-gradient-to-r from-slate-950/95 via-slate-950/75 via-[42%] to-slate-950/20'
            : 'bg-gradient-to-r from-slate-950 via-slate-950/88 via-[36%] to-transparent to-[68%]'
        }`}
      />
      <div className="md:hidden absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/85 via-[55%] to-slate-950/30 pointer-events-none z-[1]" />

      {/* 3. Subtle theme accent gradient */}
      <div
        className={`absolute inset-y-0 left-0 w-full md:w-[55%] bg-gradient-to-r ${gradientClass} opacity-25 md:opacity-35 pointer-events-none z-[2]`}
      />

      {/* 4. Bottom vignette for dot indicator legibility */}
      <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent pointer-events-none z-[2]" />

      {/* 5. Content & Product Showcase Layout (pb-16 reserves space above pagination dots) */}
      <div className="relative h-full max-w-7xl mx-auto px-5 pt-6 pb-16 sm:px-14 md:px-16 lg:px-20 md:py-8 z-10 text-white flex items-center">
        <div
          className={`w-full h-full flex ${
            isCover
              ? 'flex-col justify-center'
              : 'flex-col-reverse md:flex-row items-center justify-between'
          } gap-4 md:gap-8`}
        >
          {/* Copy & Action Buttons */}
          <div
            className={`w-full ${
              isCover
                ? 'max-w-2xl'
                : 'md:w-[42%] lg:w-[40%] xl:w-[38%]'
            } flex flex-col justify-center py-1 md:py-4 space-y-3 z-10`}
          >
            {(slide.badge || slide.tag) && (
              <div className="flex items-center gap-2 flex-wrap">
                {slide.badge && (
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-sans font-semibold border ${
                      themeConfig
                        ? `${themeConfig.badgeBg} ${themeConfig.badgeText} ${themeConfig.badgeBorder}`
                        : 'bg-white/10 text-white border-white/20'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                    {slide.badge}
                  </span>
                )}
                {slide.tag && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-sans font-medium bg-white/10 text-slate-100 border border-white/20">
                    <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {slide.tag}
                  </span>
                )}
              </div>
            )}

            <HeadingTag className="text-xl sm:text-2xl lg:text-3xl xl:text-4xl font-sans font-bold tracking-tight leading-tight text-white">
              {slide.title}
            </HeadingTag>

            {slide.subtitle && (
              <p className="text-sm font-sans font-medium text-slate-200 line-clamp-2 md:line-clamp-1">
                {slide.subtitle}
              </p>
            )}

            {slide.desc && (
              <p className="text-sm font-sans text-slate-300 line-clamp-2 md:line-clamp-3 leading-relaxed">
                {slide.desc}
              </p>
            )}

            <div className="pt-1.5 flex items-center gap-3 flex-wrap">
              <Link
                href={(() => {
                  const raw = (slide.link || '').trim();
                  if ((raw.startsWith('/') && !raw.startsWith('//')) || /^https?:\/\//i.test(raw)) {
                    return raw;
                  }
                  return '/products';
                })()}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg font-sans font-semibold text-sm bg-sky-400 hover:bg-sky-300 text-slate-950 shadow-sm transition-colors"
              >
                <span>{slide.cta || 'Khám Phá Ngay'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>

              {slide.showSecondaryBtn !== false && (
                <Link
                  href={(() => {
                    const raw = (slide.secondaryLink || '').trim();
                    if ((raw.startsWith('/') && !raw.startsWith('//')) || /^https?:\/\//i.test(raw)) {
                      return raw;
                    }
                    return '/products';
                  })()}
                  className="min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-lg font-sans font-semibold text-sm bg-white/10 hover:bg-white/20 text-white border border-white/25 transition-colors"
                >
                  {slide.secondaryCta || 'Xem tất cả sản phẩm'}
                </Link>
              )}
            </div>
          </div>

          {/* Product Showcase for contain mode */}
          {!isCover && (
            <HeroProductShowcase
              slide={slide}
              displaySrc={displaySrc}
              blendMode={blendMode}
              isPriority={index === 0}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default function HeroSlider() {
  const [slides, setSlides] = useState<HeroSlideItem[]>(FALLBACK_HERO_SLIDES);
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Fetch active banners from API on mount
  useEffect(() => {
    let isMounted = true;
    async function loadBanners() {
      try {
        const res = await fetchApi<HeroSlideItem[]>('/banners');
        if (isMounted && res.success && Array.isArray(res.data) && res.data.length > 0) {
          setSlides(res.data);
        }
      } catch (err) {
        console.warn('[HeroSlider] Fallback to default slides:', err);
      }
    }
    loadBanners();
    return () => {
      isMounted = false;
    };
  }, []);

  const isSingleSlide = slides.length <= 1;

  const autoplay = useMemo(
    () => Autoplay({ delay: 5000, stopOnInteraction: false, stopOnMouseEnter: true }),
    []
  );

  const plugins = useMemo(() => (isSingleSlide ? [] : [autoplay]), [isSingleSlide, autoplay]);

  const [emblaRef, emblaApi] = useEmblaCarousel(
    { loop: !isSingleSlide, duration: 25 },
    plugins
  );

  const scrollPrev = useCallback(() => emblaApi && emblaApi.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi && emblaApi.scrollNext(), [emblaApi]);
  const scrollTo = useCallback((index: number) => emblaApi && emblaApi.scrollTo(index), [emblaApi]);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    emblaApi.on('select', onSelect);
    emblaApi.on('reInit', onSelect);
    return () => {
      emblaApi.off('select', onSelect);
      emblaApi.off('reInit', onSelect);
    };
  }, [emblaApi, onSelect]);

  // Dynamically re-initialize carousel when slides or single-slide state changes
  useEffect(() => {
    if (!emblaApi) return;
    emblaApi.reInit(
      { loop: !isSingleSlide, duration: 25 },
      isSingleSlide ? [] : [autoplay]
    );
  }, [emblaApi, slides, isSingleSlide, autoplay]);

  return (
    <div className="relative w-full overflow-hidden rounded-xl group border hairline-border shadow-md bg-slate-950">
      <div className="overflow-hidden" ref={emblaRef}>
        <div className="flex">
          {slides.map((slide, index) => {
            const slideKey = slide._id || slide.id || index;
            return <HeroSlideCard key={slideKey} slide={slide} index={index} />;
          })}
        </div>
      </div>

      {/* Navigation Arrows */}
      {!isSingleSlide && (
        <>
          <button
            type="button"
            onClick={scrollPrev}
            className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg bg-slate-900/85 hover:bg-slate-900 text-white items-center justify-center border border-white/20 transition-opacity opacity-85 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 z-20 shadow-md"
            aria-label="Banner trước"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={scrollNext}
            className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg bg-slate-900/85 hover:bg-slate-900 text-white items-center justify-center border border-white/20 transition-opacity opacity-85 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 z-20 shadow-md"
            aria-label="Banner tiếp theo"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </>
      )}

      {/* Clean Pagination Dots */}
      {!isSingleSlide && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 z-20">
          {slides.map((_, index) => {
            const isCurrent = selectedIndex === index;
            return (
              <button
                key={index}
                type="button"
                onClick={() => scrollTo(index)}
                className="p-2 flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                aria-label={`Chuyển đến slide ${index + 1}`}
                aria-current={isCurrent ? 'true' : undefined}
              >
                <span
                  className={`block h-2 rounded-full transition-all duration-300 ${
                    isCurrent
                      ? 'w-6 bg-sky-400'
                      : 'w-2 bg-white/45 hover:bg-white/75'
                  }`}
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
