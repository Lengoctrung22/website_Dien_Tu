function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createSampleProduct(overrides = {}) {
  return {
    _id: '65f000000000000000000101',
    name: 'ASUS ROG Swift OLED PG27AQDM',
    slug: 'asus-rog-swift-oled-pg27aqdm-e2e',
    category: 'monitor',
    brand: 'ASUS ROG',
    price: 21990000,
    discountPrice: 19990000,
    stock: 12,
    soldCount: 45,
    isHot: true,
    hotOrder: 1,
    images: [
      'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=800&q=80',
    ],
    description: 'Màn hình OLED 27 inch 2K 240Hz phản hồi 0.03ms chuẩn thi đấu Esports.',
    specs: {
      refreshRate: '240Hz',
      resolution: '2560 x 1440 (2K QHD)',
      panelType: 'OLED',
      responseTime: '0.03ms',
      connection: 'Có dây',
    },
    ...overrides,
  };
}

export function createSampleOrder(overrides = {}) {
  return {
    _id: '65f000000000000000000901',
    orderCode: 'TG-E2E-1001',
    totalAmount: 19990000,
    shippingFee: 0,
    paymentMethod: 'ONLINE',
    paymentStatus: 'pending',
    orderStatus: 'pending',
    customerInfo: {
      name: 'Nguyễn Văn Kiểm Thử',
      phone: '0999999999',
      address: '120 Cầu Giấy, Hà Nội',
      note: 'Giao giờ hành chính',
    },
    items: [
      {
        productId: '65f000000000000000000101',
        name: 'ASUS ROG Swift OLED PG27AQDM',
        quantity: 1,
        price: 19990000,
        category: 'monitor',
        image: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=400&q=80',
      },
    ],
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
    ...overrides,
  };
}

export async function setupIntercepts(target, options = {}) {
  const persona = options.persona || null;
  const state = {
    loggedInUser: null,
    orders: new Map(),
    products: new Map(),
    banners: options.mockBanners || [
      {
        _id: '65f000000000000000000b01',
        title: 'ASUS ROG Swift OLED PG27AQDM',
        subtitle: 'Tần số quét 240Hz • Phản hồi 0.03ms',
        desc: 'Màn hình OLED thi đấu chuyên nghiệp.',
        badge: 'SIÊU PHẨM OLED',
        tag: 'Chính hãng',
        image: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=1200&q=80',
        imageFit: 'contain',
        removeWhiteBg: false,
        theme: 'blue',
        cta: 'Khám phá ngay',
        link: '/products',
        showSecondaryBtn: true,
        secondaryCta: 'Xem tất cả sản phẩm',
        secondaryLink: '/products',
        displayOrder: 1,
        isActive: true,
        createdAt: '2026-10-01T10:00:00.000Z',
        updatedAt: '2026-10-01T10:00:00.000Z',
      },
    ],
    users: options.mockUsers || [
      {
        _id: '65f000000000000000000u01',
        fullName: 'Super Admin',
        email: 'admin@techgear.vn',
        phone: '0901000001',
        role: 'admin',
        permissions: ['all'],
        isActive: true,
        totalSpent: 0,
        orderCount: 0,
        createdAt: '2026-09-01T00:00:00.000Z',
      },
      {
        _id: '65f000000000000000000u02',
        fullName: 'Nhân viên Kho',
        email: 'warehouse@techgear.vn',
        phone: '0902000002',
        role: 'staff',
        permissions: ['inventory'],
        isActive: true,
        totalSpent: 0,
        orderCount: 0,
        createdAt: '2026-09-02T00:00:00.000Z',
      },
      {
        _id: '65f000000000000000000u03',
        fullName: 'Nhân viên Đơn Hàng',
        email: 'orders@techgear.vn',
        phone: '0903000003',
        role: 'staff',
        permissions: ['orders'],
        isActive: true,
        totalSpent: 0,
        orderCount: 0,
        createdAt: '2026-09-03T00:00:00.000Z',
      },
      {
        _id: '65f000000000000000000u04',
        fullName: 'Auto Tester',
        email: 'test.buyer@techgear.vn',
        phone: '0999999999',
        role: 'customer',
        permissions: [],
        isActive: true,
        totalSpent: 15000000,
        orderCount: 2,
        createdAt: '2026-09-04T00:00:00.000Z',
      },
    ],
    inventoryLogs: [
      {
        _id: 'log-e2e-1',
        productName: 'ASUS ROG Swift OLED PG27AQDM',
        changeAmount: 5,
        previousStock: 7,
        newStock: 12,
        reason: 'restock',
        note: 'Nhập bổ sung kho E2E',
        performedBy: 'Nhân viên Kho',
        createdAt: '2026-10-01T08:00:00.000Z',
      },
    ],
  };

  if (Array.isArray(options.mockOrders)) {
    for (const o of options.mockOrders) {
      state.orders.set(o.orderCode, o);
      if (o._id) state.orders.set(o._id, o);
    }
  }
  if (options.mockProductBySlug) {
    for (const [slug, prod] of Object.entries(options.mockProductBySlug)) {
      state.products.set(slug, prod);
    }
  }

  const controller = {
    requests: [],
    unmockedMutationAttempts: [],
    state,
    options,
  };

  const json = (route, status, body) =>
    route.fulfill({
      status,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });

  await target.route('**/api/**', async (route) => {
    const req = route.request();
    const method = req.method().toUpperCase();
    const urlObj = new URL(req.url());
    const pathname = urlObj.pathname.replace(/^\/api/, '') || '/';
    let parsedBody = null;
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      try {
        parsedBody = req.postDataJSON();
      } catch {
        parsedBody = req.postData() || null;
      }
    }

    controller.requests.push({
      method,
      path: pathname,
      search: urlObj.search,
      url: req.url(),
      body: parsedBody,
      timestamp: Date.now(),
    });

    // Optional test-specific override
    if (typeof options.customHandler === 'function') {
      const handled = await options.customHandler({ route, req, method, pathname, urlObj, parsedBody, state, json });
      if (handled === true) return;
    }

    // 1. Auth Me / Profile
    if (method === 'GET' && pathname === '/auth/me') {
      if (options.authMeOverride) {
        return json(route, options.authMeOverride.status || 403, options.authMeOverride.body);
      }
      if (state.loggedInUser) {
        return json(route, 200, { success: true, data: state.loggedInUser });
      }
      if (persona && !persona.real && persona.user) {
        return json(route, 200, { success: true, data: persona.user });
      }
      if (!persona?.user && !options.allowRealAuthMe) {
        return json(route, 401, { success: false, message: 'Chưa đăng nhập' });
      }
      return route.continue();
    }

    // 2. Banners
    if (method === 'GET' && pathname === '/banners') {
      if (options.emptyBanners) {
        return json(route, 200, { success: true, data: [] });
      }
      if (options.mockBanners) {
        return json(route, 200, { success: true, data: state.banners });
      }
      return route.continue();
    }

    if (method === 'GET' && pathname === '/banners/admin') {
      if ((persona && !persona.real) || options.mockBanners) {
        return json(route, 200, { success: true, data: state.banners });
      }
      return route.continue();
    }

    // 3. Products GET overrides
    if (method === 'GET' && pathname === '/products') {
      if (options.productsError) {
        return json(route, options.productsError.status || 500, {
          success: false,
          message: options.productsError.message || 'Lỗi tải danh sách sản phẩm',
        });
      }
      if (options.mockProductsList) {
        return json(route, 200, {
          success: true,
          data: {
            products: options.mockProductsList,
            pagination: {
              total: options.mockProductsList.length,
              page: 1,
              limit: 12,
              totalPages: 1,
            },
          },
        });
      }
      return route.continue();
    }

    if (method === 'GET' && pathname === '/products/filters') {
      if (options.productsError) {
        return json(route, options.productsError.status || 500, {
          success: false,
          message: options.productsError.message || 'Lỗi tải bộ lọc',
        });
      }
      return route.continue();
    }

    if (method === 'GET' && pathname.startsWith('/products/')) {
      const slugOrId = pathname.slice('/products/'.length);
      if (state.products.has(slugOrId)) {
        const prod = state.products.get(slugOrId);
        return json(route, 200, {
          success: true,
          data: {
            product: prod,
            related: options.mockRelatedProducts || [createSampleProduct({ _id: '65f000000000000000000102', slug: 'related-e2e-item', name: 'Logitech G Pro X Superlight 2', category: prod.category, brand: 'Logitech', price: 3590000, discountPrice: 0 })],
          },
        });
      }
      return route.continue();
    }

    // 4. Orders GET
    if (method === 'GET' && pathname === '/orders/my-orders') {
      if (options.mockMyOrders) {
        return json(route, 200, { success: true, data: options.mockMyOrders });
      }
      if ((persona && !persona.real) || state.loggedInUser) {
        return json(route, 200, {
          success: true,
          data: Array.from(new Set(state.orders.values())),
        });
      }
      return route.continue();
    }

    if (method === 'GET' && pathname === '/orders/lookup') {
      const code = urlObj.searchParams.get('orderCode') || '';
      const phone = urlObj.searchParams.get('phone') || '';
      if (state.orders.has(code)) {
        const ord = state.orders.get(code);
        if (!phone || ord.customerInfo?.phone === phone) {
          return json(route, 200, { success: true, data: ord });
        }
        return json(route, 404, { success: false, message: 'Số điện thoại không khớp với đơn hàng' });
      }
      if (options.mockLookupMissing || code.includes('INVALID') || code.includes('E2E')) {
        return json(route, 404, { success: false, message: 'Không tìm thấy đơn hàng với thông tin đã nhập.' });
      }
      return route.continue();
    }

    if (method === 'GET' && pathname === '/orders/payment/vnpay-return') {
      if (options.vnpayReturnOverride) {
        return json(route, options.vnpayReturnOverride.status || 200, options.vnpayReturnOverride.body);
      }
      const code = urlObj.searchParams.get('vnp_ResponseCode');
      const txnRef = urlObj.searchParams.get('vnp_TxnRef') || 'TG-E2E-1001';
      if (code === '00') {
        return json(route, 200, {
          success: true,
          data: createSampleOrder({ orderCode: txnRef, paymentStatus: 'paid', orderStatus: 'processing' }),
        });
      }
      return json(route, 400, {
        success: false,
        message: 'Giao dịch thanh toán bị hủy hoặc thất bại.',
        data: createSampleOrder({ orderCode: txnRef, paymentStatus: 'failed', orderStatus: 'pending' }),
      });
    }

    if (method === 'GET' && pathname.startsWith('/orders/')) {
      const idOrCode = pathname.slice('/orders/'.length);
      if (state.orders.has(idOrCode)) {
        return json(route, 200, { success: true, data: state.orders.get(idOrCode) });
      }
      if (idOrCode.includes('INVALID') || idOrCode.includes('NONEXISTENT')) {
        return json(route, 404, { success: false, message: 'Không tìm thấy đơn hàng' });
      }
      return route.continue();
    }

    if (method === 'GET' && pathname === '/orders') {
      if ((persona && !persona.real) || options.mockAdminOrders) {
        const ordersList = options.mockAdminOrders || [
          createSampleOrder({
            _id: '65f000000000000000000901',
            orderCode: 'TG-E2E-1001',
            paymentMethod: 'ONLINE',
            paymentStatus: 'pending',
            orderStatus: 'pending',
          }),
          createSampleOrder({
            _id: '65f000000000000000000902',
            orderCode: 'TG-E2E-1002',
            paymentMethod: 'COD',
            paymentStatus: 'pending',
            orderStatus: 'processing',
            totalAmount: 2490000,
          }),
        ];
        const statusFilter = urlObj.searchParams.get('status') || '';
        const searchQ = (urlObj.searchParams.get('search') || '').toLowerCase();
        const filtered = ordersList.filter((o) => {
          if (statusFilter && o.orderStatus !== statusFilter) return false;
          if (searchQ && !o.orderCode.toLowerCase().includes(searchQ) && !o.customerInfo?.name?.toLowerCase().includes(searchQ)) {
            return false;
          }
          return true;
        });
        return json(route, 200, {
          success: true,
          data: { orders: filtered, pagination: { total: filtered.length, page: 1, limit: 50, totalPages: 1 } },
        });
      }
      return route.continue();
    }

    // 5. Admin GETs
    if (method === 'GET' && pathname.startsWith('/admin/')) {
      if (persona && !persona.real) {
        if (pathname === '/admin/inventory') {
          const lowOnly = urlObj.searchParams.get('lowStockOnly') === 'true';
          const searchQ = (urlObj.searchParams.get('search') || '').toLowerCase();
          const allProds = options.mockInventoryProducts || [
            createSampleProduct({ _id: 'inv-1', name: 'Wooting 60HE+ Magnetic', stock: 3 }),
            createSampleProduct({ _id: 'inv-2', name: 'ASUS ROG Swift OLED PG27AQDM', stock: 12 }),
          ];
          const filtered = allProds.filter((p) => {
            if (lowOnly && p.stock >= 5) return false;
            if (searchQ && !p.name.toLowerCase().includes(searchQ)) return false;
            return true;
          });
          return json(route, 200, {
            success: true,
            data: { products: filtered, recentLogs: state.inventoryLogs },
          });
        }
        if (pathname === '/admin/summary') {
          return json(route, 200, {
            success: true,
            data: {
              totalRevenue: 125000000,
              totalOrders: 42,
              totalProducts: 25,
              lowStockCount: 3,
              todayStats: { ordersCount: 4, revenue: 18500000, productsSold: 6 },
            },
          });
        }
        if (pathname === '/admin/periodic-revenue') {
          return json(route, 200, {
            success: true,
            data: [
              { label: 'Thg 1', revenue: 12000000, orders: 4 },
              { label: 'Thg 2', revenue: 18000000, orders: 6 },
              { label: 'Thg 3', revenue: 24000000, orders: 8 },
            ],
          });
        }
        if (pathname === '/admin/quarterly-revenue') {
          return json(route, 200, {
            success: true,
            data: [
              { quarter: 1, revenue: 54000000, orders: 18 },
              { quarter: 2, revenue: 62000000, orders: 21 },
              { quarter: 3, revenue: 49000000, orders: 15 },
              { quarter: 4, revenue: 71000000, orders: 24 },
            ],
          });
        }
        if (pathname === '/admin/daily-categories') {
          return json(route, 200, {
            success: true,
            data: [
              { name: 'Màn hình', quantity: 14, percent: 35 },
              { name: 'Bàn phím', quantity: 12, percent: 30 },
              { name: 'Chuột', quantity: 10, percent: 25 },
              { name: 'Tai nghe', quantity: 4, percent: 10 },
            ],
          });
        }
        if (pathname === '/admin/users') {
          const roleF = urlObj.searchParams.get('role') || '';
          const searchQ = (urlObj.searchParams.get('search') || '').toLowerCase();
          const filtered = state.users.filter((u) => {
            if (roleF && u.role !== roleF) return false;
            if (searchQ && !u.fullName.toLowerCase().includes(searchQ) && !u.email.toLowerCase().includes(searchQ)) return false;
            return true;
          });
          return json(route, 200, { success: true, data: filtered });
        }
      }
      return route.continue();
    }

    // All remaining GETs (e.g. /health) pass through safely
    if (method === 'GET') {
      return route.continue();
    }

    // =========================================================================
    // MUTATING REQUESTS (POST / PUT / PATCH / DELETE) — NEVER HIT REAL DB!
    // =========================================================================

    if (method === 'POST' && pathname === '/orders') {
      if (options.createOrderDelayMs) {
        await sleep(options.createOrderDelayMs);
      }
      if (options.createOrderError) {
        return json(route, options.createOrderError.status || 400, {
          success: false,
          message: options.createOrderError.message || 'Dữ liệu đơn hàng không hợp lệ',
        });
      }
      const orderCode = options.generatedOrderCode || `TG-E2E-${Math.floor(1000 + Math.random() * 8999)}`;
      const items = Array.isArray(parsedBody?.items) ? parsedBody.items : [];
      const subtotal = items.reduce((s, it) => s + Number(it.price || 0) * Number(it.quantity || 1), 0);
      const shippingFee = subtotal >= 1000000 || subtotal === 0 ? 0 : 30000;
      const newOrder = createSampleOrder({
        _id: `65f0000000000000000${Math.floor(10000 + Math.random() * 89999)}`,
        orderCode,
        totalAmount: subtotal + shippingFee,
        shippingFee,
        paymentMethod: parsedBody?.paymentMethod || 'COD',
        paymentStatus: 'pending',
        orderStatus: 'pending',
        customerInfo: parsedBody?.customerInfo || {},
        items,
      });
      state.orders.set(orderCode, newOrder);
      state.orders.set(newOrder._id, newOrder);
      return json(route, 201, {
        success: true,
        message: 'Đặt hàng thành công',
        data: {
          order: newOrder,
          paymentUrl: newOrder.paymentMethod === 'ONLINE' ? `/payment-qr?orderCode=${orderCode}` : null,
        },
      });
    }

    if (method === 'POST' && pathname.match(/^\/orders\/[^/]+\/notify-paid$/)) {
      const idOrCode = pathname.split('/')[2];
      const existing = state.orders.get(idOrCode) || createSampleOrder({ orderCode: idOrCode });
      const updated = { ...existing, orderStatus: 'processing', paymentStatus: 'pending' };
      state.orders.set(updated.orderCode, updated);
      if (updated._id) state.orders.set(updated._id, updated);
      return json(route, 200, {
        success: true,
        message: 'Đã ghi nhận thông báo chuyển khoản!',
        data: updated,
      });
    }

    if (method === 'POST' && pathname.match(/^\/orders\/[^/]+\/confirm-receipt$/)) {
      const idOrCode = pathname.split('/')[2];
      const existing = state.orders.get(idOrCode) || createSampleOrder({ _id: idOrCode });
      const updated = { ...existing, orderStatus: 'delivered', paymentStatus: 'paid' };
      state.orders.set(updated.orderCode, updated);
      if (updated._id) state.orders.set(updated._id, updated);
      return json(route, 200, {
        success: true,
        message: 'Xác nhận nhận hàng thành công!',
        data: updated,
      });
    }

    if (method === 'POST' && pathname.match(/^\/orders\/[^/]+\/verify-payment$/)) {
      const idOrCode = pathname.split('/')[2];
      const existing = state.orders.get(idOrCode) || createSampleOrder({ _id: idOrCode });
      const updated = { ...existing, paymentStatus: 'paid', orderStatus: 'processing' };
      state.orders.set(updated.orderCode, updated);
      return json(route, 200, {
        success: true,
        message: 'Xác nhận thanh toán thành công!',
        data: updated,
      });
    }

    if (method === 'PATCH' && pathname.match(/^\/orders\/[^/]+\/status$/)) {
      const idOrCode = pathname.split('/')[2];
      const existing = state.orders.get(idOrCode) || createSampleOrder({ _id: idOrCode });
      const nextStatus = parsedBody?.status || (existing.orderStatus === 'pending' ? 'processing' : existing.orderStatus === 'processing' ? 'shipping' : 'delivered');
      const updated = { ...existing, orderStatus: nextStatus };
      state.orders.set(updated.orderCode, updated);
      return json(route, 200, { success: true, message: 'Cập nhật trạng thái thành công', data: updated });
    }

    // Auth mutations
    if (method === 'POST' && pathname === '/auth/login') {
      if (options.loginResponse) {
        return json(route, options.loginResponse.status || 200, options.loginResponse.body);
      }
      const email = String(parsedBody?.email || '').toLowerCase();
      if (email.includes('admin')) {
        return json(route, 200, {
          success: true,
          data: {
            token: 'e2e-mock-admin-jwt',
            user: { id: 'admin-1', fullName: 'Super Admin', email, role: 'admin', permissions: ['all'] },
          },
        });
      }
      if (email.includes('warehouse')) {
        return json(route, 200, {
          success: true,
          data: {
            token: 'e2e-mock-warehouse-jwt',
            user: { id: 'wh-1', fullName: 'Nhân viên Kho', email, role: 'staff', permissions: ['inventory'] },
          },
        });
      }
      if (email.includes('orders')) {
        return json(route, 200, {
          success: true,
          data: {
            token: 'e2e-mock-orders-jwt',
            user: { id: 'ord-1', fullName: 'Nhân viên Đơn Hàng', email, role: 'staff', permissions: ['orders'] },
          },
        });
      }
      const custUser = { id: 'cust-1', fullName: 'Auto Tester', email: email || 'test.buyer@techgear.vn', phone: '0999999999', role: 'customer', permissions: [] };
      state.loggedInUser = custUser;
      return json(route, 200, {
        success: true,
        data: {
          token: 'e2e-mock-customer-jwt',
          user: custUser,
        },
      });
    }

    if (method === 'POST' && pathname === '/auth/register') {
      if (options.registerResponse) {
        return json(route, options.registerResponse.status || 400, options.registerResponse.body);
      }
      return json(route, 201, {
        success: true,
        message: 'Đăng ký thành công',
        data: {
          token: 'e2e-mock-registered-jwt',
          user: {
            id: 'cust-new-1',
            fullName: parsedBody?.fullName || 'Khách hàng mới',
            email: parsedBody?.email || 'new@techgear.vn',
            phone: parsedBody?.phone || '0912345678',
            role: 'customer',
            permissions: [],
          },
        },
      });
    }

    if (method === 'POST' && pathname === '/auth/forgot-password') {
      if (options.forgotPasswordResponse) {
        return json(route, options.forgotPasswordResponse.status || 400, options.forgotPasswordResponse.body);
      }
      return json(route, 200, {
        success: true,
        message: 'Mã xác thực OTP đã được gửi đến email của bạn.',
      });
    }

    if (method === 'POST' && pathname === '/auth/reset-password') {
      if (options.resetPasswordResponse) {
        return json(route, options.resetPasswordResponse.status || 400, options.resetPasswordResponse.body);
      }
      return json(route, 200, {
        success: true,
        message: 'Đặt lại mật khẩu thành công!',
        data: {
          token: 'e2e-mock-reset-jwt',
          user: { id: 'cust-1', fullName: 'Auto Tester', email: parsedBody?.email || 'test.buyer@techgear.vn', role: 'customer', permissions: [] },
        },
      });
    }

    if (method === 'PUT' && pathname === '/auth/profile') {
      if (options.profileUpdateResponse) {
        return json(route, options.profileUpdateResponse.status || 400, options.profileUpdateResponse.body);
      }
      return json(route, 200, {
        success: true,
        message: 'Cập nhật hồ sơ thành công',
        data: {
          ...(persona?.user || {}),
          fullName: parsedBody?.fullName || 'Auto Tester',
          phone: parsedBody?.phone || '0999999999',
        },
      });
    }

    // Chat AI
    if (method === 'POST' && pathname === '/chat') {
      if (options.chatError) {
        return json(route, options.chatError.status || 500, {
          success: false,
          message: options.chatError.message || 'Hệ thống AI đang bận, vui lòng thử lại.',
        });
      }
      if (options.chatResponse) {
        return json(route, 200, options.chatResponse);
      }
      const recSlug = options.recommendedProductSlug || 'asus-rog-swift-oled-pg27aqdm-e2e';
      return json(route, 200, {
        success: true,
        data: {
          reply: 'Gợi ý phù hợp cho bạn: **ASUS ROG Swift OLED PG27AQDM** với tần số quét **240Hz** và thời gian phản hồi **0.03ms**.',
          recommendedProducts: [
            {
              name: options.recommendedProductName || 'ASUS ROG Swift OLED PG27AQDM',
              slug: recSlug,
              brand: 'ASUS ROG',
              category: 'monitor',
              price: 21990000,
              discountPrice: 19990000,
              image: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=400&q=80',
              stock: 10,
            },
          ],
        },
      });
    }

    // Admin Products & Stock
    if (method === 'PATCH' && pathname.match(/^\/products\/[^/]+\/stock$/)) {
      const id = pathname.split('/')[2];
      const delta = Number(parsedBody?.changeAmount || 0);
      if (options.stockAdjustError) {
        return json(route, options.stockAdjustError.status || 400, {
          success: false,
          message: options.stockAdjustError.message || 'Số lượng điều chỉnh không hợp lệ',
        });
      }
      return json(route, 200, {
        success: true,
        message: 'Cập nhật tồn kho thành công',
        data: { _id: id, stock: Math.max(0, 10 + delta) },
      });
    }

    if (method === 'PATCH' && pathname.match(/^\/products\/[^/]+\/hot$/)) {
      const id = pathname.split('/')[2];
      return json(route, 200, {
        success: true,
        data: { _id: id, isHot: Boolean(parsedBody?.isHot), hotOrder: parsedBody?.hotOrder ?? 1 },
      });
    }

    if (method === 'PATCH' && pathname === '/products/hot/reorder') {
      return json(route, 200, { success: true, message: 'Cập nhật thứ tự HOT thành công' });
    }

    if (method === 'POST' && pathname === '/products') {
      const created = createSampleProduct({ _id: `prod-e2e-${Date.now()}`, ...parsedBody });
      return json(route, 201, { success: true, data: created });
    }

    if (method === 'PUT' && pathname.startsWith('/products/')) {
      const id = pathname.split('/')[2];
      return json(route, 200, { success: true, data: createSampleProduct({ _id: id, ...parsedBody }) });
    }

    if (method === 'DELETE' && pathname.startsWith('/products/')) {
      return json(route, 200, { success: true, message: 'Đã xóa sản phẩm' });
    }

    // Banners mutations
    if (method === 'POST' && pathname === '/banners') {
      const created = { _id: `banner-e2e-${Date.now()}`, ...parsedBody, displayOrder: state.banners.length + 1 };
      state.banners.push(created);
      return json(route, 201, { success: true, data: created });
    }

    if (method === 'PUT' && pathname.startsWith('/banners/')) {
      const id = pathname.split('/')[2];
      return json(route, 200, { success: true, data: { _id: id, ...parsedBody } });
    }

    if (method === 'PATCH' && pathname === '/banners/reorder') {
      return json(route, 200, { success: true, message: 'Đã cập nhật thứ tự banner' });
    }

    if (method === 'DELETE' && pathname.startsWith('/banners/')) {
      return json(route, 200, { success: true, message: 'Đã xóa banner' });
    }

    // Admin users mutations
    if (method === 'POST' && pathname === '/admin/users/staff') {
      const created = {
        _id: `user-e2e-${Date.now()}`,
        ...parsedBody,
        isActive: true,
        totalSpent: 0,
        orderCount: 0,
        createdAt: new Date().toISOString(),
      };
      state.users.push(created);
      return json(route, 201, { success: true, message: 'Tạo nhân viên thành công', data: created });
    }

    if (method === 'PATCH' && pathname.startsWith('/admin/users/')) {
      if (options.userPatchError) {
        return json(route, options.userPatchError.status || 400, {
          success: false,
          message: options.userPatchError.message || 'Không thể tự khóa tài khoản của chính mình',
        });
      }
      const id = pathname.split('/')[3];
      const existing = state.users.find((u) => u._id === id) || { _id: id };
      return json(route, 200, { success: true, data: { ...existing, ...parsedBody } });
    }

    // Upload mock
    if (method === 'POST' && pathname === '/upload') {
      return json(route, 200, {
        success: true,
        data: { url: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=800&q=80' },
      });
    }

    // Safety Guard: block ANY unknown mutation from reaching backend/MongoDB!
    controller.unmockedMutationAttempts.push({ method, path: pathname, url: req.url() });
    return json(route, 403, {
      success: false,
      message: `E2E Mutation Guard blocked unmocked ${method} ${pathname}`,
    });
  });

  return controller;
}
