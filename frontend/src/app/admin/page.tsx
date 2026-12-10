'use client';

import { useAuthStore } from '@/store/authStore';
import { getAdminRoleInfo } from '@/lib/rbac';
import AccessDenied from '@/components/admin/AccessDenied';
import WarehouseDashboard from '@/components/admin/dashboards/WarehouseDashboard';
import OrdersDashboard from '@/components/admin/dashboards/OrdersDashboard';
import SuperAdminDashboard from '@/components/admin/dashboards/SuperAdminDashboard';

export default function AdminDashboardPage() {
  const { user, isAdmin, hasPermission } = useAuthStore();
  const roleInfo = getAdminRoleInfo(user);

  // 1. Warehouse Staff (explicit role or inventory permission without orders)
  if (roleInfo.id === 'warehouse' || (hasPermission('inventory') && !hasPermission('orders') && !isAdmin())) {
    return <WarehouseDashboard user={user} />;
  }

  // 2. Orders Staff (explicit role or orders permission without inventory)
  if (roleInfo.id === 'orders' || (hasPermission('orders') && !hasPermission('inventory') && !isAdmin())) {
    return <OrdersDashboard user={user} />;
  }

  // 3. Super Admin (or staff with explicit reports/all permission)
  if (isAdmin() || hasPermission('all') || hasPermission('reports') || user?.email === 'admin@techgear.vn') {
    return <SuperAdminDashboard user={user} />;
  }

  // 4. Custom staff with inventory permission
  if (hasPermission('inventory')) {
    return <WarehouseDashboard user={user} />;
  }

  // 5. Custom staff with orders permission
  if (hasPermission('orders')) {
    return <OrdersDashboard user={user} />;
  }

  // 6. Access Denied for unauthorized users
  return <AccessDenied customMessage="Tài khoản của bạn chưa được phân quyền truy cập bảng điều khiển này." />;
}
