'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ShoppingCart,
  Zap,
  Check,
  ShieldCheck,
  Truck,
  RotateCcw,
  Minus,
  Plus,
  ChevronRight,
  AlertCircle,
} from 'lucide-react';
import ProductCard from '@/components/ProductCard';
import { fetchApi } from '@/lib/api';
import { formatVND, CATEGORIES_CONFIG } from '@/lib/utils';
import { useCartStore } from '@/store/cartStore';
import { useToast } from '@/components/ui/Toast';
import SafeImage from '@/components/ui/SafeImage';

const SPEC_LABEL_MAP: Record<string, string> = {
  refreshRate: 'Tần số quét',
  resolution: 'Độ phân giải',
  panelType: 'Loại tấm nền',
  responseTime: 'Thời gian phản hồi',
  connection: 'Chuẩn kết nối',
  hdr: 'Công nghệ HDR',
  sync: 'Đồng bộ hình ảnh',
  switch: 'Loại Switch',
  layout: 'Layout phím',
  keycaps: 'Chất liệu Keycap',
  sensor: 'Cảm biến (Sensor)',
  dpi: 'Độ nhạy (DPI)',
  weight: 'Trọng lượng',
  batteryLife: 'Thời lượng pin',
  pollingRate: 'Tần số lấy mẫu',
  driver: 'Màng loa (Driver)',
  frequency: 'Dải tần số',
  impedance: 'Trở kháng',
  microphone: 'Microphone',
  anc: 'Chống ồn (ANC)',
  caseMaterial: 'Chất liệu vỏ',
};

export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params?.slug as string;
  const { toast } = useToast();

  const [product, setProduct] = useState<any>(null);
  const [related, setRelated] = useState<any[]>([]);
  const [selectedImage, setSelectedImage] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [added, setAdded] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const addedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const addItem = useCartStore((state) => state.addItem);

  useEffect(() => {
    return () => {
      if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadProduct() {
      if (!slug) return;
      setLoading(true);
      setFetchError(null);
      setErrorMessage(null);
      setAdded(false);
      setQuantity(1);
      setSelectedImage('');

      const res = await fetchApi(`/products/${slug}`);
      if (!active) return;

      if (res.success && res.data?.product) {
        setProduct(res.data.product);
        setRelated(res.data.related || []);
        setSelectedImage(res.data.product.images?.[0] || '');
      } else {
        setProduct(null);
        setRelated([]);
        const msg = res.message || 'Không thể tải thông tin sản phẩm.';
        const isNotFound = /404|không tìm thấy/i.test(msg);
        setFetchError(isNotFound ? null : msg);
      }
      setLoading(false);
    }
    loadProduct();
    return () => {
      active = false;
    };
  }, [slug, reloadTick]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="h-5 bg-surface-elevated rounded-md w-64 motion-safe:animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          <div className="lg:col-span-6 h-96 bg-surface-elevated rounded-xl motion-safe:animate-pulse" />
          <div className="lg:col-span-6 space-y-4">
            <div className="h-8 bg-surface-elevated rounded-md w-3/4 motion-safe:animate-pulse" />
            <div className="h-24 bg-surface-elevated rounded-xl motion-safe:animate-pulse" />
            <div className="h-12 bg-surface-elevated rounded-lg w-1/2 motion-safe:animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 mx-auto flex items-center justify-center">
          <AlertCircle className="w-6 h-6" aria-hidden="true" />
        </div>
        <h2 className="text-2xl font-sans font-bold text-foreground">
          Không thể tải thông tin sản phẩm
        </h2>
        <p className="text-sm font-sans text-muted-foreground">{fetchError}</p>
        <div className="flex items-center justify-center gap-3 pt-2 flex-wrap">
          <button
            type="button"
            onClick={() => setReloadTick((n) => n + 1)}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-sans font-semibold text-sm transition-colors"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
          <Link
            href="/products"
            className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-surface-elevated hover:bg-surface-subtle text-foreground border hairline-border font-sans font-semibold text-sm transition-colors"
          >
            Quay lại cửa hàng
          </Link>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="text-2xl font-sans font-bold text-foreground">
          Không tìm thấy sản phẩm
        </h2>
        <p className="text-sm font-sans text-muted-foreground">
          Sản phẩm này có thể đã ngừng kinh doanh hoặc đường dẫn không đúng.
        </p>
        <Link
          href="/products"
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 rounded-lg font-sans font-semibold text-sm transition-colors"
        >
          <span>Quay lại cửa hàng</span>
        </Link>
      </div>
    );
  }

  const categoryLabel =
    CATEGORIES_CONFIG[product.category as keyof typeof CATEGORIES_CONFIG]?.label ||
    product.category;

  const finalPrice =
    product.discountPrice && product.discountPrice > 0
      ? product.discountPrice
      : product.price;
  const hasDiscount = Boolean(
    product.discountPrice &&
      product.discountPrice > 0 &&
      product.discountPrice < product.price
  );
  const discountPercent = hasDiscount
    ? Math.round(((product.price - product.discountPrice) / product.price) * 100)
    : 0;

  const handleAddToCart = () => {
    const res = addItem(product, quantity);
    if (res.success) {
      setAdded(true);
      setErrorMessage(null);
      toast.success(`Đã thêm ${quantity} "${product.name}" vào giỏ hàng`);
      if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
      addedTimerRef.current = setTimeout(() => setAdded(false), 2000);
    } else {
      const msg = res.message || 'Không thể thêm vào giỏ hàng';
      setErrorMessage(msg);
      toast.error(msg);
    }
  };

  const handleBuyNow = () => {
    const res = addItem(product, quantity);
    if (res.success) {
      router.push('/checkout');
    } else {
      const msg = res.message || 'Không thể tiến hành mua ngay';
      setErrorMessage(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
      {/* Localized Semantic Breadcrumb */}
      <nav aria-label="Breadcrumb">
        <ol className="flex items-center gap-1.5 text-sm font-sans text-slate-600 dark:text-zinc-400 flex-wrap">
          <li>
            <Link
              href="/"
              className="hover:text-sky-700 dark:hover:text-sky-400 transition-colors"
            >
              Trang chủ
            </Link>
          </li>
          <li aria-hidden="true">
            <ChevronRight className="w-3.5 h-3.5" />
          </li>
          <li>
            <Link
              href={`/products?category=${product.category}`}
              className="hover:text-sky-700 dark:hover:text-sky-400 transition-colors"
            >
              {categoryLabel}
            </Link>
          </li>
          <li aria-hidden="true">
            <ChevronRight className="w-3.5 h-3.5" />
          </li>
          <li
            className="text-foreground font-semibold truncate max-w-xs sm:max-w-md"
            aria-current="page"
          >
            {product.name}
          </li>
        </ol>
      </nav>

      {/* Main Showcase Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Left: Gallery (6 cols) */}
        <div className="lg:col-span-6 space-y-4">
          <div className="relative w-full pt-[85%] rounded-xl overflow-hidden border hairline-border bg-surface-card shadow-sm">
            <SafeImage
              src={selectedImage || product.images?.[0]}
              fallbackSrc="https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=800&q=80"
              alt={product.name}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              priority
              className="object-cover object-center"
            />
            {product.isHot && (
              <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-sans font-semibold bg-amber-400 text-slate-950 shadow-sm">
                <Zap className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                Sản phẩm nổi bật
              </span>
            )}
          </div>

          {/* Thumbnails */}
          {product.images?.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-2">
              {product.images.map((img: string, index: number) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => setSelectedImage(img)}
                  aria-label={`Xem ảnh ${index + 1}`}
                  aria-pressed={selectedImage === img}
                  className={`relative w-20 h-20 rounded-xl overflow-hidden flex-shrink-0 border hairline-border transition-all ${
                    selectedImage === img
                      ? 'ring-2 ring-sky-700 dark:ring-sky-400 shadow-sm'
                      : 'opacity-75 hover:opacity-100 hover:border-sky-600/50 dark:hover:border-sky-400/50'
                  }`}
                >
                  <SafeImage
                    src={img}
                    alt={`${product.name} - ảnh ${index + 1}`}
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Info & Purchase Action (6 cols) */}
        <div className="lg:col-span-6 space-y-6 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="px-2.5 py-1 rounded-md text-xs font-sans font-semibold uppercase tracking-wide bg-surface-elevated text-sky-700 dark:text-sky-400 border hairline-border">
                {product.brand}
              </span>
              <span className="text-xs font-sans text-muted-foreground">
                Mã sản phẩm: <code className="font-mono text-foreground">{product.slug}</code>
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-sans font-bold text-foreground leading-tight">
              {product.name}
            </h1>

            {/* Price Box */}
            <div className="p-4 rounded-xl bg-surface-card border hairline-border flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-2xl sm:text-3xl font-sans tabular-nums font-bold text-foreground">
                  {formatVND(finalPrice)}
                </div>
                {hasDiscount && (
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-sm font-sans text-slate-500 dark:text-zinc-400 line-through font-medium tabular-nums">
                      {formatVND(product.price)}
                    </span>
                    <span className="text-xs font-sans font-bold text-rose-700 dark:text-rose-400 tabular-nums">
                      (-{discountPercent}%)
                    </span>
                  </div>
                )}
              </div>
              <div className="text-left sm:text-right text-xs font-sans space-y-0.5">
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  Đã bao gồm VAT
                </span>
                <span className="text-muted-foreground block">
                  Miễn phí giao hàng đơn từ 1 triệu
                </span>
              </div>
            </div>

            {/* Stock status */}
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-sm font-sans font-semibold text-foreground">
                Tình trạng kho:
              </span>
              {product.stock <= 0 ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-sm font-sans font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/25">
                  <span
                    className="w-2 h-2 rounded-full bg-rose-600 dark:bg-rose-400 shrink-0"
                    aria-hidden="true"
                  />
                  Hết hàng
                </span>
              ) : product.stock < 5 ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-sm font-sans font-semibold tabular-nums bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/25">
                  <span
                    className="w-2 h-2 rounded-full bg-amber-600 dark:bg-amber-400 shrink-0"
                    aria-hidden="true"
                  />
                  Sắp hết hàng (còn {product.stock} sản phẩm)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-sm font-sans font-semibold tabular-nums bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25">
                  <span
                    className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-400 shrink-0"
                    aria-hidden="true"
                  />
                  Còn hàng ({product.stock} sản phẩm)
                </span>
              )}
            </div>

            {/* Quantity Stepper */}
            {product.stock > 0 && (
              <div className="flex items-center gap-4 pt-1">
                <span className="text-sm font-sans font-semibold text-foreground">
                  Số lượng:
                </span>
                <div className="flex items-center rounded-lg border hairline-border bg-surface-elevated overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    disabled={quantity <= 1}
                    aria-label="Giảm số lượng"
                    className="w-11 h-11 flex items-center justify-center text-slate-700 dark:text-zinc-300 hover:text-foreground hover:bg-surface-subtle disabled:opacity-35 transition-colors"
                  >
                    <Minus className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <span className="w-12 text-center text-sm font-sans font-semibold tabular-nums text-foreground">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity(Math.min(product.stock, quantity + 1))}
                    disabled={quantity >= product.stock}
                    aria-label="Tăng số lượng"
                    className="w-11 h-11 flex items-center justify-center text-slate-700 dark:text-zinc-300 hover:text-foreground hover:bg-surface-subtle disabled:opacity-35 transition-colors"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {errorMessage && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/25 text-sm font-sans font-medium text-rose-700 dark:text-rose-400 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Primary & Secondary CTA Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={product.stock <= 0}
                className={`min-h-[44px] py-3 px-6 rounded-lg font-sans font-semibold text-sm flex items-center justify-center gap-2 border transition-colors ${
                  product.stock <= 0
                    ? 'opacity-50 cursor-not-allowed hairline-border bg-surface-elevated text-muted-foreground'
                    : added
                    ? 'bg-emerald-700 text-white border-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:border-emerald-500'
                    : 'bg-surface-elevated hover:bg-surface-subtle text-foreground hairline-border hover:border-sky-600/50 dark:hover:border-sky-400/50 shadow-sm'
                }`}
              >
                {added ? (
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <ShoppingCart className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>{added ? 'Đã thêm vào giỏ!' : 'Thêm Vào Giỏ'}</span>
              </button>

              <button
                type="button"
                onClick={handleBuyNow}
                disabled={product.stock <= 0}
                className="min-h-[44px] py-3 px-6 rounded-lg font-sans font-semibold text-sm flex items-center justify-center gap-2 bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Zap className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
                <span>Mua Ngay</span>
              </button>
            </div>
          </div>

          {/* Guarantee Badges */}
          <div className="grid grid-cols-3 gap-3 p-4 rounded-xl bg-surface-card border hairline-border text-center text-xs sm:text-sm font-sans font-medium text-slate-700 dark:text-zinc-300">
            <div className="flex flex-col items-center gap-1.5">
              <ShieldCheck className="w-5 h-5 text-sky-700 dark:text-sky-400" aria-hidden="true" />
              <span>Bảo hành 24 tháng</span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <Truck className="w-5 h-5 text-sky-700 dark:text-sky-400" aria-hidden="true" />
              <span>Giao hỏa tốc 2h</span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <RotateCcw className="w-5 h-5 text-sky-700 dark:text-sky-400" aria-hidden="true" />
              <span>Đổi mới 7 ngày</span>
            </div>
          </div>
        </div>
      </div>

      {/* Description & Technical Specs Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-6 border-t hairline-border">
        {/* Left: Detailed Description (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-lg sm:text-xl font-sans font-bold text-foreground">
            Mô tả chi tiết
          </h2>
          <div className="prose dark:prose-invert max-w-none text-sm font-sans text-slate-700 dark:text-zinc-300 leading-relaxed space-y-3">
            <p>{product.description}</p>
            <p>
              Tất cả các dòng thiết bị phân phối tại TechGear Pro đều là sản phẩm chính hãng 100%, được kiểm tra kỹ lưỡng trước khi xuất kho giao tới tay khách hàng.
            </p>
          </div>
        </div>

        {/* Right: Specs Table (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <h2 className="text-lg sm:text-xl font-sans font-bold text-foreground">
            Thông số kỹ thuật
          </h2>
          <div className="rounded-xl border hairline-border overflow-hidden divide-y hairline-border bg-surface-card shadow-sm">
            <div className="flex py-3 px-4 text-sm font-sans bg-surface-elevated/50">
              <span className="w-2/5 text-muted-foreground font-medium">Thương hiệu</span>
              <span className="w-3/5 text-foreground font-semibold">{product.brand}</span>
            </div>
            <div className="flex py-3 px-4 text-sm font-sans">
              <span className="w-2/5 text-muted-foreground font-medium">Danh mục</span>
              <span className="w-3/5 text-foreground font-medium">{categoryLabel}</span>
            </div>

            {product.specs &&
              Object.entries(product.specs).map(([key, val], idx) => (
                <div
                  key={key}
                  className={`flex py-3 px-4 text-sm font-sans ${
                    idx % 2 === 0 ? 'bg-surface-elevated/50' : ''
                  }`}
                >
                  <span className="w-2/5 text-muted-foreground font-medium">
                    {SPEC_LABEL_MAP[key] || key.replace(/([A-Z])/g, ' $1')}
                  </span>
                  <span className="w-3/5 text-foreground tabular-nums font-medium">
                    {String(val)}
                  </span>
                </div>
              ))}
          </div>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <div className="space-y-6 pt-8 border-t hairline-border">
          <h2 className="text-xl font-sans font-bold text-foreground">
            Sản phẩm tương tự
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
            {related.map((p) => (
              <ProductCard key={p._id} product={p} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
