'use client';

import { useState, useEffect, useSyncExternalStore } from 'react';
import {
  DollarSign,
  ShoppingCart,
  Package,
  AlertTriangle,
  TrendingUp,
  Calendar,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  BarChart3,
  Boxes,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { fetchApi } from '@/lib/api';
import { formatVND } from '@/lib/utils';
import { getAdminRoleInfo } from '@/lib/rbac';
import WarehouseDashboard from './WarehouseDashboard';
import OrdersDashboard from './OrdersDashboard';
import {
  ROLE_BADGE_STYLES,
  type AdminSummaryData,
  type DailyCategoryStat,
  type DashboardProps,
  type PeriodicRevenuePoint,
  type QuarterlyRevenueItem,
} from './types';

const COLORS_DARK = ['#38bdf8', '#818cf8', '#34d399', '#fbbf24'];
const COLORS_LIGHT = ['#0284c7', '#4f46e5', '#059669', '#d97706'];

function subscribeHtmlTheme(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  const observer = new MutationObserver(() => callback());
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
}

function getIsDarkSnapshot(): boolean {
  if (typeof document === 'undefined') return true;
  return document.documentElement.classList.contains('dark');
}

function getIsDarkServerSnapshot(): boolean {
  return true;
}

interface TooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
  percent?: number;
  payload?: DailyCategoryStat & { fill?: string };
}

const CustomPieTooltip = ({ active, payload }: { active?: boolean; payload?: TooltipPayloadItem[] }) => {
  if (active && payload && payload.length) {
    const data = payload[0];
    const item = data.payload || ({} as DailyCategoryStat & { fill?: string });
    const name = item.name || data.name || 'Sản phẩm';
    const quantity = item.quantity ?? data.value ?? 0;
    const color = item.color || data.payload?.fill || data.color || '#0284c7';
    const percent =
      item.percent !== undefined && item.percent !== null
        ? item.percent
        : data.percent !== undefined && data.percent !== null
        ? Math.round(data.percent * 100)
        : null;

    return (
      <div className="bg-white/95 dark:bg-surface-elevated/95 backdrop-blur-md hairline-border px-3.5 py-2 rounded-lg shadow-xl flex items-center gap-2.5 pointer-events-none z-50 font-sans">
        <span
          className="w-2.5 h-2.5 rounded-full flex-shrink-0 shadow-sm ring-1 ring-black/10 dark:ring-white/20"
          style={{ backgroundColor: color }}
        />
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-800 dark:text-zinc-200">{name}:</span>
          <span className="font-bold text-slate-900 dark:text-zinc-100 tabular-nums font-mono">{quantity} chiếc</span>
          {percent !== null && (
            <span className="font-bold text-slate-900 dark:text-zinc-100 bg-slate-100 dark:bg-surface-card px-1.5 py-0.5 rounded border hairline-border text-[11px] tabular-nums font-mono">
              {percent}%
            </span>
          )}
        </div>
      </div>
    );
  }
  return null;
};

const CustomAreaTooltip = ({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value?: number }>;
  label?: string;
}) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white/95 dark:bg-surface-elevated/95 backdrop-blur-md hairline-border px-3.5 py-2 rounded-lg shadow-xl space-y-1 pointer-events-none z-50 font-sans">
        <p className="text-xs text-slate-600 dark:text-zinc-400 font-semibold">{label}</p>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-sky-600 dark:bg-sky-400 shadow-sm" />
          <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">Doanh thu:</span>
          <span className="text-xs font-bold text-slate-950 dark:text-zinc-100 tabular-nums font-mono">
            {formatVND(Number(payload[0].value || 0))}
          </span>
        </div>
      </div>
    );
  }
  return null;
};

export default function SuperAdminDashboard({ user }: DashboardProps) {
  const isDark = useSyncExternalStore(
    subscribeHtmlTheme,
    getIsDarkSnapshot,
    getIsDarkServerSnapshot
  );
  const roleInfo = getAdminRoleInfo(user);
  const badgeStyle = ROLE_BADGE_STYLES[roleInfo.id];

  const chartColor = isDark ? '#38bdf8' : '#0284c7';
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : '#e2e8f0';
  const axisColor = isDark ? '#52525b' : '#64748b';
  const tickColor = isDark ? '#a1a1aa' : '#475569';
  const pieColors = isDark ? COLORS_DARK : COLORS_LIGHT;

  const [activeTab, setActiveTab] = useState<'finance' | 'warehouse' | 'orders'>('finance');
  const [summary, setSummary] = useState<AdminSummaryData | null>(null);
  const [period, setPeriod] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [periodicData, setPeriodicData] = useState<PeriodicRevenuePoint[]>([]);
  const [quarterlyData, setQuarterlyData] = useState<QuarterlyRevenueItem[]>([]);
  const [dailyCategoryData, setDailyCategoryData] = useState<DailyCategoryStat[]>([]);
  const [dailyTotalSold, setDailyTotalSold] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchApi('/admin/summary').then((res) => {
      if (active && res.success && res.data) {
        setSummary(res.data);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchApi(`/admin/periodic-revenue?period=${period}`).then((res) => {
      if (active && res.success && res.data) {
        setPeriodicData(Array.isArray(res.data) ? res.data : []);
      }
    });
    return () => {
      active = false;
    };
  }, [period]);

  useEffect(() => {
    let active = true;
    fetchApi('/admin/quarterly-revenue').then((res) => {
      if (active && res.success && res.data) {
        const list = Array.isArray(res.data) ? res.data : res.data.quarters || [];
        setQuarterlyData(list);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchApi('/admin/daily-categories')
      .then((res) => {
        if (!active || !res.success || !res.data) return;
        const rawList: DailyCategoryStat[] = Array.isArray(res.data)
          ? res.data
          : res.data.categories || [];
        const total = Array.isArray(res.data)
          ? rawList.reduce((acc, item) => acc + (item.quantity || 0), 0)
          : res.data.totalProductsSoldToday || 0;
        const categories = rawList.map((cat) => ({
          ...cat,
          percent:
            cat.percent !== undefined
              ? cat.percent
              : total > 0
              ? Math.round((cat.quantity / total) * 100)
              : 0,
        }));
        setDailyCategoryData(categories);
        setDailyTotalSold(total);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6 pb-10 font-sans">
      {/* Top Welcome Title + Department Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-2.5 py-0.5 rounded-md text-xs font-semibold border ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border}`}>
              {roleInfo.badgeLabel}
            </span>
            <span className="text-xs text-slate-600 dark:text-zinc-400 font-medium">
              Toàn quyền quản trị hệ thống
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-zinc-100 tracking-tight mt-1.5">
            Báo cáo doanh thu &amp; thống kê tổng quan
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400 mt-1">
            Theo dõi hiệu suất kinh doanh, tăng trưởng doanh thu theo quý và vận hành kho hàng, đơn hàng.
          </p>
        </div>

        {/* Tab switcher */}
        <div
          role="tablist"
          aria-label="Phân hệ bảng điều khiển"
          className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-surface-card hairline-border surface-bevel self-start lg:self-auto shadow-sm"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'finance'}
            onClick={() => setActiveTab('finance')}
            className={`min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === 'finance'
                ? 'bg-sky-700 text-white dark:bg-sky-400 dark:text-slate-950 shadow-sm'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
            }`}
          >
            <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Doanh thu &amp; KPI</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'warehouse'}
            onClick={() => setActiveTab('warehouse')}
            className={`min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === 'warehouse'
                ? 'bg-amber-700 hover:bg-amber-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-slate-950 shadow-sm'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
            }`}
          >
            <Boxes className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Kho hàng</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'orders'}
            onClick={() => setActiveTab('orders')}
            className={`min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-sky-700 text-white dark:bg-sky-400 dark:text-slate-950 shadow-sm'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
            }`}
          >
            <ShoppingCart className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Đơn hàng</span>
          </button>
        </div>
      </div>

      {activeTab === 'warehouse' ? (
        <WarehouseDashboard user={user} embedded />
      ) : activeTab === 'orders' ? (
        <OrdersDashboard user={user} embedded />
      ) : (
        <>
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl hairline-border surface-bevel bg-surface-card p-5 space-y-2 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600 dark:text-zinc-400">Tổng doanh thu</span>
                <div className="w-8 h-8 rounded-lg bg-surface-elevated hairline-border flex items-center justify-center">
                  <DollarSign className="w-4 h-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-slate-900 dark:text-zinc-100 tabular-nums font-mono">
                {summary ? formatVND(summary.totalRevenue) : '...'}
              </p>
              <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Hôm nay:{' '}
                  <span className="font-mono tabular-nums font-semibold">
                    {summary ? formatVND(summary.todayStats?.revenue || 0) : '0 ₫'}
                  </span>
                </span>
              </div>
            </div>

            <div className="rounded-xl hairline-border surface-bevel bg-surface-card p-5 space-y-2 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600 dark:text-zinc-400">Tổng đơn hàng</span>
                <div className="w-8 h-8 rounded-lg bg-surface-elevated hairline-border flex items-center justify-center">
                  <ShoppingCart className="w-4 h-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-slate-900 dark:text-zinc-100 tabular-nums font-mono">
                {summary ? summary.totalOrders : '...'}
              </p>
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-zinc-400">
                <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Hôm nay:{' '}
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-zinc-100">
                    {summary?.todayStats?.ordersCount || 0}
                  </span>{' '}
                  đơn
                </span>
              </div>
            </div>

            <div className="rounded-xl hairline-border surface-bevel bg-surface-card p-5 space-y-2 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600 dark:text-zinc-400">Sản phẩm bán hôm nay</span>
                <div className="w-8 h-8 rounded-lg bg-surface-elevated hairline-border flex items-center justify-center">
                  <Package className="w-4 h-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-slate-900 dark:text-zinc-100 tabular-nums font-mono">
                {summary ? summary.todayStats?.productsSold || 0 : '...'}
              </p>
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-zinc-400">
                <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Tổng sản phẩm:{' '}
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-zinc-100">
                    {summary?.totalProducts || 24}
                  </span>
                </span>
              </div>
            </div>

            <div className="rounded-xl hairline-border surface-bevel bg-surface-card p-5 space-y-2 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600 dark:text-zinc-400">Cảnh báo tồn kho</span>
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-amber-700 dark:text-amber-400 tabular-nums font-mono">
                {summary ? summary.lowStockCount : '...'}
              </p>
              <div className="flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                <span>Tồn dưới 5 chiếc (cần nhập thêm)</span>
              </div>
            </div>
          </div>

          {/* Periodic Revenue Chart Section */}
          <div className="rounded-xl hairline-border surface-bevel bg-surface-card p-4 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-base text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
                  <span>Biểu đồ doanh thu định kỳ</span>
                </h2>
                <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5">
                  Theo dõi xu hướng doanh thu theo Tuần (7 ngày), Tháng (12 tháng) hoặc Năm.
                </p>
              </div>

              <div className="flex items-center gap-1 bg-surface-elevated p-1 rounded-lg hairline-border self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setPeriod('weekly')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    period === 'weekly'
                      ? 'bg-surface-card text-slate-900 dark:text-zinc-100 hairline-border shadow-sm'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
                  }`}
                >
                  Tuần
                </button>
                <button
                  type="button"
                  onClick={() => setPeriod('monthly')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    period === 'monthly'
                      ? 'bg-surface-card text-slate-900 dark:text-zinc-100 hairline-border shadow-sm'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
                  }`}
                >
                  Tháng
                </button>
                <button
                  type="button"
                  onClick={() => setPeriod('yearly')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    period === 'yearly'
                      ? 'bg-surface-card text-slate-900 dark:text-zinc-100 hairline-border shadow-sm'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
                  }`}
                >
                  Năm
                </button>
              </div>
            </div>

            <div className="h-72 w-full min-w-0 pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={periodicData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={chartColor} stopOpacity={0.35} />
                      <stop offset="95%" stopColor={chartColor} stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis
                    dataKey="label"
                    stroke={axisColor}
                    tick={{ fill: tickColor, fontSize: 11 }}
                    minTickGap={16}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    width={46}
                    stroke={axisColor}
                    tick={{ fill: tickColor, fontSize: 11 }}
                    tickFormatter={(v) => `${(Number(v) / 1000000).toFixed(0)}Tr`}
                  />
                  <Tooltip content={<CustomAreaTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke={chartColor}
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#colorRev)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Quarterly Revenue Section */}
          <div className="space-y-3">
            <div>
              <h2 className="font-bold text-base text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
                <span>Doanh thu theo quý (Năm hiện tại)</span>
              </h2>
              <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5">
                So sánh tỷ lệ tăng trưởng doanh thu giữa 4 quý kinh doanh (Q1, Q2, Q3, Q4).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {quarterlyData.map((q) => {
                const growth = q.growthPercent;
                const isPositive = (growth ?? 0) >= 0;
                const quarterLabel =
                  typeof q.quarter === 'number' ? `Quý ${q.quarter}` : String(q.quarter || '');
                const completedOrders = q.ordersCount ?? q.orders ?? 0;

                return (
                  <div
                    key={String(q.quarter)}
                    className="rounded-xl hairline-border surface-bevel bg-surface-card p-5 space-y-2 shadow-sm relative overflow-hidden"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-sm text-slate-800 dark:text-zinc-200 block">
                          {quarterLabel}
                        </span>
                        {q.months && (
                          <span className="text-[11px] text-slate-600 dark:text-zinc-400 block">
                            {q.months}
                          </span>
                        )}
                      </div>
                      {growth !== null && growth !== undefined && (
                        <span
                          className={`flex items-center gap-0.5 text-xs font-mono tabular-nums font-semibold px-2 py-0.5 rounded-full ${
                            isPositive
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                              : 'bg-rose-500/10 text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {isPositive ? (
                            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {isPositive ? '+' : ''}
                            {growth}%
                          </span>
                        </span>
                      )}
                    </div>

                    <p className="text-xl font-extrabold text-slate-900 dark:text-zinc-100 tabular-nums font-mono">
                      {formatVND(q.revenue)}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-zinc-400">
                      Số đơn hoàn tất:{' '}
                      <strong className="font-mono tabular-nums text-slate-900 dark:text-zinc-100">
                        {completedOrders}
                      </strong>
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Daily Category Distribution (Donut Chart) */}
          <div className="rounded-xl hairline-border surface-bevel bg-surface-card p-4 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-base text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
                  <span>Sản phẩm bán trong ngày theo 4 danh mục</span>
                </h2>
                <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5">
                  Phân tích tỷ trọng thiết bị bán ra hôm nay (Màn hình, Bàn phím cơ, Chuột, Tai nghe).
                </p>
              </div>

              <span className="text-xs font-semibold text-slate-900 dark:text-zinc-100 bg-surface-elevated px-3 py-1.5 rounded-lg hairline-border self-start sm:self-auto">
                Tổng hôm nay: <span className="font-mono tabular-nums">{dailyTotalSold}</span> sản phẩm
              </span>
            </div>

            {loading ? (
              <div className="h-64 flex items-center justify-center text-sm text-slate-600 dark:text-zinc-400">
                Đang thống kê dữ liệu hôm nay...
              </div>
            ) : dailyTotalSold === 0 ? (
              <div className="h-48 flex flex-col items-center justify-center text-center p-6 space-y-2">
                <Package className="w-8 h-8 text-slate-400 dark:text-zinc-500" aria-hidden="true" />
                <p className="text-sm text-slate-600 dark:text-zinc-400 font-medium">
                  Hôm nay chưa có đơn hàng nào phát sinh sản phẩm bán ra.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <div className="h-64 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={dailyCategoryData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={90}
                        paddingAngle={5}
                        dataKey="quantity"
                        stroke={isDark ? '#121215' : '#ffffff'}
                        strokeWidth={2}
                      >
                        {dailyCategoryData.map((entry, index) => (
                          <Cell key={`cell-${entry.category || entry.name || index}`} fill={pieColors[index % pieColors.length]} />
                        ))}
                      </Pie>
                      <Tooltip content={<CustomPieTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-3 min-w-0">
                  {dailyCategoryData.map((cat, idx) => {
                    const color = pieColors[idx % pieColors.length];
                    return (
                      <div
                        key={cat.category || cat.name || idx}
                        className="flex items-center justify-between p-3 rounded-xl bg-surface-elevated/70 hairline-border"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full flex-shrink-0"
                            style={{ backgroundColor: color }}
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">{cat.name}</p>
                            {cat.revenue !== undefined && (
                              <p className="text-xs text-slate-600 dark:text-zinc-400">
                                Doanh thu:{' '}
                                <span className="font-mono tabular-nums">{formatVND(cat.revenue)}</span>
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="text-right shrink-0 pl-2">
                          <p className="text-sm font-mono tabular-nums font-bold text-slate-900 dark:text-zinc-100">
                            {cat.quantity} chiếc
                          </p>
                          <span className="text-xs font-mono tabular-nums font-semibold text-slate-600 dark:text-zinc-400">
                            {cat.percent ?? 0}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
