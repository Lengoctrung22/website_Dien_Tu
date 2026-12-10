'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { ShoppingCart, Check } from 'lucide-react';
import { formatVND } from '@/lib/utils';
import { useCartStore, CartProduct } from '@/store/cartStore';
import { useToast } from '@/components/ui/Toast';
import SafeImage from '@/components/ui/SafeImage';

interface ProductCardProps {
  product: {
    _id: string;
    name: string;
    slug: string;
    category: string;
    brand: string;
    price: number;
    discountPrice?: number;
    stock: number;
    soldCount?: number;
    isHot?: boolean;
    images: string[];
    specs?: Record<string, any>;
  };
}

export default function ProductCard({ product }: ProductCardProps) {
  const [added, setAdded] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const addItem = useCartStore((state) => state.addItem);
  const { toast } = useToast();

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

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
    ? Math.round(((product.price - product.discountPrice!) / product.price) * 100)
    : 0;

  const specChips = [
    product.specs?.refreshRate ? String(product.specs.refreshRate) : null,
    product.specs?.switch ? String(product.specs.switch).split('(')[0].trim() : null,
    product.specs?.weight ? String(product.specs.weight) : null,
    product.specs?.batteryLife ? String(product.specs.batteryLife) : null,
    product.specs?.anc ? 'Chống ồn ANC' : null,
  ]
    .filter((v): v is string => Boolean(v))
    .slice(0, 3);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const cartProd: CartProduct = {
      _id: product._id,
      name: product.name,
      slug: product.slug,
      category: product.category,
      brand: product.brand,
      price: product.price,
      discountPrice: product.discountPrice,
      stock: product.stock,
      images: product.images,
    };

    const res = addItem(cartProd, 1);
    if (res.success) {
      setAdded(true);
      toast.success(`Đã thêm "${product.name}" vào giỏ hàng`);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setAdded(false), 1500);
    } else {
      toast.error(res.message || 'Không thể thêm vào giỏ hàng');
    }
  };

  const imageSrc = product.images?.[0];

  return (
    <div className="group relative flex flex-col rounded-xl bg-surface-card border hairline-border hover:border-sky-600/50 dark:hover:border-sky-400/50 hover:shadow-md transition-all duration-200 overflow-hidden">
      {/* Top-Left Badges (max 2 solid high-contrast chips) */}
      {(hasDiscount || product.isHot) && (
        <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5 pointer-events-none">
          {hasDiscount && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-sans font-bold tabular-nums bg-rose-600 text-white shadow-sm">
              -{discountPercent}%
            </span>
          )}
          {product.isHot && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-sans font-semibold bg-amber-400 text-slate-950 shadow-sm">
              Bán chạy
            </span>
          )}
        </div>
      )}

      {/* Product Thumbnail */}
      <Link
        href={`/products/${product.slug}`}
        className="relative block w-full pt-[75%] overflow-hidden bg-surface-elevated/60 border-b hairline-border"
      >
        <SafeImage
          src={imageSrc}
          alt={product.name}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
          className="object-cover object-center group-hover:scale-105 transition-transform duration-300"
        />
      </Link>

      {/* Card Body */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <p className="text-xs font-sans font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-400 mb-1 truncate">
            {product.brand}
          </p>

          <Link href={`/products/${product.slug}`} className="block">
            <h3 className="font-sans font-semibold text-sm sm:text-base text-foreground group-hover:text-sky-700 dark:group-hover:text-sky-400 transition-colors line-clamp-2 leading-snug">
              {product.name}
            </h3>
          </Link>

          {specChips.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2.5">
              {specChips.map((chip) => (
                <span
                  key={chip}
                  className="text-xs font-sans font-medium px-2 py-0.5 rounded-md bg-surface-elevated text-slate-700 dark:text-zinc-300 border hairline-border"
                >
                  {chip}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3">
          {/* Stock status */}
          <div className="text-xs font-sans font-medium">
            {product.stock <= 0 ? (
              <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-400">
                <span
                  className="w-1.5 h-1.5 rounded-full bg-rose-600 dark:bg-rose-400 shrink-0"
                  aria-hidden="true"
                />
                Tạm hết hàng
              </span>
            ) : product.stock < 5 ? (
              <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                <span
                  className="w-1.5 h-1.5 rounded-full bg-amber-600 dark:bg-amber-400 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  Chỉ còn <span className="tabular-nums font-semibold">{product.stock}</span> sản phẩm
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <span
                  className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  Còn hàng (<span className="tabular-nums">{product.stock}</span>)
                </span>
              </span>
            )}
          </div>

          {/* Price & Add to Cart Action */}
          <div className="pt-2.5 border-t hairline-border flex items-end justify-between gap-2">
            <div>
              <div className="text-base sm:text-lg font-sans font-bold tabular-nums text-foreground">
                {formatVND(finalPrice)}
              </div>
              {hasDiscount && (
                <div className="text-xs font-sans font-medium tabular-nums text-slate-500 dark:text-zinc-400 line-through">
                  {formatVND(product.price)}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleAddToCart}
              disabled={product.stock <= 0}
              aria-label={
                product.stock <= 0
                  ? 'Sản phẩm đã hết hàng'
                  : added
                  ? 'Đã thêm vào giỏ hàng'
                  : `Thêm ${product.name} vào giỏ hàng`
              }
              title={product.stock <= 0 ? 'Tạm hết hàng' : 'Thêm vào giỏ hàng'}
              className={`min-w-[44px] min-h-[44px] px-3 py-2.5 rounded-lg inline-flex items-center justify-center transition-colors shrink-0 ${
                product.stock <= 0
                  ? 'bg-surface-elevated text-slate-400 dark:text-zinc-500 cursor-not-allowed border hairline-border'
                  : added
                  ? 'bg-emerald-700 text-white dark:bg-emerald-400 dark:text-slate-950 shadow-sm'
                  : 'bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 shadow-sm'
              }`}
            >
              {added ? (
                <Check className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
              ) : (
                <ShoppingCart className="w-5 h-5 stroke-[2]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
