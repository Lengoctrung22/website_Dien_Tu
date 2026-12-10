'use client';

import { useState, useEffect, useRef, useCallback, useId } from 'react';
import {
  Package,
  Plus,
  Flame,
  Edit2,
  Trash2,
  Search,
  X,
  GripVertical,
  Loader2,
} from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { CATEGORIES_CONFIG, DEFAULT_PRODUCT_IMAGE, formatVND } from '@/lib/utils';
import SafeImage from '@/components/ui/SafeImage';
import { SingleImageUpload, GalleryUpload } from '@/components/admin/ImageUpload';
import { useAuthStore } from '@/store/authStore';
import AccessDenied from '@/components/admin/AccessDenied';
import { useToast } from '@/components/ui/Toast';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useFocusTrap } from '@/hooks/useFocusTrap';

interface ProductItem {
  _id: string;
  name: string;
  category: string;
  brand: string;
  price: number;
  discountPrice?: number;
  stock: number;
  images?: string[];
  description?: string;
  isHot?: boolean;
  hotOrder?: number;
  specs?: {
    switch?: string;
    refreshRate?: string;
    connection?: string;
  };
}

export default function AdminProductsPage() {
  const { hasPermission, isAdmin } = useAuthStore();
  const { toast } = useToast();
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [filterHotOnly, setFilterHotOnly] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [hotOrderDrafts, setHotOrderDrafts] = useState<Record<string, string>>({});
  const committingHotOrderRef = useRef<Set<string>>(new Set());
  const cancelingHotOrderRef = useRef<Set<string>>(new Set());

  // Edit / Add Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const productModalRef = useRef<HTMLDivElement>(null);

  // Delete ConfirmDialog state
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const uploadingStateRef = useRef({ single: false, gallery: false });

  // Accessible IDs
  const searchInputId = useId();
  const modalTitleId = useId();
  const nameId = useId();
  const categoryId = useId();
  const brandId = useId();
  const priceId = useId();
  const discountPriceId = useId();
  const stockId = useId();
  const switchId = useId();
  const refreshRateId = useId();
  const connectionId = useId();
  const descId = useId();
  const isHotId = useId();
  const hotOrderId = useId();

  const handleUploadingChange = useCallback((type: 'single' | 'gallery', uploading: boolean) => {
    uploadingStateRef.current[type] = uploading;
    setIsUploadingImage(uploadingStateRef.current.single || uploadingStateRef.current.gallery);
  }, []);

  const handleSingleUploading = useCallback(
    (uploading: boolean) => {
      handleUploadingChange('single', uploading);
    },
    [handleUploadingChange]
  );

  const handleGalleryUploading = useCallback(
    (uploading: boolean) => {
      handleUploadingChange('gallery', uploading);
    },
    [handleUploadingChange]
  );

  const closeModal = useCallback(() => {
    uploadingStateRef.current = { single: false, gallery: false };
    setIsUploadingImage(false);
    setModalOpen(false);
  }, []);

  // Form fields
  const [formData, setFormData] = useState({
    name: '',
    category: 'keyboard',
    brand: '',
    price: 0,
    discountPrice: 0,
    stock: 10,
    image: '',
    gallery: [] as string[],
    description: '',
    isHot: false,
    hotOrder: 1,
    switchSpec: '',
    refreshRateSpec: '',
    connectionSpec: '',
  });

  useEffect(() => {
    if (!isAdmin() && !hasPermission('products')) return;
    let ignore = false;

    const run = async () => {
      const params = new URLSearchParams();
      if (appliedSearch) params.set('search', appliedSearch);
      if (filterHotOnly) params.set('isHot', 'true');
      params.set('limit', '50');

      try {
        const res = await fetchApi<{ products: ProductItem[] }>(`/products?${params.toString()}`);
        if (!ignore) {
          if (res.success && res.data) {
            setProducts(res.data.products || []);
          } else {
            toast.error(res.message || 'Không thể tải danh sách sản phẩm');
          }
        }
      } catch {
        if (!ignore) {
          toast.error('Không thể tải danh sách sản phẩm');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    void run();
    return () => {
      ignore = true;
    };
  }, [filterHotOnly, appliedSearch, reloadTick, isAdmin, hasPermission, toast]);

  // Modal Focus trap, Escape key & body scroll lock
  useFocusTrap({
    active: modalOpen,
    containerRef: productModalRef,
    canEscape: !modalLoading && !isUploadingImage && !deleteTarget,
    onEscape: closeModal,
  });

  const triggerSearch = () => {
    setLoading(true);
    setAppliedSearch(search.trim());
    setReloadTick((t) => t + 1);
  };

  const handleToggleHotFilter = () => {
    setLoading(true);
    setFilterHotOnly((prev) => !prev);
  };

  const openAddModal = () => {
    uploadingStateRef.current = { single: false, gallery: false };
    setIsUploadingImage(false);
    setModalError(null);
    setEditingProduct(null);
    setFormData({
      name: '',
      category: 'keyboard',
      brand: '',
      price: 1000000,
      discountPrice: 0,
      stock: 10,
      image: '',
      gallery: [],
      description: '',
      isHot: false,
      hotOrder: 1,
      switchSpec: '',
      refreshRateSpec: '',
      connectionSpec: 'Không dây',
    });
    setModalOpen(true);
  };

  const openEditModal = (p: ProductItem) => {
    uploadingStateRef.current = { single: false, gallery: false };
    setIsUploadingImage(false);
    setModalError(null);
    setEditingProduct(p);
    const primaryImg = p.images?.[0] || '';
    const galleryImgs = Array.isArray(p.images) ? p.images.slice(1) : [];
    setFormData({
      name: p.name,
      category: p.category,
      brand: p.brand,
      price: p.price,
      discountPrice: p.discountPrice || 0,
      stock: p.stock,
      image: primaryImg,
      gallery: galleryImgs,
      description: p.description || '',
      isHot: Boolean(p.isHot),
      hotOrder: p.hotOrder || 1,
      switchSpec: p.specs?.switch || '',
      refreshRateSpec: p.specs?.refreshRate || '',
      connectionSpec: p.specs?.connection || '',
    });
    setModalOpen(true);
  };

  const handleToggleHot = async (product: ProductItem) => {
    const newHot = !product.isHot;
    try {
      const res = await fetchApi(`/products/${product._id}/hot`, {
        method: 'PATCH',
        body: JSON.stringify({ isHot: newHot, hotOrder: product.hotOrder || 1 }),
      });
      if (res.success) {
        setProducts((prev) =>
          prev.map((p) => (p._id === product._id ? { ...p, isHot: newHot } : p))
        );
        toast.success(`Đã ${newHot ? 'ghim' : 'hủy ghim'} sản phẩm HOT: "${product.name}"`);
      } else {
        toast.error(res.message || 'Không thể cập nhật trạng thái HOT');
      }
    } catch {
      toast.error('Không thể cập nhật trạng thái HOT');
    }
  };

  const handleUpdateHotOrder = async (productId: string, hotOrder: number) => {
    if (!Number.isFinite(hotOrder) || hotOrder < 1) return;
    try {
      const res = await fetchApi(`/products/${productId}/hot`, {
        method: 'PATCH',
        body: JSON.stringify({ hotOrder }),
      });
      if (res.success) {
        setProducts((prev) =>
          prev.map((p) => (p._id === productId ? { ...p, hotOrder } : p))
        );
      } else {
        toast.error(res.message || 'Lỗi cập nhật thứ tự hiển thị');
      }
    } catch {
      toast.error('Lỗi cập nhật thứ tự hiển thị');
    }
  };

  const clearHotOrderDraft = (productId: string) => {
    setHotOrderDrafts((prev) => {
      if (!(productId in prev)) return prev;
      const next = { ...prev };
      delete next[productId];
      return next;
    });
  };

  const commitHotOrder = async (product: ProductItem) => {
    if (cancelingHotOrderRef.current.has(product._id)) {
      cancelingHotOrderRef.current.delete(product._id);
      clearHotOrderDraft(product._id);
      return;
    }
    if (committingHotOrderRef.current.has(product._id)) return;
    const raw = hotOrderDrafts[product._id];
    if (raw === undefined) return;

    const trimmed = raw.trim();
    const parsed = Math.round(Number(trimmed));
    if (!trimmed || !Number.isFinite(parsed) || parsed < 1 || parsed === (product.hotOrder || 1)) {
      clearHotOrderDraft(product._id);
      return;
    }

    committingHotOrderRef.current.add(product._id);
    try {
      await handleUpdateHotOrder(product._id, parsed);
    } finally {
      committingHotOrderRef.current.delete(product._id);
      clearHotOrderDraft(product._id);
    }
  };

  const handleDropHotRow = async (dropIndex: number) => {
    if (draggedIndex === null || draggedIndex === dropIndex) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      return;
    }
    const previousProducts = products;
    const newProducts = [...products];
    const [removed] = newProducts.splice(draggedIndex, 1);
    newProducts.splice(dropIndex, 0, removed);

    const updatedProducts = newProducts.map((p, idx) => {
      if (p.isHot) {
        return { ...p, hotOrder: idx + 1 };
      }
      return p;
    });
    setProducts(updatedProducts);
    setDraggedIndex(null);
    setDragOverIndex(null);

    try {
      const hotItems = updatedProducts
        .filter((p) => p.isHot)
        .map((p) => ({ id: p._id, hotOrder: p.hotOrder }));

      if (hotItems.length > 0) {
        const res = await fetchApi('/products/hot/reorder', {
          method: 'PATCH',
          body: JSON.stringify({ items: hotItems }),
        });
        if (res.success) {
          toast.success('Đã cập nhật thứ tự ghim HOT thành công');
        } else {
          setProducts(previousProducts);
          toast.error(res.message || 'Lỗi cập nhật thứ tự');
        }
      }
    } catch {
      setProducts(previousProducts);
      toast.error('Lỗi cập nhật thứ tự HOT');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      const res = await fetchApi(`/products/${deleteTarget.id}`, { method: 'DELETE' });
      if (res.success) {
        setProducts((prev) => prev.filter((p) => p._id !== deleteTarget.id));
        toast.success(`Đã xóa sản phẩm "${deleteTarget.name}"`);
        setDeleteTarget(null);
      } else {
        toast.error(res.message || 'Không thể xóa sản phẩm');
      }
    } catch {
      toast.error('Không thể xóa sản phẩm');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    const trimmedName = formData.name.trim();
    const trimmedBrand = formData.brand.trim();
    const priceNum = Number(formData.price);
    const discountNum = Number(formData.discountPrice) || 0;
    const stockNum = Number(formData.stock);
    const hotOrderNum = Number(formData.hotOrder);

    if (!trimmedName) {
      const msg = 'Tên sản phẩm không được để trống.';
      setModalError(msg);
      toast.error(msg);
      return;
    }
    if (!trimmedBrand) {
      const msg = 'Thương hiệu không được để trống.';
      setModalError(msg);
      toast.error(msg);
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      const msg = 'Giá gốc phải lớn hơn hoặc bằng 0.';
      setModalError(msg);
      toast.error(msg);
      return;
    }
    if (!Number.isFinite(discountNum) || discountNum < 0) {
      const msg = 'Giá giảm phải lớn hơn hoặc bằng 0.';
      setModalError(msg);
      toast.error(msg);
      return;
    }
    if (discountNum > 0 && discountNum >= priceNum) {
      const msg = 'Giá giảm phải nhỏ hơn giá gốc.';
      setModalError(msg);
      toast.error(msg);
      return;
    }
    if (!Number.isFinite(stockNum) || !Number.isInteger(stockNum) || stockNum < 0) {
      const msg = 'Tồn kho phải là số nguyên lớn hơn hoặc bằng 0.';
      setModalError(msg);
      toast.error(msg);
      return;
    }
    if (formData.isHot && (!Number.isFinite(hotOrderNum) || !Number.isInteger(hotOrderNum) || hotOrderNum < 1)) {
      const msg = 'Thứ tự HOT phải là số nguyên từ 1 trở lên.';
      setModalError(msg);
      toast.error(msg);
      return;
    }

    setModalLoading(true);

    const allImages = [formData.image, ...formData.gallery].filter(Boolean);

    const payload = {
      name: trimmedName,
      category: formData.category,
      brand: trimmedBrand,
      price: priceNum,
      discountPrice: discountNum,
      stock: stockNum,
      images: allImages,
      description: formData.description.trim(),
      isHot: formData.isHot,
      hotOrder: formData.isHot ? hotOrderNum : 1,
      specs: {
        switch: formData.switchSpec || undefined,
        refreshRate: formData.refreshRateSpec || undefined,
        connection: formData.connectionSpec || undefined,
      },
    };

    try {
      if (editingProduct) {
        const res = await fetchApi(`/products/${editingProduct._id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        if (res.success) {
          toast.success('Đã cập nhật sản phẩm thành công');
          closeModal();
          setLoading(true);
          setReloadTick((t) => t + 1);
        } else {
          toast.error(res.message || 'Lỗi khi lưu sản phẩm');
        }
      } else {
        const res = await fetchApi('/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        if (res.success) {
          toast.success('Đã thêm sản phẩm mới thành công');
          closeModal();
          setLoading(true);
          setReloadTick((t) => t + 1);
        } else {
          toast.error(res.message || 'Lỗi khi lưu sản phẩm');
        }
      }
    } catch {
      toast.error('Lỗi khi lưu sản phẩm');
    } finally {
      setModalLoading(false);
    }
  };

  const getCategoryLabel = (categoryKey: string) =>
    CATEGORIES_CONFIG[categoryKey as keyof typeof CATEGORIES_CONFIG]?.label || categoryKey;

  if (!isAdmin() && !hasPermission('products')) {
    return <AccessDenied requiredPermission="products" />;
  }

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <Package className="w-6 h-6 text-sky-700 dark:text-sky-400 flex-shrink-0" aria-hidden="true" />
            <span>Quản lý sản phẩm &amp; Ghim HOT</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400 mt-1">
            Ghim các thiết bị bán chạy lên trang chủ, sắp xếp thứ tự hiển thị và quản lý thông tin sản phẩm.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="min-h-[44px] px-4 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-sans font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors self-start sm:self-auto shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Thêm sản phẩm mới</span>
        </button>
      </div>

      {/* Filter and Table Card */}
      <div className="rounded-xl hairline-border surface-bevel bg-surface-card p-4 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex gap-2 max-w-md w-full">
            <div className="relative flex-1">
              <label htmlFor={searchInputId} className="sr-only">
                Tìm kiếm sản phẩm theo tên hoặc thương hiệu
              </label>
              <input
                id={searchInputId}
                type="text"
                placeholder="Tìm theo tên hoặc thương hiệu..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && triggerSearch()}
                className="w-full min-h-[44px] pl-10 pr-3 py-2 text-sm font-sans rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated hairline-border text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
              />
              <Search
                className="w-4 h-4 text-slate-500 dark:text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            </div>
            <button
              type="button"
              onClick={triggerSearch}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-surface-elevated hover:bg-surface-subtle text-slate-900 dark:text-white hairline-border text-sm font-sans font-semibold transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
            >
              Lọc
            </button>
          </div>

          <button
            type="button"
            onClick={handleToggleHotFilter}
            className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-sans font-semibold inline-flex items-center justify-center gap-2 border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 ${
              filterHotOnly
                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/40 shadow-sm'
                : 'bg-surface-card hover:bg-surface-elevated text-slate-700 dark:text-zinc-200 hairline-border'
            }`}
          >
            <Flame className="w-4 h-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
            <span>{filterHotOnly ? 'Đang lọc: Chỉ sản phẩm HOT' : 'Xem danh sách ghim HOT'}</span>
          </button>
        </div>

        {loading ? (
          <div className="p-8 flex items-center justify-center gap-2 text-sm text-slate-600 dark:text-zinc-400 font-sans font-medium">
            <Loader2 className="w-4 h-4 animate-spin text-sky-700 dark:text-sky-400" aria-hidden="true" />
            <span>Đang tải danh sách sản phẩm...</span>
          </div>
        ) : products.length === 0 ? (
          <div className="p-10 text-center space-y-2 text-sm text-slate-600 dark:text-zinc-400">
            <p className="font-semibold text-slate-800 dark:text-zinc-200">
              Không tìm thấy sản phẩm phù hợp
            </p>
            <p>Thử đổi từ khóa tìm kiếm hoặc tắt bộ lọc sản phẩm HOT.</p>
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden space-y-3">
              {products.map((p) => (
                <div
                  key={p._id}
                  className="p-3.5 rounded-xl bg-surface-elevated/40 dark:bg-surface-elevated/50 hairline-border space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="relative w-14 h-14 rounded-lg overflow-hidden bg-surface-subtle/50 dark:bg-surface-elevated hairline-border flex-shrink-0">
                      <SafeImage
                        src={p.images?.[0]}
                        fallbackSrc={DEFAULT_PRODUCT_IMAGE}
                        alt={p.name}
                        fill
                        sizes="56px"
                        className="object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm text-slate-900 dark:text-white line-clamp-2">
                        {p.name}
                      </p>
                      <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 mt-1 text-xs text-slate-600 dark:text-zinc-400">
                        <span className="font-semibold text-slate-800 dark:text-zinc-200">{p.brand}</span>
                        <span>•</span>
                        <span>{getCategoryLabel(p.category)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-sm pt-2 border-t hairline-border">
                    <div>
                      <span className="text-xs text-slate-600 dark:text-zinc-400 block">Giá bán</span>
                      <span className="font-bold text-slate-950 dark:text-white tabular-nums font-mono">
                        {formatVND(p.discountPrice && p.discountPrice > 0 ? p.discountPrice : p.price)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-slate-600 dark:text-zinc-400 block">Tồn kho</span>
                      <span className="font-semibold tabular-nums font-mono text-slate-800 dark:text-zinc-200">
                        {p.stock}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t hairline-border flex-wrap">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleHot(p)}
                        aria-label={
                          p.isHot
                            ? `Hủy ghim HOT cho ${p.name}`
                            : `Ghim HOT cho ${p.name}`
                        }
                        className={`min-h-[40px] px-3 rounded-lg border text-xs font-sans font-semibold inline-flex items-center gap-1.5 transition-all ${
                          p.isHot
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/40'
                            : 'bg-surface-card text-slate-700 dark:text-zinc-300 hairline-border'
                        }`}
                      >
                        <Flame className={`w-4 h-4 ${p.isHot ? 'fill-current' : ''}`} aria-hidden="true" />
                        <span>{p.isHot ? 'Đang ghim' : 'Ghim HOT'}</span>
                      </button>

                      {p.isHot && (
                        <input
                          type="number"
                          min={1}
                          value={hotOrderDrafts[p._id] ?? String(p.hotOrder || 1)}
                          aria-label={`Thứ tự hiển thị HOT của ${p.name}`}
                          onFocus={() => cancelingHotOrderRef.current.delete(p._id)}
                          onChange={(e) => {
                            cancelingHotOrderRef.current.delete(p._id);
                            setHotOrderDrafts((prev) => ({ ...prev, [p._id]: e.target.value }));
                          }}
                          onBlur={() => void commitHotOrder(p)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void commitHotOrder(p);
                            } else if (e.key === 'Escape') {
                              cancelingHotOrderRef.current.add(p._id);
                              clearHotOrderDraft(p._id);
                              e.currentTarget.blur();
                            }
                          }}
                          className="w-16 min-h-[40px] px-2 py-1.5 rounded-lg text-center font-bold bg-surface-card hairline-border text-slate-900 dark:text-white font-mono text-sm tabular-nums"
                        />
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(p)}
                        aria-label={`Chỉnh sửa ${p.name}`}
                        className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-700 dark:text-zinc-200 hover:text-slate-950 dark:hover:text-white bg-surface-card hover:bg-surface-elevated hairline-border transition-colors"
                        title="Chỉnh sửa"
                      >
                        <Edit2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ id: p._id, name: p.name })}
                        aria-label={`Xóa ${p.name}`}
                        className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 transition-colors"
                        title="Xóa"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b hairline-border text-slate-700 dark:text-zinc-300 font-sans text-xs uppercase tracking-wider font-bold">
                  <tr>
                    <th className="pb-3 px-3">Ảnh</th>
                    <th className="pb-3 px-3">Tên &amp; Thương hiệu</th>
                    <th className="pb-3 px-3">Danh mục</th>
                    <th className="pb-3 px-3">Giá bán</th>
                    <th className="pb-3 px-3">Tồn kho</th>
                    <th className="pb-3 px-3 text-center">Ghim HOT</th>
                    <th className="pb-3 px-3 text-center">Thứ tự &amp; Kéo thả</th>
                    <th className="pb-3 px-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y hairline-border">
                  {products.map((p, idx) => (
                    <tr
                      key={p._id}
                      draggable={Boolean(p.isHot)}
                      onDragStart={() => setDraggedIndex(idx)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverIndex(idx);
                      }}
                      onDragEnd={() => {
                        setDraggedIndex(null);
                        setDragOverIndex(null);
                      }}
                      onDrop={() => handleDropHotRow(idx)}
                      className={`transition-colors ${
                        dragOverIndex === idx
                          ? 'border-t-2 border-sky-600 bg-sky-500/10 dark:border-sky-400 dark:bg-sky-400/10'
                          : 'hover:bg-surface-subtle/30 dark:hover:bg-surface-elevated/40'
                      }`}
                    >
                      <td className="py-3 px-3">
                        <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-surface-subtle/40 dark:bg-surface-elevated hairline-border flex-shrink-0">
                          <SafeImage
                            src={p.images?.[0]}
                            fallbackSrc={DEFAULT_PRODUCT_IMAGE}
                            alt={p.name}
                            fill
                            sizes="40px"
                            className="object-cover"
                          />
                        </div>
                      </td>
                      <td className="py-3 px-3 max-w-xs">
                        <p className="font-semibold text-slate-900 dark:text-zinc-100 truncate">
                          {p.name}
                        </p>
                        <span className="text-xs text-slate-600 dark:text-zinc-400 font-medium">
                          {p.brand}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-zinc-300 text-xs font-medium">
                        {getCategoryLabel(p.category)}
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-bold text-slate-950 dark:text-white tabular-nums font-mono text-sm">
                          {formatVND(p.discountPrice && p.discountPrice > 0 ? p.discountPrice : p.price)}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-medium tabular-nums font-mono text-slate-800 dark:text-zinc-200">
                        {p.stock}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleHot(p)}
                          aria-label={
                            p.isHot
                              ? `Hủy ghim HOT cho ${p.name}`
                              : `Ghim HOT cho ${p.name}`
                          }
                          className={`w-10 h-10 inline-flex items-center justify-center rounded-lg border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 ${
                            p.isHot
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/40 shadow-sm'
                              : 'bg-surface-subtle/40 dark:bg-surface-elevated text-slate-600 dark:text-zinc-400 hairline-border hover:text-slate-900 dark:hover:text-white'
                          }`}
                          title={p.isHot ? 'Bấm để hủy ghim HOT' : 'Bấm để ghim lên mục HOT trang chủ'}
                        >
                          <Flame className={`w-4 h-4 ${p.isHot ? 'fill-current' : ''}`} aria-hidden="true" />
                        </button>
                      </td>
                      <td className="py-3 px-3 text-center">
                        {p.isHot ? (
                          <div className="flex items-center justify-center gap-1.5">
                            <span
                              className="cursor-grab active:cursor-grabbing text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white p-1"
                              title="Kéo thả dòng để sắp xếp thứ tự hiển thị HOT"
                            >
                              <GripVertical className="w-4 h-4" aria-hidden="true" />
                            </span>
                            <input
                              type="number"
                              min={1}
                              value={hotOrderDrafts[p._id] ?? String(p.hotOrder || 1)}
                              aria-label={`Thứ tự hiển thị HOT của ${p.name}`}
                              onFocus={() => cancelingHotOrderRef.current.delete(p._id)}
                              onChange={(e) => {
                                cancelingHotOrderRef.current.delete(p._id);
                                setHotOrderDrafts((prev) => ({ ...prev, [p._id]: e.target.value }));
                              }}
                              onBlur={() => void commitHotOrder(p)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void commitHotOrder(p);
                                } else if (e.key === 'Escape') {
                                  cancelingHotOrderRef.current.add(p._id);
                                  clearHotOrderDraft(p._id);
                                  e.currentTarget.blur();
                                }
                              }}
                              className="w-16 min-h-[40px] px-2 py-1.5 rounded-lg text-center font-bold bg-surface-subtle/40 dark:bg-surface-elevated hairline-border text-slate-900 dark:text-white font-mono text-sm tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                              title="Nhập số thứ tự (>= 1) rồi nhấn Enter hoặc rời ô để lưu"
                            />
                          </div>
                        ) : (
                          <span className="text-slate-500 dark:text-zinc-400 font-mono font-bold">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            aria-label={`Chỉnh sửa ${p.name}`}
                            className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-700 dark:text-zinc-200 hover:text-slate-950 dark:hover:text-white hover:bg-surface-elevated transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                            title="Chỉnh sửa"
                          >
                            <Edit2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ id: p._id, name: p.name })}
                            aria-label={`Xóa ${p.name}`}
                            className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                            title="Xóa"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
          role="presentation"
        >
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
            aria-hidden="true"
            onClick={() => {
              if (!modalLoading && !isUploadingImage) closeModal();
            }}
          />
          <div
            ref={productModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={modalTitleId}
            onMouseDown={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-2xl rounded-xl bg-surface-card hairline-border surface-bevel p-4 sm:p-6 space-y-4 shadow-2xl overflow-y-auto max-h-[90vh]"
          >
            <div className="flex items-center justify-between pb-3 border-b hairline-border gap-3">
              <h2 id={modalTitleId} className="font-bold text-lg text-slate-900 dark:text-white">
                {editingProduct ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm mới'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                disabled={modalLoading || isUploadingImage}
                aria-label="Đóng hộp thoại"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-surface-elevated transition-colors disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitModal} noValidate className="space-y-4 text-sm">
              {modalError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/25 text-xs font-semibold text-rose-700 dark:text-rose-400"
                >
                  {modalError}
                </div>
              )}
              <div>
                <label
                  htmlFor={nameId}
                  className="block font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
                >
                  Tên sản phẩm <span className="text-rose-600 dark:text-rose-400">*</span>
                </label>
                <input
                  id={nameId}
                  type="text"
                  required
                  placeholder="Ví dụ: Bàn phím cơ ASUS ROG Azoth 75%..."
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated hairline-border text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor={categoryId}
                    className="block font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
                  >
                    Danh mục <span className="text-rose-600 dark:text-rose-400">*</span>
                  </label>
                  <select
                    id={categoryId}
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated hairline-border text-slate-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                  >
                    <option value="monitor">Màn hình máy tính</option>
                    <option value="keyboard">Bàn phím cơ</option>
                    <option value="mouse">Chuột gaming</option>
                    <option value="headphone">Tai nghe</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={brandId}
                    className="block font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
                  >
                    Thương hiệu <span className="text-rose-600 dark:text-rose-400">*</span>
                  </label>
                  <input
                    id={brandId}
                    type="text"
                    required
                    placeholder="ASUS, Logitech, Razer, Keychron..."
                    value={formData.brand}
                    onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated hairline-border text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label
                    htmlFor={priceId}
                    className="block font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
                  >
                    Giá gốc (VNĐ) <span className="text-rose-600 dark:text-rose-400">*</span>
                  </label>
                  <input
                    id={priceId}
                    type="number"
                    required
                    min={0}
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) })}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated hairline-border font-mono font-bold tabular-nums text-slate-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor={discountPriceId}
                    className="block font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
                  >
                    Giá giảm (VNĐ)
                  </label>
                  <input
                    id={discountPriceId}
                    type="number"
                    min={0}
                    value={formData.discountPrice}
                    onChange={(e) =>
                      setFormData({ ...formData, discountPrice: Number(e.target.value) })
                    }
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated hairline-border font-mono font-bold tabular-nums text-slate-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor={stockId}
                    className="block font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
                  >
                    Tồn kho <span className="text-rose-600 dark:text-rose-400">*</span>
                  </label>
                  <input
                    id={stockId}
                    type="number"
                    required
                    min={0}
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: Number(e.target.value) })}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated hairline-border font-mono font-bold tabular-nums text-slate-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                  />
                </div>
              </div>

              {/* Image Upload: Main image & Gallery */}
              <div className="space-y-4 pt-1 pb-1">
                <SingleImageUpload
                  label="Hình ảnh chính của sản phẩm"
                  value={formData.image}
                  onChange={(url) => setFormData((prev) => ({ ...prev, image: url }))}
                  onUploadingChange={handleSingleUploading}
                />

                <GalleryUpload
                  label="Bộ sưu tập ảnh phụ"
                  images={formData.gallery}
                  onChange={(urls) => setFormData((prev) => ({ ...prev, gallery: urls }))}
                  maxImages={8}
                  onUploadingChange={handleGalleryUploading}
                />
              </div>

              {/* Specs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label
                    htmlFor={switchId}
                    className="block font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
                  >
                    Loại Switch
                  </label>
                  <input
                    id={switchId}
                    type="text"
                    placeholder="Jupiter Brown, Linear..."
                    value={formData.switchSpec}
                    onChange={(e) => setFormData({ ...formData, switchSpec: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated hairline-border text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor={refreshRateId}
                    className="block font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
                  >
                    Tần số quét
                  </label>
                  <input
                    id={refreshRateId}
                    type="text"
                    placeholder="240Hz, 165Hz..."
                    value={formData.refreshRateSpec}
                    onChange={(e) => setFormData({ ...formData, refreshRateSpec: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated hairline-border text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor={connectionId}
                    className="block font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
                  >
                    Kiểu kết nối
                  </label>
                  <input
                    id={connectionId}
                    type="text"
                    placeholder="Không dây 2.4G, Type-C..."
                    value={formData.connectionSpec}
                    onChange={(e) => setFormData({ ...formData, connectionSpec: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated hairline-border text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor={descId}
                  className="block font-semibold text-slate-800 dark:text-zinc-200 mb-1.5"
                >
                  Mô tả sản phẩm
                </label>
                <textarea
                  id={descId}
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated hairline-border text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 resize-none"
                />
              </div>

              {/* Hot switch */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-subtle/30 dark:bg-surface-elevated/70 hairline-border">
                <label
                  htmlFor={isHotId}
                  className="flex items-center gap-2.5 cursor-pointer font-semibold text-slate-800 dark:text-zinc-200 min-h-[40px]"
                >
                  <input
                    id={isHotId}
                    type="checkbox"
                    checked={formData.isHot}
                    onChange={(e) => setFormData({ ...formData, isHot: e.target.checked })}
                    className="w-4 h-4 rounded border-slate-300 dark:border-zinc-600 text-sky-700 dark:text-sky-400 accent-sky-700 dark:accent-sky-400 focus:ring-sky-600 dark:focus:ring-sky-400"
                  />
                  <span>Ghim hiển thị tại mục &quot;Sản phẩm HOT&quot;</span>
                </label>

                {formData.isHot && (
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor={hotOrderId}
                      className="text-slate-700 dark:text-zinc-300 text-sm font-medium"
                    >
                      Thứ tự:
                    </label>
                    <input
                      id={hotOrderId}
                      type="number"
                      min={1}
                      value={formData.hotOrder}
                      onChange={(e) => setFormData({ ...formData, hotOrder: Number(e.target.value) })}
                      className="w-20 min-h-[40px] px-2.5 py-1.5 rounded-lg bg-surface-card hairline-border text-center font-mono font-bold text-sm tabular-nums text-slate-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={modalLoading || isUploadingImage}
                  className="flex-1 min-h-[44px] py-2.5 px-4 rounded-lg hairline-border bg-surface-elevated hover:bg-surface-subtle font-semibold text-sm text-slate-700 dark:text-zinc-200 transition-colors disabled:opacity-50"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={modalLoading || isUploadingImage}
                  className="flex-1 min-h-[44px] py-2.5 px-4 rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 font-semibold text-sm transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {modalLoading
                    ? 'Đang lưu...'
                    : isUploadingImage
                    ? 'Đang tải ảnh lên...'
                    : 'Lưu sản phẩm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa sản phẩm"
        description={`Bạn có chắc chắn muốn xóa sản phẩm "${deleteTarget?.name || ''}"? Hành động này không thể hoàn tác.`}
        confirmLabel="Xóa sản phẩm"
        cancelLabel="Hủy"
        variant="danger"
        loading={deleteLoading}
        onConfirm={confirmDelete}
        onCancel={() => {
          if (!deleteLoading) setDeleteTarget(null);
        }}
      />
    </div>
  );
}
