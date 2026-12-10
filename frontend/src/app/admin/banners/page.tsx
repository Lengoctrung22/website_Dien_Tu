'use client';

import React, { useState, useEffect, useCallback, useId, useRef } from 'react';
import Image from 'next/image';
import {
  Sliders,
  Plus,
  ArrowUp,
  ArrowDown,
  Edit2,
  Trash2,
  Check,
  X,
  AlertCircle,
  Search,
  Eye,
  Zap,
  Award,
  ArrowRight,
  RefreshCw,
  Loader2,
  CheckCircle2,
  Package,
  Layers,
  Maximize2,
  Monitor,
  Smartphone,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { CATEGORIES_CONFIG, DEFAULT_PRODUCT_IMAGE } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import AccessDenied from '@/components/admin/AccessDenied';
import { SingleImageUpload } from '@/components/admin/ImageUpload';
import SafeImage from '@/components/ui/SafeImage';
import { useToast } from '@/components/ui/Toast';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import {
  BANNER_THEMES,
  BANNER_THEME_KEYS,
  BannerThemeKey,
  getBannerTheme,
} from '@/lib/bannerThemes';
import {
  useBlendedProductImage,
  getProductBlendStyles,
  getScenicFeatherStyles,
  isValidImageSrc,
  normalizeImageSrc,
  resolveSafeImageSrc,
} from '@/lib/imageBlender';

interface BannerItem {
  _id: string;
  title: string;
  subtitle: string;
  desc: string;
  badge: string;
  tag: string;
  image: string;
  imageFit?: 'contain' | 'cover';
  removeWhiteBg?: boolean;
  theme: BannerThemeKey;
  cta: string;
  link: string;
  showSecondaryBtn: boolean;
  secondaryCta: string;
  secondaryLink: string;
  productId?: { _id: string; name?: string } | string | null;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface ProductOption {
  _id: string;
  name: string;
  slug: string;
  brand: string;
  category: string;
  price: number;
  discountPrice?: number;
  images: string[];
  specs?: Record<string, unknown>;
  description?: string;
}

const QUICK_LINK_PRESETS = [
  { label: 'Tất cả sản phẩm', path: '/products' },
  { label: 'Màn hình', path: '/products?category=monitor' },
  { label: 'Bàn phím', path: '/products?category=keyboard' },
  { label: 'Chuột gaming', path: '/products?category=mouse' },
  { label: 'Tai nghe', path: '/products?category=headphone' },
  { label: 'Đang HOT', path: '/products?isHot=true' },
];

function normalizeCtaLink(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '/products';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('//') || /^[a-zA-Z][a-zA-Z0-9+.-]*:/i.test(trimmed)) {
    return '/products';
  }
  if (trimmed.startsWith('/')) return trimmed;
  return `/${trimmed}`;
}

function suggestThemeForProduct(prod: ProductOption): BannerThemeKey {
  const b = (prod.brand || '').toLowerCase();
  const c = (prod.category || '').toLowerCase();
  if (b.includes('razer')) return 'emerald';
  if (b.includes('rog') || b.includes('asus')) return 'blue';
  if (b.includes('zowie') || b.includes('hyperx')) return 'rose';
  if (b.includes('logitech') || b.includes('pulsar')) return 'cyan';
  if (c === 'keyboard') return 'purple';
  if (c === 'mouse') return 'cyan';
  if (c === 'headphone') return 'amber';
  if (c === 'monitor') return 'blue';
  return 'purple';
}

function BannerCardThumbnail({ banner }: { banner: BannerItem }) {
  const themeData = getBannerTheme(banner.theme);
  const isCover = banner.imageFit === 'cover';
  const safeBannerSrc = resolveSafeImageSrc(banner.image, DEFAULT_PRODUCT_IMAGE);
  const { displaySrc, blendMode } = useBlendedProductImage(
    safeBannerSrc,
    Boolean(banner.removeWhiteBg)
  );

  const imageStyle = isCover
    ? undefined
    : blendMode === 'cutout'
    ? undefined
    : blendMode === 'softbox'
    ? getProductBlendStyles(true, 'softbox')
    : getScenicFeatherStyles();

  return (
    <div className="relative w-full md:w-48 h-28 rounded-xl overflow-hidden hairline-border flex-shrink-0 bg-slate-950 shadow-md isolate">
      {/* Restrained Theme Tint */}
      <div
        className="absolute inset-0 opacity-25 pointer-events-none"
        style={{
          background: `radial-gradient(ellipse 65% 80% at 72% 48%, ${themeData.accentColor}40 0%, transparent 72%)`,
        }}
      />
      <div
        className={`absolute inset-0 bg-gradient-to-r ${themeData.gradient} opacity-35 pointer-events-none`}
      />

      {/* Image */}
      <div className="relative w-full h-full flex items-center justify-center">
        <SafeImage
          src={displaySrc || safeBannerSrc}
          fallbackSrc={DEFAULT_PRODUCT_IMAGE}
          alt={banner.title}
          fill
          sizes="(max-width: 768px) 100vw, 192px"
          className={
            isCover
              ? 'object-cover'
              : blendMode !== 'cutout'
              ? 'object-cover rounded-lg'
              : 'object-contain p-2 drop-shadow-[0_10px_20px_rgba(0,0,0,0.7)]'
          }
          style={imageStyle}
        />
      </div>

      <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-slate-950/90 to-transparent pointer-events-none" />
      <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded text-[10px] font-sans font-semibold bg-black/75 text-white backdrop-blur-sm border border-white/15">
        {themeData.label}
      </span>
      <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded text-[10px] font-sans font-semibold bg-black/75 text-sky-300 backdrop-blur-sm border border-white/15">
        {isCover
          ? 'Tràn khung 21:9'
          : blendMode === 'cutout'
          ? 'Tách nền'
          : 'Mềm viền'}
      </span>
    </div>
  );
}

export default function AdminBannersPage() {
  const { hasPermission, isAdmin } = useAuthStore();
  const { toast } = useToast();
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Delete ConfirmDialog state
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState<BannerItem | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [previewCollapsed, setPreviewCollapsed] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [desc, setDesc] = useState('');
  const [badge, setBadge] = useState('');
  const [tag, setTag] = useState('');
  const [image, setImage] = useState('');
  const [imageFit, setImageFit] = useState<'contain' | 'cover'>('contain');
  const [removeWhiteBg, setRemoveWhiteBg] = useState(true);
  const [theme, setTheme] = useState<BannerThemeKey>('purple');
  const [cta, setCta] = useState('Khám phá ngay');
  const [link, setLink] = useState('/products');
  const [showSecondaryBtn, setShowSecondaryBtn] = useState(true);
  const [secondaryCta, setSecondaryCta] = useState('Xem tất cả sản phẩm');
  const [secondaryLink, setSecondaryLink] = useState('/products');
  const [productId, setProductId] = useState<string | null>(null);
  const [selectedProductInfo, setSelectedProductInfo] = useState<ProductOption | null>(null);
  const [makePrimary, setMakePrimary] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [imageUploading, setImageUploading] = useState(false);

  const normalizedPreviewImage = normalizeImageSrc(image);
  const validPreviewImage = isValidImageSrc(normalizedPreviewImage) ? normalizedPreviewImage : '';

  // Live preview blended image hook (wired directly into the 21:9 & Mobile Live Preview)
  const {
    displaySrc: previewDisplaySrc,
    blendMode: previewBlendMode,
    isProcessing: previewIsProcessing,
  } = useBlendedProductImage(validPreviewImage, removeWhiteBg);

  // Product Picker state
  const pickerContainerRef = useRef<HTMLDivElement>(null);
  const bannerModalRef = useRef<HTMLDivElement>(null);
  const [productSearch, setProductSearch] = useState('');
  const [productResults, setProductResults] = useState<ProductOption[]>([]);
  const [defaultProducts, setDefaultProducts] = useState<ProductOption[]>([]);
  const [searchingProducts, setSearchingProducts] = useState(false);
  const [showProductDropdown, setShowProductDropdown] = useState(false);

  // Accessible IDs
  const modalTitleId = useId();
  const productSearchId = useId();
  const titleId = useId();
  const badgeId = useId();
  const tagId = useId();
  const subtitleId = useId();
  const descId = useId();
  const ctaId = useId();
  const linkId = useId();
  const showSecondaryId = useId();
  const secondaryCtaId = useId();
  const secondaryLinkId = useId();
  const makePrimaryId = useId();
  const isActiveId = useId();

  // Load banners
  const loadBanners = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetchApi<BannerItem[]>('/banners/admin');
      if (res.success && res.data) {
        setBanners(res.data);
      } else {
        setLoadError(res.message || 'Không thể tải danh sách banner');
      }
    } catch {
      setLoadError('Lỗi kết nối khi tải danh sách banner');
    } finally {
      setLoading(false);
    }
  }, []);

  // Load banners on mount
  useEffect(() => {
    let ignore = false;
    const init = async () => {
      if (isAdmin() || hasPermission('products')) {
        try {
          const res = await fetchApi<BannerItem[]>('/banners/admin');
          if (!ignore) {
            if (res.success && res.data) {
              setBanners(res.data);
              setLoadError(null);
            } else {
              setLoadError(res.message || 'Không thể tải danh sách banner');
            }
          }
        } catch {
          if (!ignore) {
            setLoadError('Lỗi kết nối khi tải danh sách banner');
          }
        } finally {
          if (!ignore) {
            setLoading(false);
          }
        }
      }
    };
    void init();
    return () => {
      ignore = true;
    };
  }, [isAdmin, hasPermission]);

  // Preload initial featured (isHot=true) products when modal opens for instant Quick Product Picker suggestions
  useEffect(() => {
    if (!modalOpen || defaultProducts.length > 0) return;
    let ignore = false;
    const loadInitialProducts = async () => {
      setSearchingProducts(true);
      try {
        const hotRes = await fetchApi<{ products: ProductOption[] }>(
          '/products?isHot=true&sortBy=hot_order&limit=8'
        );
        const list: ProductOption[] =
          hotRes.success && Array.isArray(hotRes.data?.products) ? [...hotRes.data.products] : [];

        if (list.length < 8) {
          const fallbackRes = await fetchApi<{ products: ProductOption[] }>(
            '/products?limit=8&sortBy=hot_order'
          );
          if (fallbackRes.success && Array.isArray(fallbackRes.data?.products)) {
            const seen = new Set(list.map((p) => p._id));
            for (const p of fallbackRes.data.products) {
              if (!seen.has(p._id)) {
                list.push(p);
                seen.add(p._id);
                if (list.length >= 8) break;
              }
            }
          }
        }

        if (!ignore) {
          setDefaultProducts(list);
        }
      } catch {
        // ignore
      } finally {
        if (!ignore) setSearchingProducts(false);
      }
    };
    void loadInitialProducts();
    return () => {
      ignore = true;
    };
  }, [modalOpen, defaultProducts.length]);

  // Focus trap, Escape key & body scroll lock
  useFocusTrap({
    active: modalOpen,
    containerRef: bannerModalRef,
    canEscape: !modalLoading && !imageUploading && !deleteTarget,
    onEscape: () => setModalOpen(false),
  });

  // Product Search Debounce
  useEffect(() => {
    const query = productSearch.trim();
    if (!query) {
      return;
    }

    let ignore = false;

    const timer = setTimeout(async () => {
      setSearchingProducts(true);
      try {
        const res = await fetchApi<{ products: ProductOption[] }>(
          `/products?search=${encodeURIComponent(query)}&limit=8`
        );
        if (ignore) return;
        if (res.success && res.data?.products) {
          setProductResults(res.data.products);
        } else {
          setProductResults([]);
        }
      } catch {
        if (!ignore) setProductResults([]);
      } finally {
        if (!ignore) setSearchingProducts(false);
      }
    }, 300);

    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [productSearch]);

  // Open Create Modal
  const handleOpenCreate = () => {
    setEditingBanner(null);
    setModalError(null);
    setPreviewDevice('desktop');
    setPreviewCollapsed(typeof window !== 'undefined' && window.innerWidth < 1024);
    setTitle('');
    setSubtitle('');
    setDesc('');
    setBadge('SẢN PHẨM MỚI RA MẮT');
    setTag('Chính hãng');
    setImage('');
    setImageFit('contain');
    setRemoveWhiteBg(true);
    setTheme('purple');
    setCta('Khám phá ngay');
    setLink('/products');
    setShowSecondaryBtn(true);
    setSecondaryCta('Xem tất cả sản phẩm');
    setSecondaryLink('/products');
    setProductId(null);
    setSelectedProductInfo(null);
    setMakePrimary(false);
    setIsActive(true);
    setProductSearch('');
    setProductResults([]);
    setSearchingProducts(false);
    setShowProductDropdown(false);
    setModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (banner: BannerItem) => {
    setEditingBanner(banner);
    setModalError(null);
    setPreviewDevice('desktop');
    setPreviewCollapsed(typeof window !== 'undefined' && window.innerWidth < 1024);
    setTitle(banner.title);
    setSubtitle(banner.subtitle || '');
    setDesc(banner.desc || '');
    setBadge(banner.badge || '');
    setTag(banner.tag || '');
    setImage(banner.image);
    setImageFit(banner.imageFit === 'cover' ? 'cover' : 'contain');
    setRemoveWhiteBg(Boolean(banner.removeWhiteBg));
    setTheme(banner.theme || 'purple');
    setCta(banner.cta || 'Khám phá ngay');
    setLink(banner.link || '/products');
    setShowSecondaryBtn(banner.showSecondaryBtn !== false);
    setSecondaryCta(banner.secondaryCta || 'Xem tất cả sản phẩm');
    setSecondaryLink(banner.secondaryLink || '/products');
    const resolvedProductId =
      typeof banner.productId === 'object' && banner.productId !== null
        ? banner.productId._id
        : banner.productId || null;
    setProductId(resolvedProductId);
    setSelectedProductInfo(
      banner.productId && typeof banner.productId === 'object'
        ? (banner.productId as unknown as ProductOption)
        : null
    );
    setMakePrimary(banners.length > 0 && banners[0]._id === banner._id);
    setIsActive(banner.isActive);
    setProductSearch('');
    setProductResults([]);
    setSearchingProducts(false);
    setShowProductDropdown(false);
    setModalOpen(true);
  };

  // When a product is selected from the quick pick
  const handleSelectProduct = (prod: ProductOption) => {
    setModalError(null);
    setSelectedProductInfo(prod);
    setProductId(prod._id);
    setTitle(prod.name);

    // Extract specs across all hardware categories
    if (prod.specs && typeof prod.specs === 'object') {
      const priorityKeys = [
        'refreshRate',
        'resolution',
        'panelType',
        'screen',
        'hdr',
        'switch',
        'layout',
        'sensor',
        'dpi',
        'pollingRate',
        'drivers',
        'anc',
        'battery',
        'mic',
        'responseTime',
        'connection',
        'weight',
        'features',
      ];
      const specList: string[] = [];
      for (const k of priorityKeys) {
        const val = prod.specs[k];
        if (val && typeof val === 'string' && !specList.includes(val.trim())) {
          specList.push(val.trim());
        }
      }
      if (specList.length < 3) {
        for (const val of Object.values(prod.specs)) {
          if (val && (typeof val === 'string' || typeof val === 'number')) {
            const str = String(val).trim();
            if (str && !specList.includes(str)) {
              specList.push(str);
            }
          }
        }
      }

      if (specList.length > 0) {
        setSubtitle(specList.slice(0, 3).join(' • '));
      } else {
        setSubtitle(prod.brand ? `Thương hiệu cao cấp ${prod.brand}` : '');
      }
    } else {
      setSubtitle(prod.brand ? `Thương hiệu cao cấp ${prod.brand}` : '');
    }

    if (prod.description) {
      setDesc(prod.description.slice(0, 140) + (prod.description.length > 140 ? '...' : ''));
    } else {
      setDesc('');
    }

    if (prod.images && prod.images.length > 0) {
      setImage(prod.images[0]);
    } else {
      setImage('');
    }
    setImageFit('contain');
    setRemoveWhiteBg(true);
    setTheme(suggestThemeForProduct(prod));

    setLink(`/products/${prod.slug}`);
    setCta('Xem chi tiết');
    setTag(prod.brand || 'Chính hãng');

    if (prod.discountPrice && prod.discountPrice > 0 && prod.discountPrice < prod.price) {
      const discountPct = Math.round(((prod.price - prod.discountPrice) / prod.price) * 100);
      setBadge(discountPct >= 5 ? `ƯU ĐÃI GIẢM ${discountPct}% • CHÍNH HÃNG` : 'SIÊU PHẨM MỚI 2026');
    } else {
      setBadge('SIÊU PHẨM MỚI 2026');
    }

    const categoryLinks: Record<string, { cta: string; link: string }> = {
      monitor: { cta: 'Xem tất cả màn hình', link: '/products?category=monitor' },
      keyboard: { cta: 'Xem tất cả bàn phím', link: '/products?category=keyboard' },
      mouse: { cta: 'Xem tất cả chuột gaming', link: '/products?category=mouse' },
      headphone: { cta: 'Xem tất cả tai nghe', link: '/products?category=headphone' },
    };
    const catKey = (prod.category || '').toLowerCase();
    if (categoryLinks[catKey]) {
      setSecondaryCta(categoryLinks[catKey].cta);
      setSecondaryLink(categoryLinks[catKey].link);
    } else {
      setSecondaryCta('Xem tất cả sản phẩm');
      setSecondaryLink(prod.category ? `/products?category=${prod.category}` : '/products');
    }

    setShowProductDropdown(false);
    setSearchingProducts(false);
    setProductSearch('');
  };

  // Submit Form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    if (!title.trim()) {
      setModalError('Vui lòng nhập tiêu đề chính cho slide banner.');
      return;
    }

    const normalizedImg = normalizeImageSrc(image);
    if (!normalizedImg) {
      setModalError('Vui lòng chọn sản phẩm hoặc tải lên hình ảnh cho slide banner.');
      return;
    }
    if (!isValidImageSrc(normalizedImg)) {
      setModalError(
        'Đường dẫn hình ảnh không hợp lệ (chỉ chấp nhận http://, https:// hoặc đường dẫn nội bộ /uploads/...).'
      );
      return;
    }
    if (normalizedImg !== image) {
      setImage(normalizedImg);
    }

    const normalizedPrimaryLink = normalizeCtaLink(link);
    const normalizedSecondaryLink = normalizeCtaLink(secondaryLink);
    setLink(normalizedPrimaryLink);
    setSecondaryLink(normalizedSecondaryLink);

    setModalLoading(true);
    try {
      const payload = {
        title: title.trim(),
        subtitle: subtitle.trim(),
        desc: desc.trim(),
        badge: badge.trim(),
        tag: tag.trim(),
        image: normalizedImg,
        imageFit,
        removeWhiteBg,
        theme,
        cta: cta.trim() || 'Khám phá ngay',
        link: normalizedPrimaryLink,
        showSecondaryBtn,
        secondaryCta: secondaryCta.trim() || 'Xem tất cả sản phẩm',
        secondaryLink: normalizedSecondaryLink,
        productId: productId || null,
        makePrimary,
        isActive,
      };

      const res = editingBanner
        ? await fetchApi(`/banners/${editingBanner._id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await fetchApi('/banners', {
            method: 'POST',
            body: JSON.stringify(payload),
          });

      if (res.success) {
        toast.success(
          editingBanner ? 'Cập nhật banner thành công' : 'Tạo banner mới thành công'
        );
        setModalOpen(false);
        await loadBanners();
      } else {
        setModalError(res.message || 'Lưu banner thất bại. Vui lòng kiểm tra lại dữ liệu.');
      }
    } catch {
      setModalError('Đã có lỗi kết nối xảy ra khi lưu banner.');
    } finally {
      setModalLoading(false);
    }
  };

  // Delete Banner (confirmed via ConfirmDialog)
  const confirmDeleteBanner = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await fetchApi(`/banners/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      if (res.success) {
        toast.success(`Đã xóa banner "${deleteTarget.title}"`);
        setDeleteTarget(null);
        await loadBanners();
      } else {
        toast.error(res.message || 'Xóa banner thất bại');
      }
    } catch {
      toast.error('Lỗi khi xóa banner');
    } finally {
      setIsDeleting(false);
    }
  };

  // Move Up / Down
  const handleMove = async (bannerId: string, direction: 'up' | 'down') => {
    try {
      const res = await fetchApi('/banners/reorder', {
        method: 'PATCH',
        body: JSON.stringify({ bannerId, direction }),
      });
      if (res.success) {
        toast.success(`Đã di chuyển banner ${direction === 'up' ? 'lên' : 'xuống'}`);
        await loadBanners();
      } else {
        toast.error(res.message || 'Không thể đổi thứ tự');
      }
    } catch {
      toast.error('Lỗi khi hoán đổi vị trí slide');
    }
  };

  // Make Primary Hero
  const handleMakePrimary = async (bannerId: string, bannerTitle: string) => {
    try {
      const res = await fetchApi('/banners/reorder', {
        method: 'PATCH',
        body: JSON.stringify({ bannerId, action: 'make_primary' }),
      });
      if (res.success) {
        toast.success(`Đã đưa banner "${bannerTitle}" lên làm slide đầu tiên (#1)`);
        await loadBanners();
      } else {
        toast.error(res.message || 'Không thể đưa lên đầu');
      }
    } catch {
      toast.error('Lỗi khi cập nhật vị trí');
    }
  };

  // Toggle Active Status
  const handleToggleActive = async (banner: BannerItem) => {
    try {
      const res = await fetchApi(`/banners/${banner._id}`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !banner.isActive }),
      });
      if (res.success) {
        toast.success(
          banner.isActive ? 'Đã tạm ẩn banner trên trang chủ' : 'Đã bật hiển thị banner'
        );
        await loadBanners();
      } else {
        toast.error(res.message || 'Không thể thay đổi trạng thái banner');
      }
    } catch {
      toast.error('Lỗi khi thay đổi trạng thái');
    }
  };

  // Quick Toggle Background Harmony (removeWhiteBg) directly from Banner List
  const handleQuickToggleBlend = async (banner: BannerItem) => {
    try {
      const nextVal = !banner.removeWhiteBg;
      const nextFit = nextVal ? 'contain' : banner.imageFit || 'contain';
      const res = await fetchApi(`/banners/${banner._id}`, {
        method: 'PUT',
        body: JSON.stringify({ removeWhiteBg: nextVal, imageFit: nextFit }),
      });
      if (res.success) {
        toast.success(
          nextVal
            ? `Đã bật tách nền cho "${banner.title}"`
            : `Đã chuyển sang chế độ làm mềm viền cho "${banner.title}"`
        );
        await loadBanners();
      } else {
        toast.error(res.message || 'Không thể cập nhật chế độ tách nền');
      }
    } catch {
      toast.error('Lỗi khi cập nhật chế độ hòa nền');
    }
  };

  if (!isAdmin() && !hasPermission('products')) {
    return (
      <AccessDenied
        requiredPermission="products"
        customMessage="Bạn không có quyền quản lý Banner & Slideshow (yêu cầu quyền sản phẩm)."
      />
    );
  }

  const activeThemeConfig = getBannerTheme(theme);
  const isPreviewCover = imageFit === 'cover';

  const previewImageStyle = isPreviewCover
    ? undefined
    : previewBlendMode === 'cutout'
    ? undefined
    : previewBlendMode === 'softbox'
    ? getProductBlendStyles(true, 'softbox')
    : getScenicFeatherStyles();

  const displayedProducts = productSearch.trim() ? productResults : defaultProducts;
  const isEditingFirstBanner = Boolean(
    editingBanner && banners.length > 0 && banners[0]._id === editingBanner._id
  );

  const getCategoryLabel = (categoryKey: string) =>
    CATEGORIES_CONFIG[categoryKey as keyof typeof CATEGORIES_CONFIG]?.label || categoryKey;

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b hairline-border">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
            <Sliders className="w-6 h-6 text-sky-700 dark:text-sky-400 flex-shrink-0" aria-hidden="true" />
            <span>Quản lý Banner &amp; Slideshow trang chủ</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400 mt-1">
            Tùy chỉnh slide trang chủ, tự động tách nền ảnh sản phẩm và xem trước trực tiếp.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto flex-wrap">
          <button
            type="button"
            onClick={loadBanners}
            disabled={loading}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-sans font-semibold bg-surface-elevated hover:bg-surface-subtle text-slate-800 dark:text-zinc-200 border hairline-border surface-bevel transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
            title="Làm mới danh sách"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Làm mới</span>
          </button>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-sans font-semibold bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Thêm banner mới</span>
          </button>
        </div>
      </div>

      {/* Inline Load Error Alert (only for initial/refresh loadBanners failure) */}
      {loadError && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-400 text-sm font-medium"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadBanners}
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold self-start sm:self-auto transition-colors"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* 2. Stats Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="p-4 rounded-xl bg-surface-card border hairline-border surface-bevel">
          <span className="text-xs font-sans font-semibold text-slate-600 dark:text-zinc-400">
            Tổng số slide
          </span>
          <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums mt-1">
            {banners.length}{' '}
            <span className="text-sm font-sans font-normal text-slate-600 dark:text-zinc-400">
              slide
            </span>
          </p>
        </div>

        <div className="p-4 rounded-xl bg-surface-card border hairline-border surface-bevel">
          <span className="text-xs font-sans font-semibold text-slate-600 dark:text-zinc-400">
            Đang hoạt động
          </span>
          <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums mt-1">
            {banners.filter((b) => b.isActive).length}{' '}
            <span className="text-sm font-sans font-normal text-slate-600 dark:text-zinc-400">
              đang hiển thị
            </span>
          </p>
        </div>

        <div className="p-4 rounded-xl bg-surface-card border hairline-border surface-bevel">
          <span className="text-xs font-sans font-semibold text-slate-600 dark:text-zinc-400">
            Slide đầu tiên (#1)
          </span>
          <p className="text-sm font-bold text-slate-900 dark:text-white truncate mt-2 font-sans">
            {banners.length > 0 ? banners[0].title : 'Chưa có banner nào'}
          </p>
        </div>
      </div>

      {/* 3. Banners List */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
          <h2 className="text-sm font-sans font-bold text-slate-800 dark:text-zinc-200">
            Danh sách slideshow (<span className="font-mono tabular-nums">{banners.length}</span>)
          </h2>
          <span className="text-xs font-sans text-slate-600 dark:text-zinc-400">
            Slide ở trên cùng (#1) sẽ xuất hiện đầu tiên khi khách hàng vào website.
          </span>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 bg-surface-card border hairline-border rounded-xl space-y-3">
            <Loader2 className="w-8 h-8 text-sky-700 dark:text-sky-400 animate-spin" aria-hidden="true" />
            <p className="text-sm font-sans text-slate-600 dark:text-zinc-400">
              Đang đồng bộ danh sách banner...
            </p>
          </div>
        ) : banners.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 bg-surface-card border hairline-border rounded-xl space-y-3 text-center p-6">
            <div className="w-12 h-12 rounded-xl bg-surface-elevated flex items-center justify-center text-slate-600 dark:text-zinc-400 border hairline-border">
              <Sliders className="w-6 h-6" aria-hidden="true" />
            </div>
            <p className="text-base font-bold text-slate-900 dark:text-white">
              Chưa có banner nào trong hệ thống
            </p>
            <p className="text-sm text-slate-600 dark:text-zinc-400 max-w-sm">
              Tạo banner đầu tiên để hiển thị trên slideshow trang chủ.
            </p>
            <button
              type="button"
              onClick={handleOpenCreate}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-sans font-semibold bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Thêm slide đầu tiên</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {banners.map((banner, index) => {
              const isFirst = index === 0;
              const isLast = index === banners.length - 1;

              return (
                <div
                  key={banner._id}
                  className={`p-4 rounded-xl bg-surface-card border hairline-border surface-bevel transition-all flex flex-col md:flex-row md:items-center gap-4 ${
                    !banner.isActive ? 'opacity-70 bg-surface-subtle/20' : ''
                  }`}
                >
                  {/* Order Badge + Reorder controls */}
                  <div className="flex items-center md:flex-col gap-2 justify-between md:justify-center flex-shrink-0">
                    <div
                      className={`inline-flex items-center justify-center font-sans font-bold text-xs px-2.5 py-1 rounded-lg border ${
                        isFirst
                          ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30'
                          : 'bg-surface-elevated text-slate-700 dark:text-zinc-300 hairline-border font-mono tabular-nums'
                      }`}
                    >
                      {isFirst ? '#1 Chính' : `#${index + 1}`}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleMove(banner._id, 'up')}
                        disabled={isFirst}
                        aria-label={`Di chuyển banner "${banner.title}" lên`}
                        className="w-10 h-10 rounded-lg bg-surface-elevated hover:bg-surface-subtle disabled:opacity-35 disabled:pointer-events-none hairline-border flex items-center justify-center text-slate-700 dark:text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                        title="Di chuyển lên trên"
                      >
                        <ArrowUp className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMove(banner._id, 'down')}
                        disabled={isLast}
                        aria-label={`Di chuyển banner "${banner.title}" xuống`}
                        className="w-10 h-10 rounded-lg bg-surface-elevated hover:bg-surface-subtle disabled:opacity-35 disabled:pointer-events-none hairline-border flex items-center justify-center text-slate-700 dark:text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                        title="Di chuyển xuống dưới"
                      >
                        <ArrowDown className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Harmonized Thumbnail */}
                  <BannerCardThumbnail banner={banner} />

                  {/* Info */}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      {banner.badge && (
                        <span className="px-2 py-0.5 rounded-md text-xs font-sans font-semibold bg-surface-elevated text-slate-700 dark:text-zinc-300 hairline-border">
                          {banner.badge}
                        </span>
                      )}
                      {banner.tag && (
                        <span className="px-2 py-0.5 rounded-md text-xs font-sans font-semibold bg-surface-elevated text-slate-700 dark:text-zinc-300 hairline-border">
                          {banner.tag}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-md text-xs font-sans font-semibold border ${
                          banner.isActive
                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25'
                            : 'bg-slate-500/10 text-slate-600 dark:text-zinc-400 border-slate-500/20'
                        }`}
                      >
                        {banner.isActive ? 'Đang hiển thị' : 'Đã ẩn'}
                      </span>
                    </div>

                    <h3 className="font-bold text-base text-slate-900 dark:text-white truncate">
                      {banner.title}
                    </h3>

                    {banner.subtitle && (
                      <p className="text-sm font-sans text-slate-600 dark:text-zinc-400 truncate">
                        {banner.subtitle}
                      </p>
                    )}

                    <div className="flex items-center gap-3 pt-0.5 text-xs text-slate-600 dark:text-zinc-400 flex-wrap">
                      <span className="truncate">
                        Liên kết:{' '}
                        <span className="font-mono text-slate-800 dark:text-zinc-200">
                          {banner.link}
                        </span>
                      </span>
                      {banner.productId && (
                        <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-400 font-semibold">
                          <Package className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            Sản phẩm:{' '}
                            {typeof banner.productId === 'object' && banner.productId?.name
                              ? banner.productId.name
                              : 'Đã liên kết'}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 flex-wrap justify-start sm:justify-end pt-3 md:pt-0 border-t md:border-t-0 hairline-border">
                    <button
                      type="button"
                      onClick={() => handleQuickToggleBlend(banner)}
                      className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-sans font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 ${
                        banner.removeWhiteBg
                          ? 'bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-600/30 dark:border-sky-400/30 hover:bg-sky-500/25'
                          : 'bg-surface-elevated text-slate-700 dark:text-zinc-300 hairline-border hover:text-sky-700 dark:hover:text-sky-400'
                      }`}
                      title="Bấm để bật hoặc tắt chế độ tách nền tự động"
                    >
                      <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{banner.removeWhiteBg ? 'Tách nền: Bật' : 'Tách nền: Tắt'}</span>
                    </button>

                    {!isFirst && (
                      <button
                        type="button"
                        onClick={() => handleMakePrimary(banner._id, banner.title)}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-sans font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                        title="Đưa lên vị trí số 1 ngay lập tức"
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Đưa lên đầu</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleToggleActive(banner)}
                      className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-sans font-semibold transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 ${
                        banner.isActive
                          ? 'bg-surface-elevated hover:bg-surface-subtle text-slate-700 dark:text-zinc-200 hairline-border'
                          : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                      }`}
                    >
                      {banner.isActive ? 'Tạm ẩn' : 'Bật hiển thị'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenEdit(banner)}
                      aria-label={`Chỉnh sửa banner "${banner.title}"`}
                      className="w-10 h-10 inline-flex items-center justify-center rounded-lg bg-surface-elevated hover:bg-surface-subtle text-slate-700 dark:text-zinc-200 hairline-border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                      title="Chỉnh sửa slide"
                    >
                      <Edit2 className="w-4 h-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ id: banner._id, title: banner.title })}
                      aria-label={`Xóa banner "${banner.title}"`}
                      className="w-10 h-10 inline-flex items-center justify-center rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-400 border border-rose-500/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                      title="Xóa slide"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* =========================================================================
       * 4. CREATE / EDIT MODAL (xl:grid-cols-12 split + < xl unified scroll)
       * ========================================================================= */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4"
          role="presentation"
        >
          <div
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm"
            aria-hidden="true"
            onClick={() => {
              if (!modalLoading && !imageUploading) setModalOpen(false);
            }}
          />
          <div
            ref={bannerModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={modalTitleId}
            onMouseDown={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-4xl xl:max-w-7xl bg-surface-card border hairline-border surface-bevel rounded-xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b hairline-border bg-surface-elevated/40 flex-shrink-0 gap-3">
              <div className="min-w-0">
                <h2
                  id={modalTitleId}
                  className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2"
                >
                  <Sliders className="w-5 h-5 text-sky-700 dark:text-sky-400 flex-shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {editingBanner ? 'Chỉnh sửa slide banner' : 'Thêm slide banner mới'}
                  </span>
                </h2>
                <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5 truncate">
                  {editingBanner
                    ? 'Tùy chỉnh nội dung, màu nền và xem trước trực tiếp'
                    : 'Thiết kế slide giới thiệu sản phẩm với tự động tách nền'}
                </p>
              </div>

              <button
                type="button"
                disabled={modalLoading || imageUploading}
                onClick={() => setModalOpen(false)}
                aria-label="Đóng hộp thoại"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-surface-elevated transition-colors disabled:opacity-40 flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                title="Đóng (Esc)"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Modal Form Body */}
            <form noValidate onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
              <div className="flex-1 min-h-0 flex flex-col xl:grid xl:grid-cols-12 overflow-y-auto xl:overflow-hidden">
                {/* =================================================================
                 * LIVE PREVIEW COLUMN (xl:col-span-5 sticky right; < xl collapsible in scroll flow)
                 * ================================================================= */}
                <div className="xl:col-span-5 xl:order-2 xl:border-l xl:border-b-0 border-b hairline-border bg-surface-elevated/30 p-4 sm:p-5 xl:overflow-y-auto space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Eye className="w-4 h-4 text-sky-700 dark:text-sky-400 flex-shrink-0" aria-hidden="true" />
                      <span className="text-xs font-sans font-bold uppercase tracking-wide text-slate-800 dark:text-zinc-200">
                        Xem trước trực tiếp
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-xs font-sans font-semibold bg-surface-elevated text-slate-700 dark:text-zinc-300 hairline-border">
                        {activeThemeConfig.label}
                      </span>
                      {previewIsProcessing && (
                        <span className="inline-flex items-center gap-1 text-xs font-sans text-sky-700 dark:text-sky-400">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          Đang xử lý ảnh...
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Device Switcher: Desktop 21:9 vs Mobile */}
                      <div className="inline-flex items-center p-1 rounded-lg bg-surface-elevated border hairline-border text-xs font-sans">
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewDevice('desktop');
                            setPreviewCollapsed(false);
                          }}
                          className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 ${
                            previewDevice === 'desktop'
                              ? 'bg-surface-card text-slate-950 dark:text-white font-semibold shadow-sm hairline-border'
                              : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Desktop 21:9</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewDevice('mobile');
                            setPreviewCollapsed(false);
                          }}
                          className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 ${
                            previewDevice === 'mobile'
                              ? 'bg-surface-card text-slate-950 dark:text-white font-semibold shadow-sm hairline-border'
                              : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Mobile</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setPreviewCollapsed((prev) => !prev)}
                        className="xl:hidden min-h-[40px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-sans font-semibold bg-surface-elevated hover:bg-surface-subtle text-slate-700 dark:text-zinc-200 border hairline-border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                        title={
                          previewCollapsed
                            ? 'Mở rộng khung xem trước'
                            : 'Thu gọn khung xem trước để mở rộng vùng nhập liệu'
                        }
                      >
                        {previewCollapsed ? (
                          <>
                            <ChevronDown className="w-4 h-4" aria-hidden="true" />
                            <span>Mở xem trước</span>
                          </>
                        ) : (
                          <>
                            <ChevronUp className="w-4 h-4" aria-hidden="true" />
                            <span>Thu gọn</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className={previewCollapsed ? 'hidden xl:block' : 'block'}>
                    {previewDevice === 'desktop' ? (
                      /* DESKTOP 21:9 PREVIEW (SYNCHRONIZED WITH HEROSLIDER) */
                      <div className="relative w-full h-[185px] sm:h-[220px] xl:h-auto xl:aspect-[21/9] xl:min-h-[195px] xl:max-h-[260px] rounded-xl overflow-hidden border hairline-border surface-bevel shadow-xl bg-slate-950 group">
                        {/* 1. Background Layer (cover image only when isPreviewCover is enabled) */}
                        <div className="absolute inset-0 overflow-hidden pointer-events-none">
                          {isPreviewCover && validPreviewImage && (
                            <Image
                              src={validPreviewImage}
                              alt={title || 'Xem trước banner'}
                              fill
                              className="object-cover object-center opacity-85"
                              unoptimized
                            />
                          )}

                          <div
                            className="absolute inset-0 opacity-25 transition-all duration-300"
                            style={{
                              background: `radial-gradient(ellipse 65% 80% at 72% 48%, ${activeThemeConfig.accentColor}40 0%, transparent 72%)`,
                            }}
                          />
                        </div>

                        {/* 2. Dark text-protection scrim */}
                        <div
                          className={`absolute inset-0 pointer-events-none z-[1] ${
                            isPreviewCover
                              ? 'bg-gradient-to-r from-slate-950/95 via-slate-950/75 via-[42%] to-slate-950/20'
                              : 'bg-gradient-to-r from-slate-950 via-slate-950/88 via-[36%] to-transparent to-[68%]'
                          }`}
                        />

                        {/* 3. Subtle theme accent gradient */}
                        <div
                          className={`absolute inset-y-0 left-0 w-full sm:w-[55%] bg-gradient-to-r ${activeThemeConfig.gradient} opacity-35 pointer-events-none z-[2] transition-all duration-300`}
                        />

                        {/* Content Overlay */}
                        <div className="relative h-full max-w-5xl mx-auto px-4 sm:px-6 flex items-center justify-between z-10 text-white">
                          <div className="w-full h-full flex items-center justify-between gap-3">
                            {/* Left: Text */}
                            <div
                              className={`w-full ${
                                isPreviewCover ? 'max-w-md' : 'w-[46%] sm:w-[44%]'
                              } space-y-1 py-2 z-10`}
                            >
                              <div className="flex items-center gap-1 flex-wrap">
                                {badge && (
                                  <span
                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8px] sm:text-[9px] font-sans font-bold tracking-wide uppercase border ${activeThemeConfig.badgeBg} ${activeThemeConfig.badgeText} ${activeThemeConfig.badgeBorder}`}
                                  >
                                    <Zap className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                                    <span className="truncate max-w-[140px]">{badge}</span>
                                  </span>
                                )}
                                {tag && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8px] sm:text-[9px] font-sans font-semibold bg-white/10 text-slate-100 border border-white/20">
                                    <Award className="w-2.5 h-2.5" aria-hidden="true" />
                                    <span className="truncate max-w-[90px]">{tag}</span>
                                  </span>
                                )}
                              </div>

                              <h3 className="text-xs sm:text-base xl:text-sm 2xl:text-base font-bold tracking-tight leading-tight text-white line-clamp-2">
                                {title || 'Tiêu đề sản phẩm hoặc ưu đãi nổi bật'}
                              </h3>

                              {subtitle ? (
                                <p className="text-[10px] font-medium text-slate-200 line-clamp-1">
                                  {subtitle}
                                </p>
                              ) : (
                                <p className="text-[10px] text-slate-400 italic line-clamp-1">
                                  Phụ đề thông số kỹ thuật sẽ hiển thị tại đây...
                                </p>
                              )}

                              {desc && (
                                <p className="text-[9px] text-slate-300 line-clamp-2 hidden sm:block">
                                  {desc}
                                </p>
                              )}

                              <div className="pt-1 flex items-center gap-1.5 flex-wrap">
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold text-[10px] bg-sky-400 text-slate-950 shadow-sm">
                                  <span>{cta || 'Khám phá ngay'}</span>
                                  <ArrowRight className="w-2.5 h-2.5" aria-hidden="true" />
                                </span>

                                {showSecondaryBtn && (
                                  <span className="inline-flex items-center px-2 py-1 rounded-md font-semibold text-[10px] bg-white/10 text-white border border-white/25 truncate max-w-[125px]">
                                    {secondaryCta || 'Xem tất cả sản phẩm'}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Right: Harmonized Product Showcase */}
                            {!isPreviewCover ? (
                              <div className="w-[54%] sm:w-[56%] h-full flex items-center justify-center p-2 sm:p-3 relative">
                                {validPreviewImage ? (
                                  <div className="relative w-full h-[88%] max-h-[190px] flex items-center justify-center">
                                    <Image
                                      src={previewDisplaySrc || validPreviewImage}
                                      alt={title || 'Xem trước sản phẩm'}
                                      fill
                                      className={`${
                                        previewBlendMode !== 'cutout'
                                          ? 'object-cover rounded-xl'
                                          : 'object-contain'
                                      } object-center transition-all duration-300 ${
                                        previewBlendMode === 'cutout'
                                          ? 'drop-shadow-[0_20px_36px_rgba(0,0,0,0.7)]'
                                          : 'drop-shadow-[0_14px_28px_rgba(0,0,0,0.55)]'
                                      }`}
                                      style={previewImageStyle}
                                      unoptimized
                                    />
                                  </div>
                                ) : (
                                  <div className="relative z-10 w-full max-w-[260px] h-[130px] sm:h-[145px] rounded-xl border border-dashed border-white/20 bg-white/[0.03] flex flex-col items-center justify-center text-center p-3">
                                    <Sliders className="w-5 h-5 text-sky-400/80 mb-1" aria-hidden="true" />
                                    <p className="text-[11px] font-sans font-semibold text-slate-200">
                                      Vùng hiển thị ảnh sản phẩm
                                    </p>
                                    <p className="text-[10px] font-sans text-slate-400 mt-0.5">
                                      Chọn sản phẩm hoặc tải ảnh lên
                                    </p>
                                  </div>
                                )}
                              </div>
                            ) : (
                              !validPreviewImage && (
                                <div className="hidden sm:flex items-center justify-center px-3 py-2.5 rounded-xl border border-dashed border-white/20 bg-black/40 text-right">
                                  <span className="text-[11px] font-sans text-slate-300">
                                    Chế độ tràn khung 21:9 — Hãy tải ảnh nền
                                  </span>
                                </div>
                              )
                            )}
                          </div>
                        </div>

                        <span className="absolute bottom-2 right-2 text-[9px] font-sans font-semibold px-2 py-0.5 rounded bg-black/75 text-sky-300 backdrop-blur-sm border border-white/10 z-20">
                          {activeThemeConfig.label} •{' '}
                          {isPreviewCover
                            ? 'Tràn khung 21:9'
                            : previewBlendMode === 'cutout'
                            ? 'Đã tách nền'
                            : 'Làm mềm viền'}
                        </span>
                      </div>
                    ) : (
                      /* MOBILE VIEWPORT PREVIEW (SYNCHRONIZED WITH HEROSLIDER MOBILE FLEX-COL-REVERSE) */
                      <div className="relative w-full max-w-[380px] mx-auto min-h-[265px] rounded-xl overflow-hidden border hairline-border surface-bevel shadow-xl bg-slate-950 flex flex-col">
                        {/* 1. Background Layer (cover image only when isPreviewCover is enabled) */}
                        <div className="absolute inset-0 overflow-hidden pointer-events-none">
                          {isPreviewCover && validPreviewImage && (
                            <Image
                              src={validPreviewImage}
                              alt={title || 'Xem trước trên điện thoại'}
                              fill
                              className="object-cover object-center opacity-85"
                              unoptimized
                            />
                          )}
                          <div
                            className="absolute inset-0 opacity-25"
                            style={{
                              background: `radial-gradient(ellipse 65% 80% at 72% 48%, ${activeThemeConfig.accentColor}40 0%, transparent 72%)`,
                            }}
                          />
                        </div>

                        {/* 2. Mobile Bottom-to-Top Scrim */}
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/85 via-[55%] to-slate-950/30 pointer-events-none z-[1]" />

                        {/* 3. Subtle Theme Accent Gradient */}
                        <div
                          className={`absolute inset-y-0 left-0 w-full bg-gradient-to-r ${activeThemeConfig.gradient} opacity-25 pointer-events-none z-[2]`}
                        />

                        <span className="absolute top-2 left-3 text-[9px] font-sans font-semibold px-2 py-0.5 rounded bg-black/70 text-sky-300 border border-white/10 z-20">
                          Khung Mobile (380px)
                        </span>

                        {/* 4. Non-overlapping Stacked Content & Product Showcase */}
                        <div className="relative flex-1 px-4 pt-9 pb-3.5 z-10 text-white flex items-center">
                          <div
                            className={`w-full flex ${
                              isPreviewCover
                                ? 'flex-col justify-center'
                                : 'flex-col-reverse items-center justify-between'
                            } gap-2.5`}
                          >
                            {/* Copy & Action Buttons */}
                            <div className="w-full flex flex-col justify-center space-y-1 z-10">
                              {(badge || tag) && (
                                <div className="flex items-center gap-1 flex-wrap">
                                  {badge && (
                                    <span
                                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8px] font-sans font-bold uppercase border ${activeThemeConfig.badgeBg} ${activeThemeConfig.badgeText} ${activeThemeConfig.badgeBorder}`}
                                    >
                                      <Zap className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                                      <span className="truncate max-w-[150px]">{badge}</span>
                                    </span>
                                  )}
                                  {tag && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8px] font-sans font-semibold bg-white/10 text-slate-100 border border-white/20">
                                      <Award className="w-2.5 h-2.5" aria-hidden="true" />
                                      <span className="truncate max-w-[90px]">{tag}</span>
                                    </span>
                                  )}
                                </div>
                              )}
                              <h3 className="text-sm font-bold tracking-tight leading-snug text-white line-clamp-2">
                                {title || 'Tiêu đề sản phẩm trên Mobile'}
                              </h3>
                              {subtitle && (
                                <p className="text-[10px] font-sans text-slate-200 line-clamp-1">
                                  {subtitle}
                                </p>
                              )}
                              {desc && (
                                <p className="text-[9px] text-slate-300 line-clamp-2">{desc}</p>
                              )}
                              <div className="pt-1 flex items-center gap-2 flex-wrap">
                                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-md font-semibold text-[10px] bg-sky-400 text-slate-950 shadow-sm">
                                  <span>{cta || 'Khám phá ngay'}</span>
                                  <ArrowRight className="w-2.5 h-2.5" aria-hidden="true" />
                                </span>
                                {showSecondaryBtn && (
                                  <span className="inline-flex items-center px-2.5 py-1 rounded-md font-semibold text-[10px] bg-white/10 text-white border border-white/25 truncate max-w-[140px]">
                                    {secondaryCta || 'Xem tất cả'}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Normal-flow Mobile Product Showcase above copy (or cover placeholder) */}
                            {!isPreviewCover ? (
                              <div className="relative w-full h-[98px] flex items-center justify-center shrink-0 pointer-events-none">
                                {validPreviewImage ? (
                                  <div className="relative w-full h-full">
                                    <Image
                                      src={previewDisplaySrc || validPreviewImage}
                                      alt={title || 'Ảnh sản phẩm trên mobile'}
                                      fill
                                      className={`${
                                        previewBlendMode !== 'cutout'
                                          ? 'object-cover rounded-lg'
                                          : 'object-contain'
                                      } object-center drop-shadow-[0_12px_24px_rgba(0,0,0,0.6)]`}
                                      style={previewImageStyle}
                                      unoptimized
                                    />
                                  </div>
                                ) : (
                                  <div className="w-full h-full rounded-xl border border-dashed border-white/20 bg-white/[0.04] flex flex-col items-center justify-center p-2 text-center">
                                    <Sliders className="w-4 h-4 text-sky-400/80 mb-0.5" aria-hidden="true" />
                                    <span className="text-[9px] font-sans text-slate-300">
                                      Ảnh sản phẩm
                                    </span>
                                  </div>
                                )}
                              </div>
                            ) : (
                              !validPreviewImage && (
                                <div className="px-2.5 py-1.5 rounded-lg border border-dashed border-white/20 bg-black/40 self-start">
                                  <span className="text-[9px] font-sans text-slate-300">
                                    Chưa chọn ảnh nền
                                  </span>
                                </div>
                              )
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Preview helper note on xl */}
                    <p className="hidden xl:block text-xs text-slate-600 dark:text-zinc-400 mt-2">
                      Khung xem trước cập nhật đồng bộ theo màu nền, ảnh sản phẩm và chế độ hiển thị bên trái.
                    </p>
                  </div>
                </div>

                {/* =================================================================
                 * SCROLLABLE FORM FIELDS COLUMN (xl:col-span-7)
                 * ================================================================= */}
                <div className="xl:col-span-7 xl:order-1 xl:overflow-y-auto p-4 sm:p-6 space-y-5">
                  {/* 1. QUICK PRODUCT PICKER FROM INVENTORY */}
                  <div className="p-4 rounded-xl bg-surface-elevated/50 hairline-border surface-bevel space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <label
                        htmlFor={productSearchId}
                        className="block text-sm font-sans font-bold text-slate-800 dark:text-zinc-200"
                      >
                        Chọn nhanh sản phẩm từ kho
                      </label>
                      {selectedProductInfo && (
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleSelectProduct(selectedProductInfo)}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-sans font-semibold text-sky-700 dark:text-sky-400 hover:bg-sky-500/10 transition-colors"
                            title="Đồng bộ lại tiêu đề, thông số, ảnh và ưu đãi từ sản phẩm này"
                          >
                            Đồng bộ lại thông số
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProductInfo(null);
                              setProductId(null);
                            }}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-sans font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          >
                            Hủy liên kết
                          </button>
                        </div>
                      )}
                    </div>

                    <div
                      ref={pickerContainerRef}
                      className="relative"
                      onBlur={(e) => {
                        if (!pickerContainerRef.current?.contains(e.relatedTarget as Node | null)) {
                          setShowProductDropdown(false);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape' && showProductDropdown) {
                          e.stopPropagation();
                          setShowProductDropdown(false);
                        }
                      }}
                    >
                      <div className="relative">
                        <input
                          id={productSearchId}
                          type="text"
                          placeholder="Bấm để chọn sản phẩm gợi ý hoặc gõ tên cần tìm..."
                          value={productSearch}
                          onChange={(e) => {
                            const val = e.target.value;
                            setProductSearch(val);
                            if (!val.trim()) {
                              setProductResults([]);
                              setSearchingProducts(false);
                            } else {
                              setSearchingProducts(true);
                            }
                            setShowProductDropdown(true);
                          }}
                          onFocus={() => setShowProductDropdown(true)}
                          className="w-full min-h-[44px] pl-10 pr-10 py-2.5 text-sm font-sans rounded-lg bg-surface-card border hairline-border text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                        />
                        <Search
                          className="w-4 h-4 text-slate-500 dark:text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        {searchingProducts && (
                          <Loader2
                            className="w-4 h-4 text-sky-700 dark:text-sky-400 animate-spin absolute right-3 top-1/2 -translate-y-1/2"
                            aria-hidden="true"
                          />
                        )}
                      </div>

                      {/* Dropdown Suggestions */}
                      {showProductDropdown && (
                        <div
                          onMouseDown={(e) => e.preventDefault()}
                          className="absolute top-full left-0 right-0 mt-1 z-30 bg-surface-card border hairline-border rounded-xl shadow-2xl max-h-60 overflow-y-auto p-1.5 space-y-1"
                        >
                          <div className="px-2.5 py-1.5 flex items-center justify-between text-xs font-sans text-slate-600 dark:text-zinc-400 border-b hairline-border">
                            <span>
                              {productSearch.trim()
                                ? `Kết quả tìm kiếm cho "${productSearch.trim()}"`
                                : 'Sản phẩm nổi bật trong kho'}
                            </span>
                            <span className="font-mono tabular-nums font-semibold">
                              {displayedProducts.length} SP
                            </span>
                          </div>

                          {searchingProducts && displayedProducts.length === 0 ? (
                            <div className="py-6 flex items-center justify-center gap-2 text-sm font-sans text-slate-600 dark:text-zinc-400">
                              <Loader2
                                className="w-4 h-4 animate-spin text-sky-700 dark:text-sky-400"
                                aria-hidden="true"
                              />
                              <span>Đang tìm kiếm sản phẩm...</span>
                            </div>
                          ) : displayedProducts.length === 0 ? (
                            <div className="py-6 text-center text-sm font-sans text-slate-600 dark:text-zinc-400">
                              Không tìm thấy sản phẩm phù hợp với từ khóa.
                            </div>
                          ) : (
                            displayedProducts.map((prod) => {
                              const hasDiscount =
                                prod.discountPrice &&
                                prod.discountPrice > 0 &&
                                prod.discountPrice < prod.price;
                              const finalPrice = hasDiscount ? prod.discountPrice! : prod.price;

                                return (
                                  <button
                                    key={prod._id}
                                    type="button"
                                    onClick={() => handleSelectProduct(prod)}
                                    className="w-full min-h-[44px] text-left p-2 rounded-lg hover:bg-surface-elevated focus-visible:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 flex items-center gap-3 transition-colors group cursor-pointer"
                                  >
                                    <div className="relative w-10 h-10 rounded-lg overflow-hidden hairline-border bg-surface-subtle flex-shrink-0 flex items-center justify-center">
                                      {resolveSafeImageSrc(prod.images?.[0]) ? (
                                        <SafeImage
                                          src={resolveSafeImageSrc(prod.images?.[0])}
                                          fallbackSrc={DEFAULT_PRODUCT_IMAGE}
                                          alt={prod.name}
                                          fill
                                          sizes="40px"
                                          className="object-cover"
                                        />
                                      ) : (
                                        <Package className="w-4 h-4 m-auto text-slate-500" aria-hidden="true" />
                                      )}
                                    </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate group-hover:text-sky-700 dark:group-hover:text-sky-400">
                                      {prod.name}
                                    </p>
                                    <p className="text-xs text-slate-600 dark:text-zinc-400 truncate">
                                      {prod.brand} • {getCategoryLabel(prod.category)} •{' '}
                                      <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                                        {finalPrice.toLocaleString('vi-VN')}₫
                                      </span>
                                      {hasDiscount && (
                                        <span className="ml-1.5 font-mono tabular-nums line-through opacity-65">
                                          {prod.price.toLocaleString('vi-VN')}₫
                                        </span>
                                      )}
                                    </p>
                                  </div>
                                </button>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>

                    {selectedProductInfo && (
                      <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-400 text-xs font-sans">
                        <CheckCircle2 className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          Đã liên kết sản phẩm:{' '}
                          <strong>{selectedProductInfo.name}</strong>
                        </span>
                      </div>
                    )}
                  </div>

                  {/* 2. THEME GRADIENT SELECTION (7 PRESETS) */}
                  <div className="space-y-2.5">
                    <span className="block text-sm font-sans font-bold text-slate-800 dark:text-zinc-200">
                      Màu nền &amp; ánh sáng (7 mẫu có sẵn)
                    </span>

                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
                      {BANNER_THEME_KEYS.map((key) => {
                        const t = BANNER_THEMES[key];
                        const isSelected = theme === key;

                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setTheme(key)}
                            className={`min-h-[64px] p-2 rounded-lg border text-center transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 ${
                              isSelected
                                ? 'border-sky-600 dark:border-sky-400 bg-sky-500/10 ring-2 ring-sky-500/30 shadow-sm'
                                : 'hairline-border hover:border-slate-400 dark:hover:border-white/25 bg-surface-subtle/30'
                            }`}
                          >
                            <div
                              className={`w-7 h-7 rounded-full bg-gradient-to-tr ${t.previewClass} border border-white/20 shadow-inner flex items-center justify-center text-white`}
                            >
                              {isSelected && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                            </div>
                            <span className="text-xs font-sans font-semibold truncate max-w-full text-slate-800 dark:text-zinc-200">
                              {t.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 3. IMAGE UPLOAD & URL */}
                  <div className="space-y-2">
                    <SingleImageUpload
                      label="Hình ảnh sản phẩm / Banner"
                      required
                      value={image}
                      onChange={(url) => {
                        setModalError(null);
                        setImage(url);
                      }}
                      onUploadingChange={(uploading) => setImageUploading(uploading)}
                      helperText="Hỗ trợ ảnh sản phẩm nền trắng để tự động tách nền, dán ảnh Ctrl+V hoặc ảnh banner 21:9"
                    />

                    {selectedProductInfo?.images && selectedProductInfo.images.length > 0 && (
                      <div className="pt-1">
                        <p className="text-xs font-sans text-slate-600 dark:text-zinc-400 mb-1.5">
                          Hoặc chọn nhanh từ bộ sưu tập ảnh của sản phẩm (
                          <span className="font-mono tabular-nums">
                            {selectedProductInfo.images.length}
                          </span>{' '}
                          ảnh):
                        </p>
                        <div className="flex items-center gap-2 overflow-x-auto pb-1">
                          {selectedProductInfo.images.map((imgUrl, i) => {
                            const safeImgUrl = resolveSafeImageSrc(imgUrl);
                            if (!safeImgUrl) return null;
                            return (
                              <button
                                key={i}
                                type="button"
                                onClick={() => {
                                  setModalError(null);
                                  setImage(safeImgUrl);
                                }}
                                aria-label={`Chọn ảnh sản phẩm ${i + 1}`}
                                className={`relative w-12 h-12 rounded-lg overflow-hidden border flex-shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 ${
                                  normalizeImageSrc(image) === safeImgUrl
                                    ? 'border-sky-600 dark:border-sky-400 ring-2 ring-sky-500/30'
                                    : 'hairline-border opacity-75 hover:opacity-100'
                                }`}
                              >
                                <SafeImage
                                  src={safeImgUrl}
                                  fallbackSrc={DEFAULT_PRODUCT_IMAGE}
                                  alt={`Ảnh sản phẩm ${i + 1}`}
                                  fill
                                  sizes="48px"
                                  className="object-cover"
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 3.1 BACKGROUND HARMONY & DISPLAY MODE */}
                  <div className="space-y-3 p-4 rounded-xl bg-surface-elevated/40 hairline-border surface-bevel">
                    <div className="flex items-center justify-between flex-wrap gap-1">
                      <span className="block text-sm font-sans font-bold text-slate-800 dark:text-zinc-200">
                        Chế độ hiển thị &amp; hòa nền ảnh
                      </span>
                      <span className="text-xs font-sans text-sky-700 dark:text-sky-400 font-medium">
                        Giúp ảnh sản phẩm hòa tự nhiên vào nền tối của banner.
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                      {/* Option 1: Studio Smart Cutout & Glow */}
                      <button
                        type="button"
                        onClick={() => {
                          setImageFit('contain');
                          setRemoveWhiteBg(true);
                        }}
                        className={`min-h-[84px] p-3 rounded-lg border text-left transition-all flex flex-col justify-between gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 ${
                          imageFit === 'contain' && removeWhiteBg
                            ? 'border-sky-600 dark:border-sky-400 bg-sky-500/10 ring-2 ring-sky-500/30 shadow-sm'
                            : 'hairline-border hover:border-slate-400 dark:hover:border-white/25 bg-surface-subtle/20'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                              <Layers className="w-4 h-4 text-sky-700 dark:text-sky-400 flex-shrink-0" aria-hidden="true" />
                              <span>Tách nền tự động</span>
                            </span>
                            <span className="text-[11px] px-1.5 py-0.5 rounded font-sans bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold">
                              Khuyên dùng
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                            Tự động khử nền trắng quanh sản phẩm, tạo ánh sáng đồng bộ màu nền và đổ bóng tự nhiên.
                          </p>
                        </div>
                      </button>

                      {/* Option 2: Soft Vignette Showcase */}
                      <button
                        type="button"
                        onClick={() => {
                          setImageFit('contain');
                          setRemoveWhiteBg(false);
                        }}
                        className={`min-h-[84px] p-3 rounded-lg border text-left transition-all flex flex-col justify-between gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 ${
                          imageFit === 'contain' && !removeWhiteBg
                            ? 'border-sky-600 dark:border-sky-400 bg-sky-500/10 ring-2 ring-sky-500/30 shadow-sm'
                            : 'hairline-border hover:border-slate-400 dark:hover:border-white/25 bg-surface-subtle/20'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                              <Layers className="w-4 h-4 text-purple-600 dark:text-purple-400 flex-shrink-0" aria-hidden="true" />
                              <span>Làm mềm viền ảnh</span>
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                            Hiển thị ở 2/3 bên phải kèm làm mờ dịu 4 cạnh ảnh để hòa vào nền tối tự nhiên.
                          </p>
                        </div>
                      </button>

                      {/* Option 3: Full-bleed Cover */}
                      <button
                        type="button"
                        onClick={() => {
                          setImageFit('cover');
                          setRemoveWhiteBg(false);
                        }}
                        className={`min-h-[84px] p-3 rounded-lg border text-left transition-all flex flex-col justify-between gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 ${
                          imageFit === 'cover'
                            ? 'border-sky-600 dark:border-sky-400 bg-sky-500/10 ring-2 ring-sky-500/30 shadow-sm'
                            : 'hairline-border hover:border-slate-400 dark:hover:border-white/25 bg-surface-subtle/20'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                              <Maximize2 className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" aria-hidden="true" />
                              <span>Phủ tràn toàn khung</span>
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                            Phủ kín khung hình 21:9 kèm lớp phủ tối bảo vệ chữ. Phù hợp cho ảnh banner thiết kế sẵn.
                          </p>
                        </div>
                      </button>
                    </div>

                    {/* Processing Status Bar */}
                    <div className="pt-2.5 mt-2 border-t hairline-border flex items-center justify-between flex-wrap gap-2 text-xs font-sans">
                      <span className="text-slate-600 dark:text-zinc-400 font-medium">
                        Trạng thái xử lý ảnh:
                      </span>
                      <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 font-semibold">
                        {!validPreviewImage
                          ? 'Đang chờ chọn ảnh sản phẩm...'
                          : imageFit === 'cover'
                          ? 'Phủ tràn khung 21:9'
                          : previewBlendMode === 'cutout'
                          ? 'Đã tách nền trong suốt'
                          : previewBlendMode === 'softbox'
                          ? 'Làm mềm viền chống chói'
                          : 'Hòa trộn viền tự nhiên'}
                      </span>
                    </div>
                  </div>

                  {/* 4. MAIN TEXT FIELDS */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5 sm:col-span-2">
                      <label
                        htmlFor={titleId}
                        className="block text-sm font-semibold text-slate-800 dark:text-zinc-200"
                      >
                        Tiêu đề chính <span className="text-rose-600 dark:text-rose-400">*</span>
                      </label>
                      <input
                        id={titleId}
                        type="text"
                        required
                        value={title}
                        onChange={(e) => {
                          setModalError(null);
                          setTitle(e.target.value);
                        }}
                        placeholder="VD: ASUS ROG Swift OLED PG27AQDM"
                        className="w-full min-h-[40px] px-3.5 py-2 text-sm font-sans rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated border hairline-border text-slate-900 dark:text-white font-semibold placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor={badgeId}
                        className="block text-sm font-semibold text-slate-800 dark:text-zinc-200"
                      >
                        Nhãn nổi bật phía trên
                      </label>
                      <input
                        id={badgeId}
                        type="text"
                        value={badge}
                        onChange={(e) => setBadge(e.target.value)}
                        placeholder="VD: CÔNG NGHỆ RAPID TRIGGER"
                        className="w-full min-h-[40px] px-3.5 py-2 text-sm font-sans rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated border hairline-border text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 uppercase"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor={tagId}
                        className="block text-sm font-semibold text-slate-800 dark:text-zinc-200"
                      >
                        Thẻ phụ
                      </label>
                      <input
                        id={tagId}
                        type="text"
                        value={tag}
                        onChange={(e) => setTag(e.target.value)}
                        placeholder="VD: Chính hãng ROG hoặc Nổi bật"
                        className="w-full min-h-[40px] px-3.5 py-2 text-sm font-sans rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated border hairline-border text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                      />
                    </div>

                    <div className="space-y-1.5 sm:col-span-2">
                      <label
                        htmlFor={subtitleId}
                        className="block text-sm font-semibold text-slate-800 dark:text-zinc-200"
                      >
                        Phụ đề / Thông số kỹ thuật chính
                      </label>
                      <input
                        id={subtitleId}
                        type="text"
                        value={subtitle}
                        onChange={(e) => setSubtitle(e.target.value)}
                        placeholder="VD: Tần số quét 240Hz • Phản hồi 0.03ms • Tấm nền OLED"
                        className="w-full min-h-[40px] px-3.5 py-2 text-sm font-sans rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated border hairline-border text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                      />
                    </div>

                    <div className="space-y-1.5 sm:col-span-2">
                      <label
                        htmlFor={descId}
                        className="block text-sm font-semibold text-slate-800 dark:text-zinc-200"
                      >
                        Mô tả chi tiết
                      </label>
                      <textarea
                        id={descId}
                        rows={2}
                        value={desc}
                        onChange={(e) => setDesc(e.target.value)}
                        placeholder="Mô tả ngắn gọn điểm nhấn sản phẩm hoặc chương trình ưu đãi..."
                        className="w-full px-3.5 py-2 text-sm font-sans rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated border hairline-border text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 resize-none"
                      />
                    </div>
                  </div>

                  {/* 5. CALL TO ACTION BUTTONS */}
                  <div className="p-4 rounded-xl bg-surface-elevated/40 hairline-border surface-bevel space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-1">
                      <h3 className="text-sm font-sans font-bold text-slate-800 dark:text-zinc-200">
                        Cấu hình nút hành động
                      </h3>
                      <span className="text-xs font-sans text-slate-600 dark:text-zinc-400">
                        Tự động chuẩn hóa dấu &quot;/&quot; cho đường dẫn nội bộ
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1.5">
                        <label
                          htmlFor={ctaId}
                          className="block text-xs font-semibold text-slate-700 dark:text-zinc-300"
                        >
                          Chữ trên nút chính
                        </label>
                        <input
                          id={ctaId}
                          type="text"
                          value={cta}
                          onChange={(e) => setCta(e.target.value)}
                          placeholder="Khám phá ngay"
                          className="w-full min-h-[40px] px-3 py-2 text-sm font-sans rounded-lg bg-surface-card border hairline-border text-slate-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor={linkId}
                          className="block text-xs font-semibold text-slate-700 dark:text-zinc-300"
                        >
                          Đường dẫn nút chính
                        </label>
                        <input
                          id={linkId}
                          type="text"
                          value={link}
                          onChange={(e) => setLink(e.target.value)}
                          onBlur={() => setLink(normalizeCtaLink(link))}
                          placeholder="/products/ten-san-pham"
                          className="w-full min-h-[40px] px-3 py-2 text-sm font-mono rounded-lg bg-surface-card border hairline-border text-slate-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                        />
                        <div className="flex items-center gap-1.5 flex-wrap pt-1">
                          {QUICK_LINK_PRESETS.map((preset) => (
                            <button
                              key={preset.path}
                              type="button"
                              onClick={() => setLink(preset.path)}
                              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-sans transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 ${
                                link === preset.path
                                  ? 'bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-600/40 dark:border-sky-400/40 font-semibold'
                                  : 'bg-surface-card text-slate-700 dark:text-zinc-300 hairline-border hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t hairline-border space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <label
                          htmlFor={showSecondaryId}
                          className="min-h-[40px] flex items-center gap-2.5 cursor-pointer"
                        >
                          <input
                            id={showSecondaryId}
                            type="checkbox"
                            checked={showSecondaryBtn}
                            onChange={(e) => setShowSecondaryBtn(e.target.checked)}
                            className="w-4 h-4 rounded border-slate-300 dark:border-zinc-600 text-sky-700 dark:text-sky-400 accent-sky-700 dark:accent-sky-400 focus:ring-sky-600 dark:focus:ring-sky-400"
                          />
                          <span className="text-sm font-semibold text-slate-800 dark:text-zinc-200">
                            Hiển thị nút phụ
                          </span>
                        </label>
                        <span className="text-xs font-sans text-slate-600 dark:text-zinc-400">
                          Thường dùng để dẫn tới danh mục hoặc xem tất cả sản phẩm
                        </span>
                      </div>

                      {showSecondaryBtn && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:pl-6">
                          <div className="space-y-1.5">
                            <label
                              htmlFor={secondaryCtaId}
                              className="block text-xs font-semibold text-slate-700 dark:text-zinc-300"
                            >
                              Chữ trên nút phụ
                            </label>
                            <input
                              id={secondaryCtaId}
                              type="text"
                              value={secondaryCta}
                              onChange={(e) => setSecondaryCta(e.target.value)}
                              placeholder="Xem tất cả sản phẩm"
                              className="w-full min-h-[40px] px-3 py-2 text-sm font-sans rounded-lg bg-surface-card border hairline-border text-slate-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label
                              htmlFor={secondaryLinkId}
                              className="block text-xs font-semibold text-slate-700 dark:text-zinc-300"
                            >
                              Đường dẫn nút phụ
                            </label>
                            <input
                              id={secondaryLinkId}
                              type="text"
                              value={secondaryLink}
                              onChange={(e) => setSecondaryLink(e.target.value)}
                              onBlur={() => setSecondaryLink(normalizeCtaLink(secondaryLink))}
                              placeholder="/products"
                              className="w-full min-h-[40px] px-3 py-2 text-sm font-mono rounded-lg bg-surface-card border hairline-border text-slate-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                            />
                            <div className="flex items-center gap-1.5 flex-wrap pt-1">
                              {QUICK_LINK_PRESETS.map((preset) => (
                                <button
                                  key={preset.path}
                                  type="button"
                                  onClick={() => setSecondaryLink(preset.path)}
                                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-sans transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 ${
                                    secondaryLink === preset.path
                                      ? 'bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-600/40 dark:border-sky-400/40 font-semibold'
                                      : 'bg-surface-card text-slate-700 dark:text-zinc-300 hairline-border hover:text-slate-900 dark:hover:text-white'
                                  }`}
                                >
                                  {preset.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 6. DISPLAY OPTIONS & CHECKBOXES */}
                  <div className="p-4 rounded-xl bg-surface-elevated/30 hairline-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <label
                      htmlFor={makePrimaryId}
                      className="min-h-[40px] flex items-center gap-2.5 cursor-pointer"
                    >
                      <input
                        id={makePrimaryId}
                        type="checkbox"
                        checked={makePrimary}
                        disabled={isEditingFirstBanner}
                        onChange={(e) => setMakePrimary(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 dark:border-zinc-600 text-amber-600 dark:text-amber-400 accent-amber-600 dark:accent-amber-400 focus:ring-amber-500 disabled:opacity-60"
                      />
                      <div>
                        <span className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <ArrowUp className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                          <span>
                            {isEditingFirstBanner
                              ? 'Đang là slide đầu tiên (#1)'
                              : 'Đưa lên làm slide đầu tiên (#1)'}
                          </span>
                        </span>
                        <span className="text-xs font-sans text-slate-600 dark:text-zinc-400 block">
                          {isEditingFirstBanner
                            ? 'Slide này hiện đang đứng ở vị trí số 1 trên trang chủ'
                            : 'Slide sẽ đứng ở vị trí đầu tiên của slideshow'}
                        </span>
                      </div>
                    </label>

                    <label
                      htmlFor={isActiveId}
                      className="min-h-[40px] flex items-center gap-2.5 cursor-pointer"
                    >
                      <input
                        id={isActiveId}
                        type="checkbox"
                        checked={isActive}
                        onChange={(e) => setIsActive(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 dark:border-zinc-600 text-emerald-700 dark:text-emerald-400 accent-emerald-700 dark:accent-emerald-400 focus:ring-emerald-600"
                      />
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        Kích hoạt hiển thị ngay
                      </span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Pinned Modal Footer with Inline Error Feedback & Action Buttons */}
              <div className="px-4 sm:px-6 py-3.5 border-t hairline-border bg-surface-elevated/50 flex-shrink-0 space-y-2.5">
                {modalError && (
                  <div
                    role="alert"
                    className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-400 text-sm font-medium"
                  >
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                      <span>{modalError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setModalError(null)}
                      aria-label="Đóng thông báo lỗi"
                      className="w-10 h-10 inline-flex items-center justify-center rounded-lg hover:bg-rose-500/15 transition-colors flex-shrink-0"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                )}

                <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
                  <span className="text-xs font-sans text-slate-600 dark:text-zinc-400 hidden sm:inline">
                    Mẹo: Bấm phím{' '}
                    <kbd className="px-1.5 py-0.5 rounded bg-surface-card border hairline-border text-xs font-mono">
                      Esc
                    </kbd>{' '}
                    để đóng nhanh
                  </span>

                  <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:ml-auto w-full sm:w-auto">
                    <button
                      type="button"
                      disabled={modalLoading || imageUploading}
                      onClick={() => setModalOpen(false)}
                      className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-lg text-sm font-sans font-semibold bg-surface-elevated hover:bg-surface-subtle text-slate-700 dark:text-zinc-200 hairline-border transition-colors disabled:opacity-40"
                    >
                      Hủy bỏ
                    </button>

                    <button
                      type="submit"
                      disabled={modalLoading || imageUploading}
                      className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg text-sm font-sans font-semibold bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 transition-colors disabled:opacity-50 shadow-sm"
                    >
                      {modalLoading || imageUploading ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Check className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>
                        {imageUploading
                          ? 'Đang tải ảnh...'
                          : editingBanner
                          ? 'Lưu thay đổi'
                          : 'Tạo slide banner'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa banner"
        description={`Bạn có chắc chắn muốn xóa banner "${deleteTarget?.title || ''}"? Hành động này không thể hoàn tác.`}
        confirmLabel="Xóa banner"
        cancelLabel="Hủy"
        variant="danger"
        loading={isDeleting}
        onConfirm={confirmDeleteBanner}
        onCancel={() => {
          if (!isDeleting) setDeleteTarget(null);
        }}
      />
    </div>
  );
}
