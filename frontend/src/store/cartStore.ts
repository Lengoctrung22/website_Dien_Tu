import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface CartProduct {
  _id: string;
  name: string;
  slug: string;
  category: string;
  brand: string;
  price: number;
  discountPrice?: number;
  stock: number;
  images: string[];
}

export interface CartItem {
  product: CartProduct;
  quantity: number;
}

interface CartState {
  items: CartItem[];
  addItem: (product: CartProduct, quantity?: number) => { success: boolean; message?: string };
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => { success: boolean; message?: string };
  clearCart: () => void;
  getTotalItems: () => number;
  getTotalPrice: () => number;
}

function isValidCartProduct(p: unknown): p is CartProduct {
  if (!p || typeof p !== 'object') return false;
  const prod = p as Record<string, unknown>;
  return (
    typeof prod._id === 'string' &&
    prod._id.length > 0 &&
    typeof prod.name === 'string' &&
    typeof prod.price === 'number' &&
    Number.isFinite(prod.price) &&
    prod.price >= 0 &&
    typeof prod.stock === 'number' &&
    Number.isFinite(prod.stock) &&
    prod.stock > 0
  );
}

function sanitizeCartItems(rawItems: unknown): CartItem[] {
  if (!Array.isArray(rawItems)) return [];
  const validItems: CartItem[] = [];
  for (const item of rawItems) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Record<string, unknown>;
    if (
      !isValidCartProduct(candidate.product) ||
      typeof candidate.quantity !== 'number' ||
      !Number.isFinite(candidate.quantity) ||
      candidate.quantity <= 0
    ) {
      continue;
    }
    const maxStock = Math.floor(candidate.product.stock);
    const clampedQty = Math.max(1, Math.min(Math.floor(candidate.quantity), maxStock));
    validItems.push({
      product: candidate.product,
      quantity: clampedQty,
    });
  }
  return validItems;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (product, quantity = 1) => {
        if (
          product &&
          typeof product === 'object' &&
          typeof product.stock === 'number' &&
          Number.isFinite(product.stock) &&
          product.stock <= 0
        ) {
          return {
            success: false,
            message: 'Chỉ còn 0 sản phẩm trong kho.',
          };
        }
        const safeQty = Number.isFinite(quantity) ? Math.floor(quantity) : 0;
        if (!isValidCartProduct(product) || safeQty <= 0) {
          return { success: false, message: 'Dữ liệu sản phẩm không hợp lệ' };
        }
        const items = sanitizeCartItems(get().items);
        const existingIndex = items.findIndex((i) => i.product._id === product._id);

        if (existingIndex > -1) {
          const newQty = items[existingIndex].quantity + safeQty;
          if (newQty > product.stock) {
            return {
              success: false,
              message: `Chỉ còn ${product.stock} sản phẩm trong kho. Bạn đã có ${items[existingIndex].quantity} trong giỏ.`,
            };
          }

          const updated = items.map((item, idx) =>
            idx === existingIndex ? { ...item, quantity: newQty } : item
          );
          set({ items: updated });
          return { success: true };
        } else {
          if (safeQty > product.stock) {
            return {
              success: false,
              message: `Chỉ còn ${product.stock} sản phẩm trong kho.`,
            };
          }

          set({ items: [...items, { product, quantity: safeQty }] });
          return { success: true };
        }
      },

      removeItem: (productId) => {
        set({ items: sanitizeCartItems(get().items).filter((i) => i.product._id !== productId) });
      },

      updateQuantity: (productId, quantity) => {
        if (!Number.isFinite(quantity)) {
          return { success: false, message: 'Số lượng không hợp lệ' };
        }
        const items = sanitizeCartItems(get().items);
        const item = items.find((i) => i.product._id === productId);
        if (!item) return { success: false, message: 'Sản phẩm không có trong giỏ' };

        if (quantity <= 0) {
          set({ items: items.filter((i) => i.product._id !== productId) });
          return { success: true };
        }

        if (quantity > item.product.stock) {
          return {
            success: false,
            message: `Rất tiếc, kho chỉ còn tối đa ${item.product.stock} sản phẩm này!`,
          };
        }

        set({
          items: items.map((i) =>
            i.product._id === productId ? { ...i, quantity } : i
          ),
        });
        return { success: true };
      },

      clearCart: () => set({ items: [] }),

      getTotalItems: () => {
        return sanitizeCartItems(get().items).reduce((total, item) => total + item.quantity, 0);
      },

      getTotalPrice: () => {
        return sanitizeCartItems(get().items).reduce((total, item) => {
          const price =
            item.product.discountPrice && item.product.discountPrice > 0
              ? item.product.discountPrice
              : item.product.price;
          return total + price * item.quantity;
        }, 0);
      },
    }),
    {
      name: 'techgear_cart_storage',
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<CartState> | null | undefined;
        return {
          ...currentState,
          items: sanitizeCartItems(persisted?.items),
        };
      },
    }
  )
);
