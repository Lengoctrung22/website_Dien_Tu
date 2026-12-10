import type { AdminRoleId } from '@/lib/rbac';
import type { UserProfile } from '@/store/authStore';

export const ROLE_BADGE_STYLES: Record<
  AdminRoleId,
  { bg: string; text: string; border: string }
> = {
  admin: {
    bg: 'bg-rose-500/15',
    text: 'text-rose-800 dark:text-rose-300',
    border: 'border-rose-500/30',
  },
  warehouse: {
    bg: 'bg-amber-500/15',
    text: 'text-amber-800 dark:text-amber-300',
    border: 'border-amber-500/30',
  },
  orders: {
    bg: 'bg-cyan-500/15',
    text: 'text-cyan-800 dark:text-cyan-300',
    border: 'border-cyan-500/30',
  },
  staff_general: {
    bg: 'bg-indigo-500/15',
    text: 'text-indigo-800 dark:text-indigo-300',
    border: 'border-indigo-500/30',
  },
  customer: {
    bg: 'bg-slate-100 dark:bg-slate-800',
    text: 'text-slate-700 dark:text-slate-300',
    border: 'border-slate-300 dark:border-slate-700',
  },
};

export interface DashboardProps {
  user: UserProfile | null;
  embedded?: boolean;
}

export interface InventoryProductItem {
  _id: string;
  name: string;
  brand: string;
  category: string;
  sku?: string;
  price: number;
  stock: number;
  soldCount?: number;
}

export interface InventoryLogItem {
  _id: string;
  createdAt: string;
  productId?: string;
  productName?: string;
  reason: string;
  changeAmount: number;
  previousStock?: number;
  newStock?: number;
  resultingStock?: number;
  note?: string;
  updatedBy?: string;
}

export interface OrderItemSummary {
  productId?: string;
  name: string;
  quantity: number;
  price: number;
}

export interface OrderRecord {
  _id: string;
  orderCode: string;
  createdAt: string;
  totalAmount: number;
  paymentMethod?: string;
  paymentStatus: string;
  orderStatus: string;
  vnpayTransactionNo?: string;
  customerInfo?: {
    name?: string;
    phone?: string;
    address?: string;
    note?: string;
  };
  userId?:
    | string
    | {
        fullName?: string;
        email?: string;
      };
  items?: OrderItemSummary[];
}

export interface AdminSummaryData {
  totalRevenue: number;
  totalOrders: number;
  totalProducts?: number;
  lowStockCount: number;
  todayStats?: {
    revenue?: number;
    ordersCount?: number;
    productsSold?: number;
  };
}

export interface PeriodicRevenuePoint {
  label: string;
  revenue: number;
  orders?: number;
}

export interface QuarterlyRevenueItem {
  quarter: string | number;
  months?: string;
  revenue: number;
  orders?: number;
  ordersCount?: number;
  growthPercent: number | null;
}

export interface DailyCategoryStat {
  category?: string;
  name: string;
  quantity: number;
  revenue?: number;
  percent?: number;
  color?: string;
}
