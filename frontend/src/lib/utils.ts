import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatVND(amount: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function formatDate(dateString: string | Date): string {
  if (!dateString) return '';
  const d = new Date(dateString);
  return d.toLocaleDateString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export const CATEGORIES_CONFIG = {
  monitor: {
    label: 'Màn hình máy tính',
    slug: 'monitor',
    icon: 'Monitor',
    desc: 'OLED 240Hz, Mini-LED, 2K-4K siêu tốc độ',
    image: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=600&q=80',
  },
  keyboard: {
    label: 'Bàn phím cơ',
    slug: 'keyboard',
    icon: 'Keyboard',
    desc: 'Custom nhôm CNC, Rapid Trigger Hall Effect',
    image: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80',
  },
  mouse: {
    label: 'Chuột gaming & văn phòng',
    slug: 'mouse',
    icon: 'Mouse',
    desc: 'Siêu nhẹ 31g-54g, cảm biến 35K DPI, 8000Hz',
    image: 'https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=600&q=80',
  },
  headphone: {
    label: 'Tai nghe cao cấp',
    slug: 'headphone',
    icon: 'Headphones',
    desc: 'Âm thanh vòm 360, Chống ồn chủ động ANC',
    image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80',
  },
};

export const ORDER_STATUS_MAP: Record<string, { label: string; color: string; step: number }> = {
  pending: { label: 'Chờ xác nhận', color: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/25', step: 1 },
  processing: { label: 'Đang xử lý', color: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25', step: 2 },
  shipping: { label: 'Đang giao hàng', color: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/25', step: 3 },
  delivered: { label: 'Đã giao hàng', color: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25', step: 4 },
  cancelled: { label: 'Đã hủy', color: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25', step: 0 },
};

export const PAYMENT_STATUS_MAP: Record<string, { label: string; color: string }> = {
  pending: { label: 'Chưa thanh toán', color: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/25' },
  paid: { label: 'Đã thanh toán', color: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25' },
  failed: { label: 'Thanh toán thất bại', color: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25' },
  refunded: { label: 'Đã hoàn tiền', color: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/25' },
};

export const DEFAULT_PRODUCT_IMAGE =
  'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=600&q=80';

/**
 * Normalizes product/banner image URLs (converts `uploads/...` -> `/uploads/...`,
 * validates http/https/local/data URIs, and falls back cleanly on empty/unsafe values).
 */
export function normalizeImageUrl(
  src?: string | null,
  fallback: string = DEFAULT_PRODUCT_IMAGE
): string {
  const trimmed = (src || '').trim();
  if (!trimmed) return fallback;
  if (/^uploads\/.+/i.test(trimmed)) {
    return `/${trimmed}`;
  }
  if (trimmed.startsWith('data:image/')) {
    return trimmed;
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

/**
 * Checks whether an image source is eligible for Next.js `/_next/image` optimization
 * (matching `frontend/next.config.mjs` `remotePatterns`).
 * Unconfigured remote domains, relative `/uploads/...` paths (served via Next rewrite),
 * and data URIs return `true` so `<Image unoptimized>` bypasses `/_next/image` 400 errors.
 */
export function shouldUnoptimizeImage(src: string): boolean {
  if (!src) return true;
  if (src.startsWith('/') || src.startsWith('data:')) return true;
  try {
    const url = new URL(src);
    if (
      url.protocol === 'https:' &&
      !url.port &&
      (url.hostname === 'images.unsplash.com' ||
        url.hostname === 'via.placeholder.com' ||
        url.hostname === 'api.techgear.vn')
    ) {
      return false;
    }
    if (
      url.protocol === 'http:' &&
      url.port === '5000' &&
      (url.hostname === 'localhost' || url.hostname === '127.0.0.1')
    ) {
      return false;
    }
    return true;
  } catch {
    return true;
  }
}
