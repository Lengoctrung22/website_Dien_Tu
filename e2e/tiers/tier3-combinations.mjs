import {
  assert,
  assertMonitorsClean,
  checkBoxesOverlap,
  checkFixedOverlayCoversControls,
  measureElementContrast,
  measurePageMetrics,
} from '../lib/assertions.mjs';
import { createSampleOrder, createSampleProduct } from '../lib/intercept.mjs';
import { findThemeToggle, openTestPage } from '../lib/helpers.mjs';

export function getTier3Tests() {
  return [
    {
      id: 'T3-01',
      feature: 'F1+F2+F3+F6+F14',
      name: 'Toggle ThemeToggle on /, verify F3 Footer & Policy modal in Light mode, and persist across /products, /cart, /admin',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin' });
        try {
          await t.goto('/');
          const toggle = await findThemeToggle(t.page);
          assert(toggle !== null, 'ThemeToggle missing in Storefront Header');
          await toggle.click();
          await t.page.waitForTimeout(150);

          // F3: Footer assurances & Policy modal in Light mode
          const warrantyBtn = t.page
            .locator('footer button')
            .filter({ hasText: /Chính sách bảo hành 24 tháng/i })
            .first();
          await warrantyBtn.scrollIntoViewIfNeeded();
          await warrantyBtn.click();
          const policyDialog = t.page.getByRole('dialog');
          await policyDialog.waitFor({ state: 'visible', timeout: 5000 });
          const policyText = await policyDialog.innerText();
          assert(
            policyText.includes('Chính sách bảo hành 24 tháng'),
            `Policy dialog missing expected title: ${policyText}`
          );

          const mLight = await measurePageMetrics(t.page, 'light');
          assert(mLight.canvasOk, `Light canvas not applied on /: ${mLight.bodyBgRaw}`);
          assert(mLight.footerMomoPresent === false, 'Footer still contains MoMo badge/copy');
          assert(mLight.footerDeadLinks === 0, `Footer contains ${mLight.footerDeadLinks} dead # links`);
          assert(mLight.horizontalOverflow === false, 'Horizontal overflow on / in Light mode');
          assert(mLight.whiteOnWhiteHeadings === 0, `White-on-white headings on /: ${JSON.stringify(mLight.whiteOnWhiteSamples)}`);

          await policyDialog.getByRole('button', { name: 'Đã hiểu' }).click();
          await policyDialog.waitFor({ state: 'hidden', timeout: 5000 });

          for (const route of ['/products', '/cart', '/admin']) {
            await t.goto(route);
            const isDark = await t.page.evaluate(() => document.documentElement.classList.contains('dark'));
            assert(isDark === false, `Theme did not persist as light on ${route}`);
          }
          const adminToggle = await findThemeToggle(t.page);
          assert(adminToggle !== null, 'ThemeToggle missing in Admin shell');
          await adminToggle.click();
          await t.page.waitForTimeout(150);
          const isDarkBack = await t.page.evaluate(() => document.documentElement.classList.contains('dark'));
          assert(isDarkBack === true, 'Admin ThemeToggle did not switch back to dark');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T3-02',
      feature: 'F2+F7+F8',
      name: 'Header search -> /products?search -> filter/sort -> ProductCard -> /products/[slug]',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          await t.page.keyboard.press('Control+k');
          const searchIn = t.page.locator('header input[type="text"], header input[type="search"]').first();
          await searchIn.fill('a');
          await searchIn.press('Enter');
          await t.page.waitForURL(/\/products\?search=a/, { timeout: 8000 });
          await t.page.waitForTimeout(300);
          const sortSel = t.page.locator('main select').filter({ hasText: /Mới nhất/i }).first();
          await sortSel.selectOption('price_asc');
          await t.page.waitForURL(/sortBy=price_asc/, { timeout: 5000 });
          await t.page.waitForTimeout(300);
          const m = await measurePageMetrics(t.page, 'dark');
          assert(m.blackTextOnDarkCount === 0, `/products dark contrast failure: ${JSON.stringify(m.blackTextSamples)}`);
          const firstCard = t.page.locator('main a[href^="/products/"]').first();
          await firstCard.waitFor({ state: 'visible', timeout: 8000 });
          await firstCard.click();
          await t.page.waitForURL(/\/products\/.+/, { timeout: 8000 });
          await t.page.locator('main h1').waitFor({ state: 'visible', timeout: 8000 });
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T3-03',
      feature: 'F6+F7+F8',
      name: 'Home QuickFilterBar -> /products URL & active chips -> dismiss chip updates results -> F8 ProductCard detail',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          const collisions = await checkFixedOverlayCoversControls(t.page);
          assert(collisions.length === 0, `ChatWidget/overlay covers QuickFilterBar: ${JSON.stringify(collisions)}`);
          const catSel = t.page.locator('main form select').first();
          await catSel.selectOption('keyboard');
          await t.page.locator('main form button[type="submit"]').click();
          await t.page.waitForURL(/\/products\?.*category=keyboard/, { timeout: 8000 });

          await t.page.locator('main').getByText('Danh mục: Bàn phím cơ').waitFor({ state: 'visible', timeout: 8000 });
          const reqStart = t.api.requests.length;
          const chip = t.page.locator('main button[title*="Xóa lọc" i], main button[aria-label*="Xóa lọc" i]').first();
          await Promise.all([
            t.page.waitForResponse(
              (res) => {
                const u = new URL(res.url());
                return u.pathname === '/api/products' && !u.searchParams.has('category') && res.status() === 200;
              },
              { timeout: 8000 }
            ),
            chip.click(),
          ]);
          await t.page.waitForURL((u) => !u.searchParams.get('category'), { timeout: 5000 });
          const refetchedWithoutCategory = t.api.requests
            .slice(reqStart)
            .some((r) => r.method === 'GET' && r.path === '/products' && !r.search.includes('category=keyboard'));
          assert(refetchedWithoutCategory, 'Dismissing category chip did not re-fetch GET /products without category=keyboard');

          const firstCard = t.page.locator('main a[href^="/products/"]').first();
          await firstCard.waitFor({ state: 'visible', timeout: 8000 });
          assert((await t.page.locator('main a[href^="/products/"]').count()) > 0, 'Catalog returned 0 products after dismissing chip');
          await firstCard.click();
          await t.page.waitForURL(/\/products\/.+/, { timeout: 8000 });
          await t.page.locator('main h1').waitFor({ state: 'visible', timeout: 8000 });
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T3-04',
      feature: 'F8+F9+F2',
      name: 'Product detail increment qty to 2 -> Add to Cart -> Header badge updates -> /cart subtotal reflects qty 2',
      async run(ctx) {
        const prod = ctx.sampleProducts.find((p) => p.stock >= 2) || createSampleProduct({ stock: 5 });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          intercept: { mockProductBySlug: { [prod.slug]: prod } },
        });
        try {
          await t.goto(`/products/${prod.slug}`);
          await t.page.waitForTimeout(300);
          await t.page.getByRole('button', { name: 'Tăng số lượng', exact: true }).click();
          await t.page.getByRole('button', { name: /thêm vào giỏ/i }).click();
          await t.page.waitForTimeout(250);
          const badge = await t.page.locator('header a[href="/cart"]').first().innerText();
          assert(badge.includes('2'), `Expected header badge "2", got "${badge}"`);
          await t.goto('/cart');
          await t.page.getByLabel(`Số lượng ${prod.name}`, { exact: true }).waitFor({ state: 'visible', timeout: 8000 });
          const m = await measurePageMetrics(t.page, 'dark');
          assert(m.blackTextOnDarkCount === 0, `/cart dark contrast error: ${JSON.stringify(m.blackTextSamples)}`);

          const unitPrice = prod.discountPrice > 0 ? prod.discountPrice : prod.price;
          const expectedFormatted = new Intl.NumberFormat('vi-VN').format(unitPrice * 2);
          const cartText = await t.page.locator('main').innerText();
          assert(cartText.includes(prod.name), `/cart missing product name "${prod.name}"`);
          const qtyText = (await t.page.getByLabel(`Số lượng ${prod.name}`, { exact: true }).innerText()).trim();
          assert(qtyText === '2', `Expected /cart quantity "2", got "${qtyText}"`);
          assert(cartText.includes(expectedFormatted), `/cart subtotal missing expected "${expectedFormatted}"`);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T3-05',
      feature: 'F9+F10',
      name: '/cart below 1M -> increment past 1M freeship -> /checkout summary matches freeship total',
      async run(ctx) {
        const item = createSampleProduct({ _id: 'p600', price: 600000, discountPrice: 0, stock: 5 });
        const t = await openTestPage(ctx, { theme: 'dark', cartItems: [{ product: item, quantity: 1 }] });
        try {
          await t.goto('/cart');
          await t.page.getByLabel(`Số lượng ${item.name}`, { exact: true }).waitFor({ state: 'visible', timeout: 8000 });
          const m = await measurePageMetrics(t.page, 'dark');
          assert(m.blackTextOnDarkCount === 0, `/cart dark contrast error: ${JSON.stringify(m.blackTextSamples)}`);

          const preCartTxt = await t.page.locator('main').innerText();
          assert(preCartTxt.includes('30.000'), `Pre-increment /cart missing 30.000 shipping fee: ${preCartTxt}`);
          assert(preCartTxt.includes('630.000'), `Pre-increment /cart missing 630.000 total: ${preCartTxt}`);

          await t.page.getByRole('button', { name: `Tăng số lượng ${item.name}` }).click();
          await t.page.waitForFunction(
            (name) => {
              const el = document.querySelector(`[aria-label="Số lượng ${name}"]`);
              return el && el.textContent?.trim() === '2';
            },
            item.name,
            { timeout: 5000 }
          );
          await t.page.waitForTimeout(150);

          const postCartTxt = await t.page.locator('main').innerText();
          const cartShipRow = t.page.locator('main div').filter({ hasText: /^Phí vận chuyển:\s*Miễn phí$/i });
          assert((await cartShipRow.count()) > 0, 'Post-increment /cart shipping row did not show "Miễn phí"');
          assert(postCartTxt.includes('1.200.000') && !postCartTxt.includes('1.230.000'), `Post-increment /cart total mismatch: ${postCartTxt}`);

          await t.page.locator('main a[href="/checkout"]').click();
          await t.page.waitForURL(/\/checkout/, { timeout: 8000 });
          await t.page.locator('main').getByText(/Phí vận chuyển:/i).waitFor({ state: 'visible', timeout: 8000 });

          const shipRow = t.page.locator('main div').filter({ hasText: /^Phí vận chuyển:\s*Miễn phí$/i });
          assert((await shipRow.count()) > 0, 'Checkout shipping row did not show "Miễn phí" after incrementing in cart');
          const checkoutTxt = await t.page.locator('main').innerText();
          assert(
            /1\.200\.000/.test(checkoutTxt) && !/1\.230\.000/.test(checkoutTxt),
            `Checkout total did not match freeship 1.200.000₫: ${checkoutTxt}`
          );
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T3-06',
      feature: 'F8+F10',
      name: 'Mua ngay on /products/[slug] lands immediately on /checkout with populated order summary',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto(`/products/${prod.slug}`);
          await t.page.waitForTimeout(300);
          await t.page.getByRole('button', { name: /mua ngay/i }).click();
          await t.page.waitForURL(/\/checkout/, { timeout: 8000 });
          const checkoutTxt = await t.page.locator('main').innerText();
          assert(checkoutTxt.includes(prod.name), 'Checkout missing Mua ngay item');
          assert(checkoutTxt.includes('Tổng thanh toán:'), 'Checkout missing order summary total');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T3-07',
      feature: 'F13+F10+F12',
      name: 'Customer login -> /checkout auto-fills profile -> /profile renders history with high contrast',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const histOrder = createSampleOrder({ orderCode: 'TG-E2E-HIST1', orderStatus: 'pending' });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          persona: 'customer',
          cartItems: [{ product: prod, quantity: 1 }],
          intercept: { mockMyOrders: [histOrder] },
        });
        try {
          await t.goto('/checkout');
          await t.page.locator('#checkout-name').waitFor({ state: 'visible', timeout: 8000 });
          const nameVal = await t.page.locator('#checkout-name').inputValue();
          const phoneVal = await t.page.locator('#checkout-phone').inputValue();
          assert(
            nameVal.length > 0 && nameVal === (t.persona.user?.fullName || ''),
            `Customer name mismatch on /checkout: expected "${t.persona.user?.fullName}", got "${nameVal}"`
          );
          assert(
            phoneVal === (t.persona.user?.phone || ''),
            `Customer phone mismatch on /checkout: expected "${t.persona.user?.phone || ''}", got "${phoneVal}"`
          );

          await t.goto('/profile');
          await t.page.locator('main').getByText('TG-E2E-HIST1').waitFor({ state: 'visible', timeout: 8000 });
          const profileTxt = await t.page.locator('main').innerText();
          assert(profileTxt.includes('TG-E2E-HIST1'), '/profile missing seeded order TG-E2E-HIST1');
          assert(profileTxt.includes('Chờ xác nhận'), '/profile missing pending badge "Chờ xác nhận"');
          const m = await measurePageMetrics(t.page, 'dark');
          assert(m.blackTextOnDarkCount === 0, `/profile dark contrast error: ${JSON.stringify(m.blackTextSamples)}`);

          // Also verify Light mode pending badge contrast (M6.0.1 >= 4.5:1)
          const themeToggle = await findThemeToggle(t.page);
          assert(themeToggle !== null, 'Header missing ThemeToggle on /profile');
          await themeToggle.click();
          await t.page.waitForTimeout(150);
          const pendingBadge = t.page.locator('main span').filter({ hasText: /^Chờ xác nhận$/ }).first();
          const badgeContrast = await measureElementContrast(pendingBadge);
          assert(
            badgeContrast.visible && badgeContrast.ratio >= 4.5,
            `Light mode pending badge contrast < 4.5: ${JSON.stringify(badgeContrast)}`
          );
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T3-08',
      feature: 'F10+F11',
      name: '/checkout ONLINE -> POST /orders -> /payment-qr?orderCode= with tg_order_phone_ saved',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, {
          theme: 'dark',
          cartItems: [{ product: prod, quantity: 1 }],
          intercept: { generatedOrderCode: 'TG-E2E-ONL1' },
        });
        try {
          await t.goto('/checkout');
          const inputs = t.page.locator('main form input');
          await inputs.nth(0).fill('Nguyễn Online');
          await inputs.nth(1).fill('0977665544');
          await inputs.nth(2).fill('Hà Nội');
          await t.page.getByText(/VietQR|Chuyển khoản/i).first().click();
          await t.page.getByRole('button', { name: /hoàn tất|đặt hàng/i }).click();
          await t.page.waitForURL(/\/payment-qr\?orderCode=TG-E2E-ONL1/, { timeout: 10000 });
          const postOrderReq = t.api.requests.find((r) => r.method === 'POST' && r.path === '/orders');
          assert(postOrderReq?.body?.paymentMethod === 'ONLINE', 'POST /orders missing paymentMethod=ONLINE');
          await t.page.locator('main').getByText(/TG-E2E-ONL1/).first().waitFor({ state: 'visible', timeout: 8000 });
          const phoneStored = await t.page.evaluate(() => sessionStorage.getItem('tg_order_phone_TG-E2E-ONL1'));
          assert(phoneStored === '0977665544', 'tg_order_phone_ not stored');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T3-09',
      feature: 'F11+F5+F12',
      name: '/payment-qr copy STK + mode toggle + notify-paid -> /payment-result -> /order-tracking link',
      async run(ctx) {
        const ord = createSampleOrder({ orderCode: 'TG-E2E-FLOW1' });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          sessionStorageItems: { 'tg_order_phone_TG-E2E-FLOW1': '0999999999' },
          intercept: { mockOrders: [ord] },
        });
        try {
          await t.goto('/payment-qr?orderCode=TG-E2E-FLOW1');
          await t.page.getByRole('button', { name: /sao chép stk/i }).click();
          await t.page.getByRole('button', { name: /đã chép/i }).waitFor({ state: 'visible', timeout: 5000 });
          await t.page.getByText(/Đã sao chép số tài khoản/i).waitFor({ state: 'visible', timeout: 5000 });
          const hasBounce = await t.page.evaluate(() =>
            Array.from(document.querySelectorAll('*')).some((e) => (getComputedStyle(e).animationName || '').toLowerCase().includes('bounce'))
          );
          assert(!hasBounce, 'Copy toast uses animate-bounce');

          const staticQrBtn = t.page.getByRole('button', { name: /Mã QR MB Bank/i });
          await staticQrBtn.click();
          assert((await staticQrBtn.getAttribute('aria-pressed')) === 'true', 'Mã QR MB Bank toggle not pressed');
          await t.page.locator('img[src="/qr-payment.jpg"]').waitFor({ state: 'visible', timeout: 5000 });

          const dynamicQrBtn = t.page.getByRole('button', { name: /VietQR tự điền/i });
          await dynamicQrBtn.click();
          assert((await dynamicQrBtn.getAttribute('aria-pressed')) === 'true', 'VietQR tự điền toggle not restored');

          await t.page.getByRole('button', { name: /đã chuyển khoản/i }).click();
          await t.page.waitForURL(/\/payment-result\?orderCode=TG-E2E-FLOW1&notified=true/, { timeout: 10000 });
          const sparklesCount = await t.page.locator('main svg.lucide-sparkles').count();
          assert(sparklesCount === 0, 'Payment result uses decorative Sparkles');

          const trackLink = t.page.locator('main a[href*="/order-tracking"]').first();
          await trackLink.waitFor({ state: 'visible', timeout: 5000 });
          await trackLink.click();
          await t.page.waitForURL(/\/order-tracking\?orderCode=TG-E2E-FLOW1/, { timeout: 8000 });
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T3-10',
      feature: 'F10+F12',
      name: '/checkout COD -> POST /orders -> /order-tracking auto-lookup populates clean timeline',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, {
          theme: 'dark',
          cartItems: [{ product: prod, quantity: 1 }],
          intercept: { generatedOrderCode: 'TG-E2E-COD2' },
        });
        try {
          await t.goto('/checkout');
          const inputs = t.page.locator('main form input');
          await inputs.nth(0).fill('Nguyễn COD');
          await inputs.nth(1).fill('0966554433');
          await inputs.nth(2).fill('TP HCM');
          await t.page.getByRole('button', { name: /hoàn tất|đặt hàng/i }).click();
          await t.page.waitForURL(/\/order-tracking\?orderCode=TG-E2E-COD2/, { timeout: 10000 });
          await t.page.locator('main').getByText('Tiếp nhận đơn').nth(1).waitFor({ state: 'visible', timeout: 8000 });

          assert(
            t.api.requests.some((r) => r.method === 'GET' && r.path === '/orders/lookup'),
            'GET /orders/lookup did not fire on /order-tracking redirect'
          );
          const m = await measurePageMetrics(t.page, 'dark');
          assert(!m.aiCopyMatches.includes('TELEMETRY'), 'Order tracking still displays REALTIME LOGISTICS TELEMETRY');

          const mainText = await t.page.locator('main').innerText();
          assert(mainText.includes('TG-E2E-COD2'), 'Auto-lookup did not show COD order code');
          assert(mainText.includes(prod.name), `Auto-lookup did not render order item "${prod.name}"`);
          for (const stepLabel of ['Tiếp nhận đơn', 'Đóng gói & kiểm tra', 'Xuất kho', 'Đang giao hàng', 'Đã nhận hàng']) {
            assert(mainText.includes(stepLabel), `Order tracking timeline missing step "${stepLabel}"`);
          }
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T3-11',
      feature: 'F4+F8',
      name: 'Open ChatWidget -> prompt -> click inline product card -> navigates to /products/[slug]',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, {
          theme: 'dark',
          viewport: 'mobile',
          intercept: { recommendedProductSlug: prod.slug, recommendedProductName: prod.name },
        });
        try {
          await t.goto('/');
          const collisions = await checkFixedOverlayCoversControls(t.page);
          assert(collisions.length === 0, `ChatWidget covers controls on mobile load: ${JSON.stringify(collisions)}`);
          await t.page.getByRole('button', { name: /tư vấn|chat|trợ lý|hỗ trợ/i }).last().click();
          const dialog = t.page.getByRole('dialog');
          await dialog.getByRole('button', { name: /Màn hình OLED 240Hz/i }).click();
          const cardLink = dialog.locator(`a[href="/products/${prod.slug}"]`).first();
          await cardLink.waitFor({ state: 'visible', timeout: 5000 });
          assert(
            t.api.requests.some((r) => r.method === 'POST' && r.path === '/chat'),
            'POST /chat request not recorded'
          );
          await cardLink.click();
          await t.page.waitForURL(new RegExp(`/products/${prod.slug}`), { timeout: 8000 });
          await t.page.locator('main h1').waitFor({ state: 'visible', timeout: 8000 });
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T3-12',
      feature: 'F4+F1+F2',
      name: 'Mobile Header drawer + ThemeToggle + ChatWidget interoperability without overlap/z-index trap',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', viewport: 'mobile' });
        try {
          await t.goto('/');
          await t.page.getByRole('button', { name: /mở menu/i }).click();
          const mobileNav = t.page.locator('nav[aria-label="Menu di động"]');
          await mobileNav.waitFor({ state: 'visible', timeout: 5000 });

          const drawerToggle = mobileNav.locator('button[title*="giao diện" i]').first();
          await drawerToggle.click();
          await t.page.waitForTimeout(150);
          const isLightDrawer = await t.page.evaluate(() => !document.documentElement.classList.contains('dark'));
          assert(isLightDrawer, 'ThemeToggle inside mobile drawer did not switch to light');

          await t.page.getByRole('button', { name: /đóng menu/i }).click();
          await mobileNav.waitFor({ state: 'hidden', timeout: 5000 });

          await t.page.getByRole('button', { name: /tư vấn|chat|trợ lý|hỗ trợ/i }).last().click();
          const dialog = t.page.getByRole('dialog');
          await dialog.waitFor({ state: 'visible', timeout: 5000 });
          await t.page.waitForTimeout(250);
          const isLight = await t.page.evaluate(() => !document.documentElement.classList.contains('dark'));
          assert(isLight, 'Light theme did not persist with ChatWidget open');

          const overlap = await checkBoxesOverlap(t.page.locator('header').first(), dialog);
          assert(!overlap.overlaps, `Header overlaps ChatWidget dialog: ${JSON.stringify(overlap)}`);
          const m = await measurePageMetrics(t.page, 'light');
          assert(m.horizontalOverflow === false, `Horizontal overflow on mobile with ChatWidget open: ${m.scrollWidth} > ${m.clientWidth}`);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T3-13',
      feature: 'F13+F14+F15',
      name: 'Orders RBAC: orders@techgear.vn sees OrdersDashboard & /admin/orders, AccessDenied on /admin/inventory',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'orders' });
        try {
          await t.goto('/admin');
          await t.page.locator('main h1').waitFor({ state: 'visible', timeout: 8000 });
          const dashTitle = await t.page.locator('main h1').innerText();
          assert(/Bàn làm việc xử lý đơn hàng/i.test(dashTitle), `Expected OrdersDashboard title, got "${dashTitle}"`);
          await t.page.locator('main').getByText(/TG-E2E-1001/).first().waitFor({ state: 'visible', timeout: 8000 });
          assert((await findThemeToggle(t.page)) !== null, 'Admin layout missing ThemeToggle');
          await t.goto('/admin/orders');
          await t.page.waitForTimeout(300);
          assert((await t.page.locator('main').innerText()).includes('TG-E2E-1001'), 'Orders staff could not view /admin/orders');
          await t.goto('/admin/inventory');
          await t.page.waitForTimeout(300);
          assert(/không có quyền/i.test(await t.page.locator('body').innerText()), 'Orders staff not blocked on /admin/inventory');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T3-14',
      feature: 'F13+F14+F15',
      name: 'Warehouse RBAC: warehouse@techgear.vn sees WarehouseDashboard & /admin/inventory without 3-card banner',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'warehouse', viewport: 'mobile' });
        try {
          await t.goto('/admin');
          await t.page.locator('main h1').waitFor({ state: 'visible', timeout: 8000 });
          const dashTitle = await t.page.locator('main h1').innerText();
          assert(/Bàn làm việc kho hàng/i.test(dashTitle), `Expected WarehouseDashboard title, got "${dashTitle}"`);
          const mDash = await measurePageMetrics(t.page, 'dark');
          assert(mDash.horizontalOverflow === false, `Horizontal overflow on WarehouseDashboard mobile: ${mDash.scrollWidth} > ${mDash.clientWidth}`);

          await t.goto('/admin/inventory');
          await t.page.locator('main h1').waitFor({ state: 'visible', timeout: 8000 });
          const invTitle = await t.page.locator('main h1').innerText();
          assert(/Quản lý kho hàng/i.test(invTitle), `Expected /admin/inventory heading, got "${invTitle}"`);
          assert((await t.page.locator('main a[href="/admin"]').count()) === 0, 'Redundant 3-card banner still rendered on /admin/inventory');
          assert((await t.page.locator('main').innerText()).includes('Wooting 60HE+ Magnetic'), 'Inventory table missing Wooting 60HE+ Magnetic');

          await t.goto('/admin/users');
          await t.page.waitForTimeout(300);
          assert(/không có quyền/i.test(await t.page.locator('body').innerText()), 'Warehouse staff not blocked on /admin/users');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T3-15',
      feature: 'F14+F15+F16+F17',
      name: 'SuperAdmin navigates across all 6 /admin routes cleanly with 0 black-on-dark and clean copy',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin' });
        try {
          for (const r of ['/admin', '/admin/orders', '/admin/inventory', '/admin/products', '/admin/banners', '/admin/users']) {
            await t.goto(r);
            await t.page.locator('main h1').waitFor({ state: 'visible', timeout: 8000 });
            const m = await measurePageMetrics(t.page, 'dark');
            assert(m.blackTextOnDarkCount === 0, `${r} blackTextOnDark=${m.blackTextOnDarkCount}`);
            assert(m.aiCopyMatches.length === 0, `${r} prohibited copy: ${m.aiCopyMatches.join(', ')}`);
            assert(m.horizontalOverflow === false, `${r} horizontal overflow: ${m.scrollWidth} > ${m.clientWidth}`);
            assert(m.canvasOk, `${r} dark canvas mismatch: ${m.canvasBg}`);
            assert(!/không có quyền/i.test(await t.page.locator('main').innerText()), `${r} unexpectedly showed AccessDenied to superadmin`);
          }
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T3-16',
      feature: 'F16+F6',
      name: '/admin/products HOT toggle interacts with PATCH /products/:id/hot and / renders Hot section',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin' });
        try {
          await t.goto('/admin/products');
          await t.page.waitForTimeout(350);
          const hotBtn = t.page.locator('main table button[title*="HOT" i]').first();
          await hotBtn.click();
          await t.page.waitForTimeout(200);
          assert(t.api.requests.some((r) => r.method === 'PATCH' && r.path.includes('/hot')), 'HOT toggle API not called');
          await t.goto('/');
          const hotSection = t.page.locator('section').filter({ hasText: /Sản Phẩm HOT Bán Chạy Nhất/i }).first();
          await hotSection.locator('a[href^="/products/"]').first().waitFor({ state: 'visible', timeout: 8000 });
          assert((await hotSection.locator('a[href^="/products/"]').count()) > 0, 'Home Hot section missing product cards');
          assert(await hotSection.locator('a[href="/products?isHot=true"]').isVisible(), 'Home Hot section missing Xem tất cả HOT link');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T3-17',
      feature: 'F17+F6',
      name: '/admin/banners Studio preview & presets operate without excessive preview height or Sparkles',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin' });
        try {
          await t.goto('/admin/banners');
          await t.page.waitForTimeout(350);
          assert((await t.page.locator('svg.lucide-sparkles').count()) === 0, 'Banner Studio list page uses decorative Sparkles');
          await t.page.getByRole('button', { name: /tạo banner|thêm banner/i }).first().click();
          await t.page.waitForTimeout(250);
          const formInputBox = await t.page.locator('form input, form textarea').first().boundingBox();
          assert(formInputBox && formInputBox.y < 600, `Banner Studio form pushed down by preview to y=${formInputBox?.y}`);

          await t.page.getByRole('button', { name: /Xanh Ngọc Aurora/i }).click();
          await t.page.getByRole('button', { name: 'Màn hình', exact: true }).first().click();
          const linkVal = await t.page.getByLabel(/Đường dẫn nút chính/i).inputValue();
          assert(linkVal === '/products?category=monitor', `Quick link preset did not set "/products?category=monitor", got "${linkVal}"`);

          await t.page.getByRole('button', { name: /^Mobile$/i }).click();
          await t.page.getByText('Khung Mobile (380px)').waitFor({ state: 'visible', timeout: 5000 });
          assert((await t.page.locator('svg.lucide-sparkles').count()) === 0, 'Banner Studio modal uses decorative Sparkles');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T3-18',
      feature: 'F5+F9+F12+F16',
      name: 'ConfirmDialog consistency across /cart clearCart, /order-tracking confirm-receipt, and /admin/products delete',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const ord = createSampleOrder({ orderCode: 'TG-E2E-CONF', orderStatus: 'shipping' });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          persona: 'superadmin',
          cartItems: [{ product: prod, quantity: 1 }],
          intercept: { mockOrders: [ord] },
        });
        try {
          await t.goto('/cart');
          await t.page.getByRole('button', { name: /xóa toàn bộ giỏ/i }).click();
          await t.page.waitForTimeout(150);
          assert(t.monitors.dialogs.length === 0, 'Cart used native confirm()');
          const cartDlg = t.page.locator('[role="alertdialog"], [role="dialog"]').first();
          await cartDlg.waitFor({ state: 'visible', timeout: 5000 });
          assert((await cartDlg.innerText()).includes('Xóa toàn bộ giỏ hàng?'), 'Cart ConfirmDialog missing expected title');
          await cartDlg.getByRole('button', { name: /giữ lại/i }).click();
          await cartDlg.waitFor({ state: 'hidden', timeout: 5000 });

          await t.goto('/order-tracking?orderCode=TG-E2E-CONF&phone=0999999999');
          await t.page.waitForTimeout(300);
          await t.page.getByRole('button', { name: /đã nhận được hàng/i }).click();
          await t.page.waitForTimeout(150);
          assert(t.monitors.dialogs.length === 0, 'Order tracking used native confirm()');
          const trackDlg = t.page.locator('[role="alertdialog"], [role="dialog"]').first();
          await trackDlg.waitFor({ state: 'visible', timeout: 5000 });
          assert((await trackDlg.innerText()).includes('Xác nhận đã nhận được hàng?'), 'Order tracking ConfirmDialog missing expected title');
          await trackDlg.getByRole('button', { name: /chưa nhận/i }).click();
          await trackDlg.waitFor({ state: 'hidden', timeout: 5000 });

          await t.goto('/admin/products');
          await t.page.waitForTimeout(350);
          await t.page.locator('main table button[title*="Xóa" i]').first().click();
          await t.page.waitForTimeout(150);
          assert(t.monitors.dialogs.length === 0, 'Admin products used native confirm()');
          const prodDlg = t.page.locator('[role="alertdialog"], [role="dialog"]').first();
          await prodDlg.waitFor({ state: 'visible', timeout: 5000 });
          assert((await prodDlg.innerText()).includes('Xác nhận xóa sản phẩm'), 'Admin products ConfirmDialog missing expected title');
          await prodDlg.getByRole('button', { name: /hủy/i }).click();
          await prodDlg.waitFor({ state: 'hidden', timeout: 5000 });
        } finally {
          await t.close();
        }
      },
    },
  ];
}
