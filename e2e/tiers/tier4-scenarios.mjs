import fs from 'node:fs';
import {
  assert,
  assertMonitorsClean,
  checkFixedOverlayCoversControls,
  measureElementContrast,
  measurePageMetrics,
} from '../lib/assertions.mjs';
import { createSampleOrder, createSampleProduct } from '../lib/intercept.mjs';
import { findThemeToggle, openTestPage } from '../lib/helpers.mjs';
import { buildScreenshotRoutes, captureFullScreenshotMatrix } from '../lib/screenshots.mjs';

export function getTier4Tests() {
  return [
    {
      id: 'T4-01',
      feature: 'F1+F2+F6+F7+F8+F9+F10+F12',
      name: 'Customer End-to-End Shopping Journey (COD)',
      async run(ctx) {
        const prod = ctx.sampleProducts.find((p) => p.stock >= 2) || createSampleProduct({ stock: 5 });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          intercept: {
            generatedOrderCode: 'TG-E2E-T401',
            mockProductBySlug: { [prod.slug]: prod },
          },
        });
        try {
          await t.goto('/');
          await t.page.locator('main h1').first().waitFor({ state: 'visible', timeout: 8000 });
          await t.page.locator('#qf-category').waitFor({ state: 'visible', timeout: 8000 });
          const homeMetrics = await measurePageMetrics(t.page, 'dark');
          assert(homeMetrics.canvasOk && homeMetrics.blackTextOnDarkCount === 0, `Home dark theme/contrast failed: ${JSON.stringify(homeMetrics)}`);
          assert(homeMetrics.aiCopyMatches.length === 0, `Home prohibited copy: ${homeMetrics.aiCopyMatches.join(', ')}`);

          const headerSearch = t.page.locator('#header-desktop-search');
          await headerSearch.waitFor({ state: 'visible', timeout: 5000 });
          await headerSearch.fill(prod.name);
          await headerSearch.press('Enter');
          await t.page.waitForURL(/\/products\?search=/, { timeout: 8000 });

          const resultCardLink = t.page.locator(`main a[href="/products/${prod.slug}"]`).first();
          await resultCardLink.waitFor({ state: 'visible', timeout: 8000 });
          assert((await t.page.locator('main').innerText()).includes(prod.name), `/products search did not render ${prod.name}`);
          await resultCardLink.click();
          await t.page.waitForURL(new RegExp(`/products/${prod.slug}`), { timeout: 8000 });
          await t.page.waitForTimeout(250);

          await t.page.getByRole('button', { name: /thêm vào giỏ/i }).first().click();
          await t.page.waitForFunction(
            () => {
              const link = document.querySelector('header a[href="/cart"]');
              return link && /\b[1-9]\d*\b/.test(link.textContent || '');
            },
            null,
            { timeout: 5000 }
          );

          await t.page.locator('header a[href="/cart"]').first().click();
          await t.page.waitForURL(/\/cart/, { timeout: 8000 });
          await t.page.waitForTimeout(250);
          const cartMetrics = await measurePageMetrics(t.page, 'dark');
          assert(cartMetrics.blackTextOnDarkCount === 0, `/cart contrast failed: ${JSON.stringify(cartMetrics.blackTextSamples)}`);
          await t.page.locator('main a[href="/checkout"]').click();
          await t.page.waitForURL(/\/checkout/, { timeout: 8000 });

          const inputs = t.page.locator('main form input');
          await inputs.nth(0).fill('Trần Minh E2E');
          await inputs.nth(1).fill('0911223344');
          await inputs.nth(2).fill('120 Cầu Giấy, Hà Nội');
          await t.page.getByRole('button', { name: /hoàn tất|đặt hàng/i }).click();
          await t.page.waitForURL(/\/order-tracking\?orderCode=TG-E2E-T401/, { timeout: 10000 });
          await t.page.waitForTimeout(300);

          assert(
            t.api.requests.some((r) => r.method === 'POST' && r.path === '/orders'),
            'POST /orders was not submitted'
          );
          const cartCleared = await t.page.evaluate(() => {
            const raw = localStorage.getItem('techgear_cart_storage');
            if (!raw) return true;
            try {
              const parsed = JSON.parse(raw);
              return !Array.isArray(parsed?.state?.items) || parsed.state.items.length === 0;
            } catch {
              return false;
            }
          });
          assert(cartCleared, 'localStorage cart was not cleared after COD order placement');
          assert((await t.page.locator('main').innerText()).includes('TG-E2E-T401'), 'COD order tracking lookup failed');
          assert(t.api.unmockedMutationAttempts.length === 0, 'Mutation guard triggered');
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T4-02',
      feature: 'F1+F5+F8+F10+F11+F12',
      name: 'Customer End-to-End Shopping Journey (VietQR Online)',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, {
          theme: 'dark',
          intercept: { generatedOrderCode: 'TG-E2E-T402' },
        });
        try {
          await t.goto(`/products/${prod.slug}`);
          await t.page.waitForTimeout(250);
          await t.page.getByRole('button', { name: /mua ngay/i }).click();
          await t.page.waitForURL(/\/checkout/, { timeout: 8000 });

          const inputs = t.page.locator('main form input');
          await inputs.nth(0).fill('Lê VietQR');
          await inputs.nth(1).fill('0988112233');
          await inputs.nth(2).fill('Hà Nội');
          await t.page.getByText(/VietQR|Chuyển khoản/i).first().click();
          await t.page.getByRole('button', { name: /hoàn tất|đặt hàng/i }).click();
          await t.page.waitForURL(/\/payment-qr\?orderCode=TG-E2E-T402/, { timeout: 10000 });

          await t.page.getByRole('button', { name: /copy|sao chép/i }).first().click();
          const copyToast = t.page.locator('div[aria-label="Thông báo"] [role="status"]').first();
          await copyToast.waitFor({ state: 'visible', timeout: 5000 });
          assert(/đã sao chép/i.test(await copyToast.innerText()), 'Copy STK toast did not confirm copy');
          const hasBounce = await t.page.evaluate(() =>
            Array.from(document.querySelectorAll('*')).some((e) => (getComputedStyle(e).animationName || '').toLowerCase().includes('bounce'))
          );
          assert(!hasBounce, 'Payment QR copy toast uses animate-bounce');

          await t.page.getByRole('button', { name: /đã chuyển khoản/i }).click();
          await t.page.waitForURL(/\/payment-result\?orderCode=TG-E2E-T402&notified=true/, { timeout: 10000 });
          await t.page.locator('main h1').filter({ hasText: /Đã tiếp nhận thông báo chuyển khoản/i }).waitFor({ state: 'visible', timeout: 8000 });
          const resultTxt = await t.page.locator('main').innerText();
          assert(resultTxt.includes('TG-E2E-T402'), '/payment-result missing order code TG-E2E-T402');
          assert(/Đã tiếp nhận thông báo chuyển khoản/i.test(resultTxt), '/payment-result missing transfer confirmation heading');
          assert((await t.page.locator('main svg.lucide-sparkles').count()) === 0, 'Payment result uses decorative Sparkles');

          await t.page.locator('main a[href^="/order-tracking"]').first().click();
          await t.page.waitForURL(/\/order-tracking/, { timeout: 8000 });
          await t.page.locator('main').getByText('TG-E2E-T402').waitFor({ state: 'visible', timeout: 8000 });
          assert((await t.page.locator('main').innerText()).includes('TG-E2E-T402'), '/order-tracking did not render TG-E2E-T402');
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T4-03',
      feature: 'F5+F12',
      name: 'Guest Order Tracking & Receipt Confirmation via ConfirmDialog',
      async run(ctx) {
        const shipOrder = createSampleOrder({ orderCode: 'TG-E2E-T403', orderStatus: 'shipping' });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          skipMonitorCheck: true,
          intercept: { mockOrders: [shipOrder], mockLookupMissing: true },
        });
        try {
          await t.goto('/order-tracking');
          const inputs = t.page.locator('main form input');
          await inputs.nth(0).fill('TG-INVALID');
          await inputs.nth(1).fill('0900000000');
          await t.page.getByRole('button', { name: /tra cứu/i }).click();
          await t.page.waitForTimeout(250);
          assert(/không tìm thấy/i.test(await t.page.locator('main').innerText()), 'Invalid lookup did not show error');

          await inputs.nth(0).fill('TG-E2E-T403');
          await inputs.nth(1).fill('0999999999');
          await t.page.getByRole('button', { name: /tra cứu/i }).click();
          await t.page.waitForTimeout(300);
          await t.page.getByRole('button', { name: /đã nhận được hàng/i }).click();
          await t.page.waitForTimeout(200);
          assert(t.monitors.dialogs.length === 0, 'Confirm receipt used native window.confirm');
          const dialog = t.page.locator('[role="alertdialog"], [role="dialog"]').first();
          assert(await dialog.isVisible(), 'ConfirmDialog did not appear');
          await dialog.getByRole('button', { name: /xác nhận|đồng ý|hoàn tất/i }).last().click();

          const receiptToast = t.page.locator('div[aria-label="Thông báo"] [role="status"]').first();
          await receiptToast.waitFor({ state: 'visible', timeout: 5000 });
          assert(/Xác nhận nhận hàng thành công/i.test(await receiptToast.innerText()), 'Receipt confirmation Toast did not appear');
          const bodyTxt = await t.page.locator('main').innerText();
          assert(!bodyTxt.includes('✓ ĐÃ GIAO (HOÀN TẤT)'), 'Raw status label present');
          assert(/đã giao|hoàn tất/i.test(bodyTxt), 'Delivered status not updated');

          assert(t.monitors.pageErrors.length === 0, `Uncaught pageerror(s): ${t.monitors.pageErrors.join(' | ')}`);
          assert(
            t.monitors.httpErrors.some(
              (e) => e.status === 404 && e.url.includes('/orders/lookup') && e.url.includes('TG-INVALID')
            ),
            'Expected 404 for TG-INVALID lookup was not recorded'
          );
          const unexpectedHttpErrors = t.monitors.httpErrors.filter(
            (e) => !(e.status === 404 && e.url.includes('/orders/lookup') && e.url.includes('TG-INVALID'))
          );
          assert(
            unexpectedHttpErrors.length === 0,
            `Unexpected HTTP >=400 error(s): ${unexpectedHttpErrors.map((e) => `${e.status} ${e.url}`).join(' | ')}`
          );
          const unexpectedConsoleErrors = t.monitors.consoleErrors.filter(
            (e) =>
              !(
                e.text.includes('404') &&
                (e.url.includes('TG-INVALID') ||
                  e.url.includes('/orders/lookup') ||
                  e.text.includes('Failed to load resource'))
              )
          );
          assert(
            unexpectedConsoleErrors.length === 0,
            `Unexpected console error(s): ${unexpectedConsoleErrors.map((e) => e.text).join(' | ')}`
          );
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T4-04',
      feature: 'F2+F5+F12+F13',
      name: 'Customer Auth, Profile Edit & Logout Journey',
      async run(ctx) {
        const t = await openTestPage(ctx, {
          theme: 'light',
          intercept: {
            mockMyOrders: [createSampleOrder({ orderCode: 'TG-E2E-T404', orderStatus: 'pending' })],
          },
        });
        try {
          await t.goto('/auth/login');
          const mLogin = await measurePageMetrics(t.page, 'light');
          assert(!mLogin.aiCopyMatches.includes('GOOGLE_OAUTH_SETUP'), 'Login leaks GOOGLE_OAUTH_SETUP');
          assert(mLogin.aiCopyMatches.length === 0, `Login prohibited copy: ${mLogin.aiCopyMatches.join(', ')}`);

          await t.page.locator('input[type="email"]').fill('test.buyer@techgear.vn');
          await t.page.locator('input[type="password"]').fill('123456');
          await t.page.getByRole('button', { name: /đăng nhập/i }).first().click();
          await t.page.waitForURL((u) => !u.pathname.includes('/auth/login'), { timeout: 8000 });

          await t.goto('/profile');
          await t.page.locator('main').getByText('TG-E2E-T404').waitFor({ state: 'visible', timeout: 8000 });
          const pendingBadge = t.page.locator('main span').filter({ hasText: /^Chờ xác nhận$/ }).first();
          const badgeContrast = await measureElementContrast(pendingBadge);
          assert(
            badgeContrast.visible && badgeContrast.ratio >= 4.5,
            `/profile Light pending badge contrast < 4.5: ${JSON.stringify(badgeContrast)}`
          );
          const mProfLight = await measurePageMetrics(t.page, 'light');
          assert(mProfLight.canvasOk && mProfLight.whiteOnWhiteHeadings === 0, `/profile light metrics invalid: ${JSON.stringify(mProfLight)}`);

          const toggle = await findThemeToggle(t.page);
          assert(toggle !== null, 'Missing ThemeToggle on /profile');
          await toggle.click();
          await t.page.waitForTimeout(150);
          const mProfDark = await measurePageMetrics(t.page, 'dark');
          assert(mProfDark.blackTextOnDarkCount === 0, `/profile dark contrast bug: ${JSON.stringify(mProfDark.blackTextSamples)}`);

          await t.page.locator('#profile-fullname').fill('Auto Tester Updated');
          await t.page.getByRole('button', { name: /lưu thay đổi/i }).click();
          const saveToast = t.page.locator('div[aria-label="Thông báo"] [role="status"]').first();
          await saveToast.waitFor({ state: 'visible', timeout: 5000 });
          assert(/Đã lưu thông tin tài khoản/i.test(await saveToast.innerText()), 'Profile save Toast missing');
          assert(
            t.api.requests.some(
              (r) => r.method === 'PUT' && r.path === '/auth/profile' && r.body?.fullName === 'Auto Tester Updated'
            ),
            'PUT /auth/profile with updated fullName not sent'
          );
          assert(t.monitors.dialogs.length === 0, 'Profile edit used native alert()');

          await t.page.getByRole('button', { name: 'Đăng xuất tài khoản' }).click();
          await t.page.waitForURL((u) => u.pathname === '/', { timeout: 8000 });
          const authCleared = await t.page.evaluate(() => {
            const raw = sessionStorage.getItem('techgear_auth_storage');
            if (!raw) return true;
            try {
              const parsed = JSON.parse(raw);
              return !parsed?.state?.token && !parsed?.state?.user;
            } catch {
              return false;
            }
          });
          assert(authCleared, 'techgear_auth_storage was not cleared after logout');
          await t.page.locator('header a[href="/auth/login"]').first().waitFor({ state: 'visible', timeout: 5000 });
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T4-05',
      feature: 'F1+F13',
      name: 'Password Reset 2-Step OTP Flow',
      async run(ctx) {
        for (const mode of ['light', 'dark']) {
          const t = await openTestPage(ctx, { theme: mode });
          try {
            await t.goto('/auth/forgot-password');
            assert((await t.page.locator('main svg.lucide-sparkles').count()) === 0, 'Forgot password uses decorative Sparkles');
            const formRadius = await t.page.locator('main form').evaluate((el) => parseFloat(getComputedStyle(el).borderRadius));
            assert(formRadius <= 16, `Auth card uses excessive rounded-3xl (${formRadius}px)`);
            const m = await measurePageMetrics(t.page, mode);
            assert(m.canvasOk && m.blackTextOnDarkCount === 0 && m.whiteOnWhiteHeadings === 0, `/auth/forgot-password (${mode}) metrics invalid: ${JSON.stringify(m)}`);

            await t.page.locator('input[type="email"]').fill('test.buyer@techgear.vn');
            await t.page.getByRole('button', { name: /gửi mã|otp/i }).first().click();
            await t.page.locator('#forgot-otp').waitFor({ state: 'visible', timeout: 5000 });

            const inputs = t.page.locator('main form input');
            await inputs.nth(0).fill('123456');
            await inputs.nth(1).fill('NewPass123');
            await inputs.nth(2).fill('NewPass123');
            await t.page.locator('main form button[type="submit"]').click();

            const statusBanner = t.page.locator('main [role="status"]').filter({ hasText: /Đặt lại mật khẩu thành công/i }).first();
            await statusBanner.waitFor({ state: 'visible', timeout: 5000 });
            assert(t.api.requests.some((r) => r.method === 'POST' && r.path === '/auth/reset-password'), 'POST /auth/reset-password not sent');
            assertMonitorsClean(t.monitors);
          } finally {
            await t.close();
          }
        }
      },
    },
    {
      id: 'T4-06',
      feature: 'F1+F4+F8',
      name: 'Product Consultant ChatWidget Journey (Desktop & Mobile)',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        for (const vp of ['desktop', 'mobile']) {
          const t = await openTestPage(ctx, {
            theme: 'dark',
            viewport: vp,
            intercept: { recommendedProductSlug: prod.slug, recommendedProductName: prod.name },
          });
          try {
            await t.goto('/');
            const collisions = await checkFixedOverlayCoversControls(t.page);
            assert(collisions.length === 0, `ChatWidget covers controls on ${vp} load: ${JSON.stringify(collisions)}`);

            await t.page.getByRole('button', { name: /tư vấn|chat|trợ lý|hỗ trợ/i }).last().click();
            const dialog = t.page.getByRole('dialog');
            await dialog.waitFor({ state: 'visible' });
            await dialog.getByRole('button', { name: /Màn hình OLED 240Hz/i }).click();
            const prodCard = dialog.locator(`a[href="/products/${prod.slug}"]`).first();
            await prodCard.waitFor({ state: 'visible', timeout: 5000 });
            await prodCard.click();
            await t.page.waitForURL(new RegExp(`/products/${prod.slug}`), { timeout: 8000 });
            const titleEl = t.page.locator('main h1').first();
            await titleEl.waitFor({ state: 'visible', timeout: 8000 });
            assert((await titleEl.innerText()).includes(prod.name), `Product detail missing ${prod.name}`);
            assertMonitorsClean(t.monitors);
          } finally {
            await t.close();
          }
        }
      },
    },
    {
      id: 'T4-07',
      feature: 'F1+F5+F14+F15+F16+F17',
      name: 'SuperAdmin Full Workspace Management Journey',
      async run(ctx) {
        const t = await openTestPage(ctx, {
          theme: 'dark',
          persona: 'superadmin',
          intercept: {
            mockAdminOrders: [
              createSampleOrder({
                _id: '65f000000000000000000901',
                orderCode: 'TG-E2E-1001',
                paymentMethod: 'ONLINE',
                paymentStatus: 'pending',
                orderStatus: 'pending',
              }),
            ],
          },
        });
        try {
          // 1. /admin (F14)
          await t.goto('/admin');
          await t.page.locator('main h1').getByText(/Báo cáo doanh thu/i).waitFor({ state: 'visible', timeout: 8000 });
          const dashText = await t.page.locator('main').innerText();
          assert(dashText.includes('Tổng doanh thu') && dashText.includes('Biểu đồ doanh thu định kỳ'), '/admin dashboard KPI/charts missing');
          const mAdmin = await measurePageMetrics(t.page, 'dark');
          assert(mAdmin.canvasOk && mAdmin.blackTextOnDarkCount === 0 && mAdmin.aiCopyMatches.length === 0, `/admin metrics invalid: ${JSON.stringify(mAdmin)}`);

          // 2. /admin/orders (F15)
          await t.goto('/admin/orders');
          await t.page.locator('main').getByText('TG-E2E-1001').waitFor({ state: 'visible', timeout: 8000 });
          const mOrders = await measurePageMetrics(t.page, 'dark');
          assert(mOrders.canvasOk && mOrders.blackTextOnDarkCount === 0 && mOrders.aiCopyMatches.length === 0, `/admin/orders metrics invalid: ${JSON.stringify(mOrders)}`);
          await t.page.locator('button[aria-label^="Xem chi tiết đơn hàng"]').first().click();
          const orderModal = t.page.locator('[role="dialog"]').first();
          await orderModal.waitFor({ state: 'visible', timeout: 5000 });
          assert((await orderModal.innerText()).includes('TG-E2E-1001'), 'Order detail modal missing TG-E2E-1001');
          await orderModal.getByRole('button', { name: 'Đóng', exact: true }).click();
          await orderModal.waitFor({ state: 'hidden', timeout: 5000 });

          // 3. /admin/inventory (F15 + F5)
          await t.goto('/admin/inventory');
          const adjustBtn = t.page.getByRole('button', { name: /Nhập \/ Sửa kho/i }).first();
          await adjustBtn.waitFor({ state: 'visible', timeout: 8000 });
          const mInv = await measurePageMetrics(t.page, 'dark');
          assert(mInv.canvasOk && mInv.blackTextOnDarkCount === 0 && mInv.aiCopyMatches.length === 0, `/admin/inventory metrics invalid: ${JSON.stringify(mInv)}`);
          await adjustBtn.click();
          await t.page.locator('#stock-adjust-modal-title').waitFor({ state: 'visible', timeout: 5000 });
          await t.page.locator('#stock-amount').fill('5');
          await t.page.getByRole('button', { name: 'Xác nhận lưu' }).click();
          const stockToast = t.page.locator('div[aria-label="Thông báo"] [role="status"]').first();
          await stockToast.waitFor({ state: 'visible', timeout: 5000 });
          assert(/Đã cập nhật tồn kho/i.test(await stockToast.innerText()), 'Stock adjust Toast missing');
          assert(
            t.api.requests.some((r) => r.method === 'PATCH' && /^\/products\/[^/]+\/stock$/.test(r.path) && r.body?.changeAmount === 5),
            'PATCH /products/:id/stock (+5) was not sent'
          );

          // 4. /admin/products (F16 + F5)
          await t.goto('/admin/products');
          const delBtn = t.page.locator('main table button[aria-label^="Xóa "]').first();
          await delBtn.waitFor({ state: 'visible', timeout: 8000 });
          const mProd = await measurePageMetrics(t.page, 'dark');
          assert(mProd.canvasOk && mProd.blackTextOnDarkCount === 0 && mProd.aiCopyMatches.length === 0, `/admin/products metrics invalid: ${JSON.stringify(mProd)}`);
          await delBtn.click();
          const confirmDlg = t.page.locator('[role="alertdialog"]').first();
          await confirmDlg.waitFor({ state: 'visible', timeout: 5000 });
          assert(t.monitors.dialogs.length === 0, 'Product delete used native window.confirm');
          await confirmDlg.getByRole('button', { name: 'Hủy', exact: true }).click();
          await confirmDlg.waitFor({ state: 'hidden', timeout: 5000 });

          // 5. /admin/banners (F17)
          await t.goto('/admin/banners');
          const addBannerBtn = t.page.getByRole('button', { name: /Thêm banner mới/i });
          await addBannerBtn.waitFor({ state: 'visible', timeout: 8000 });
          const mBan = await measurePageMetrics(t.page, 'dark');
          assert(mBan.canvasOk && mBan.blackTextOnDarkCount === 0 && mBan.aiCopyMatches.length === 0, `/admin/banners metrics invalid: ${JSON.stringify(mBan)}`);
          await addBannerBtn.click();
          const bannerModal = t.page.locator('[role="dialog"]').first();
          await bannerModal.waitFor({ state: 'visible', timeout: 5000 });
          assert(/Xem trước trực tiếp/i.test(await bannerModal.innerText()), 'Banner modal missing live preview');
          await bannerModal.locator('button[aria-label="Đóng hộp thoại"]').click();
          await bannerModal.waitFor({ state: 'hidden', timeout: 5000 });

          // 6. /admin/users (F17)
          await t.goto('/admin/users');
          const roleSelect = t.page.getByLabel('Lọc vai trò:');
          await roleSelect.waitFor({ state: 'visible', timeout: 8000 });
          await t.page.locator('main table tbody tr').first().waitFor({ state: 'visible', timeout: 8000 });
          const mUsers = await measurePageMetrics(t.page, 'dark');
          assert(mUsers.canvasOk && mUsers.blackTextOnDarkCount === 0 && mUsers.aiCopyMatches.length === 0, `/admin/users metrics invalid: ${JSON.stringify(mUsers)}`);
          await Promise.all([
            t.page.waitForResponse(
              (res) => res.url().includes('/api/admin/users') && res.url().includes('role=staff') && res.status() === 200,
              { timeout: 8000 }
            ),
            roleSelect.selectOption('staff'),
          ]);
          await t.page.waitForTimeout(200);
          assert(
            t.api.requests.some((r) => r.method === 'GET' && r.path === '/admin/users' && r.search.includes('role=staff')),
            'GET /admin/users?role=staff was not requested'
          );
          const customerBadgesInTable = await t.page.locator('main table tbody span').filter({ hasText: /^Khách hàng$/ }).count();
          assert(customerBadgesInTable === 0, 'Staff role filter still rendered Khách hàng rows');

          assert((await findThemeToggle(t.page)) !== null, 'Admin missing ThemeToggle');
          assert(t.monitors.dialogs.length === 0, 'Admin triggered native alert/confirm');
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T4-08',
      feature: 'F13+F14+F15+F16+F17',
      name: 'RBAC Staff Isolation Journey (Warehouse, Orders & General Staff)',
      async run(ctx) {
        const tWh = await openTestPage(ctx, { theme: 'dark', persona: 'warehouse', viewport: 'mobile' });
        try {
          await tWh.goto('/admin');
          await tWh.page.waitForTimeout(300);
          await tWh.goto('/admin/inventory');
          await tWh.page.waitForTimeout(300);
          assert((await tWh.page.locator('main a[href="/admin"]').count()) === 0, 'Warehouse /admin/inventory still has 3-card pushdown banner');
          const mWh = await measurePageMetrics(tWh.page, 'dark');
          assert(mWh.aiCopyMatches.length === 0, `Inventory prohibited copy: ${mWh.aiCopyMatches.join(', ')}`);
          assert(mWh.blackTextOnDarkCount === 0, `Warehouse inventory contrast error: ${JSON.stringify(mWh.blackTextSamples)}`);
          assert(mWh.horizontalOverflow === false, 'Warehouse /admin/inventory horizontal overflow on mobile');
          await tWh.goto('/admin/orders');
          await tWh.page.waitForTimeout(300);
          assert(/không có quyền/i.test(await tWh.page.locator('body').innerText()), 'Warehouse allowed on /admin/orders');
        } finally {
          await tWh.close();
        }

        const tOrd = await openTestPage(ctx, { theme: 'dark', persona: 'orders', viewport: 'mobile' });
        try {
          await tOrd.goto('/admin/orders');
          await tOrd.page.waitForTimeout(300);
          assert((await tOrd.page.locator('main a[href="/admin"]').count()) === 0, 'Orders /admin/orders still has 3-card pushdown banner');
          const mOrd = await measurePageMetrics(tOrd.page, 'dark');
          assert(mOrd.aiCopyMatches.length === 0, `Orders prohibited copy: ${mOrd.aiCopyMatches.join(', ')}`);
          assert(mOrd.blackTextOnDarkCount === 0, `Orders contrast error: ${JSON.stringify(mOrd.blackTextSamples)}`);
          assert(mOrd.horizontalOverflow === false, 'Orders /admin/orders horizontal overflow on mobile');
          await tOrd.goto('/admin/products');
          await tOrd.page.waitForTimeout(300);
          assert(/không có quyền/i.test(await tOrd.page.locator('body').innerText()), 'Orders allowed on /admin/products');
        } finally {
          await tOrd.close();
        }

        const tGen = await openTestPage(ctx, { theme: 'dark', persona: 'staff_general', viewport: 'mobile' });
        try {
          for (const allowedRoute of ['/admin/inventory', '/admin/orders']) {
            await tGen.goto(allowedRoute);
            await tGen.page.waitForTimeout(300);
            const mGen = await measurePageMetrics(tGen.page, 'dark');
            assert(mGen.aiCopyMatches.length === 0, `${allowedRoute} prohibited copy: ${mGen.aiCopyMatches.join(', ')}`);
            assert(mGen.blackTextOnDarkCount === 0, `${allowedRoute} contrast error: ${JSON.stringify(mGen.blackTextSamples)}`);
            assert(mGen.horizontalOverflow === false, `${allowedRoute} horizontal overflow on mobile`);
          }
          await tGen.goto('/admin/users');
          await tGen.page.waitForTimeout(300);
          assert(/không có quyền/i.test(await tGen.page.locator('body').innerText()), 'staff_general allowed on /admin/users');
        } finally {
          await tGen.close();
        }
      },
    },
    {
      id: 'T4-09',
      feature: 'F1-F17',
      name: 'Dual-Theme & Responsive Cross-App Contrast, Overflow & Copy Audit across all 18 routes',
      async run(ctx) {
        const routes = buildScreenshotRoutes(ctx.sampleProducts[0]);
        const failures = [];

        for (const r of routes) {
          for (const vp of ctx.viewports) {
            for (const mode of ctx.modes) {
              const t = await openTestPage(ctx, {
                theme: mode,
                viewport: vp,
                persona: r.persona,
                cartItems: r.cartItems || null,
                sessionStorageItems: r.sessionStorageItems || null,
                intercept: { mockOrders: r.mockOrders || [] },
              });
              try {
                await t.goto(r.path);
                await t.page.waitForTimeout(250);
                const m = await measurePageMetrics(t.page, mode);
                if (m.horizontalOverflow) failures.push(`${r.key}[${vp},${mode}]: overflow ${m.scrollWidth}>${m.clientWidth}`);
                if (!m.canvasOk) failures.push(`${r.key}[${vp},${mode}]: canvasBg=${m.canvasBg}`);
                if (m.blackTextOnDarkCount > 0) failures.push(`${r.key}[${vp},${mode}]: blackOnDark=${m.blackTextOnDarkCount}`);
                if (m.whiteOnWhiteHeadings > 0) failures.push(`${r.key}[${vp},${mode}]: whiteOnWhite=${m.whiteOnWhiteHeadings}`);
                if (m.aiCopyMatches.length > 0) failures.push(`${r.key}[${vp},${mode}]: aiCopy=${m.aiCopyMatches.join('/')}`);
                if (m.monoMisuseCount > 0) failures.push(`${r.key}[${vp},${mode}]: monoMisuse=${m.monoMisuseCount}`);
                if (m.decorativePingBounceCount > 0) failures.push(`${r.key}[${vp},${mode}]: decorativePingBounce=${m.decorativePingBounceCount}`);
                if (m.footerMomoPresent) failures.push(`${r.key}[${vp},${mode}]: footerMomoPresent`);
                if (m.footerDeadLinks > 0) failures.push(`${r.key}[${vp},${mode}]: footerDeadLinks=${m.footerDeadLinks}`);
                if (t.monitors.pageErrors.length > 0) failures.push(`${r.key}[${vp},${mode}]: pageErrors=${t.monitors.pageErrors.length}`);
                if (t.monitors.consoleErrors.length > 0) failures.push(`${r.key}[${vp},${mode}]: consoleErrors=${t.monitors.consoleErrors.length}`);
                if (t.monitors.httpErrors.length > 0) failures.push(`${r.key}[${vp},${mode}]: httpErrors=${t.monitors.httpErrors.length}`);
              } finally {
                await t.close();
              }
            }
          }
        }

        assert(failures.length === 0, `Cross-app audit found ${failures.length} violations:\n- ${failures.slice(0, 15).join('\n- ')}`);
      },
    },
    {
      id: 'T4-10',
      feature: 'F1-F17',
      name: 'Full 18-Route Screenshot Capture (Light & Dark x Desktop & Mobile) & Rubric JSON Export',
      async run(ctx) {
        const summary = await captureFullScreenshotMatrix(ctx);
        assert(summary.totalCaptures > 0, 'No screenshots were captured');
        assert(fs.existsSync(summary.metricsJsonPath), 'ux_metrics.json was not written');

        const loadFailures = summary.results.filter(
          (r) =>
            r.loadError ||
            r.pageErrors.length > 0 ||
            r.httpErrors.length > 0 ||
            r.consoleErrors.length > 0
        );
        assert(
          loadFailures.length === 0,
          `Screenshot capture had runtime/network/console errors: ${loadFailures
            .map((f) => {
              const parts = [];
              if (f.loadError) parts.push(`loadError=${f.loadError}`);
              if (f.pageErrors.length > 0) parts.push(`pageErrors=${f.pageErrors.join(',')}`);
              if (f.httpErrors.length > 0) parts.push(`httpErrors=${f.httpErrors.map((e) => `${e.status}:${e.url}`).join(',')}`);
              if (f.consoleErrors.length > 0) parts.push(`consoleErrors=${f.consoleErrors.map((e) => e.text).join(',')}`);
              return `${f.file}: ${parts.join('; ')}`;
            })
            .join(' | ')}`
        );

        // Verify ux_metrics invariants so T4-10 reports baseline UX defects honestly and passes post-M1..M5
        const uxViolations = [];
        for (const r of summary.results) {
          const m = r.metrics;
          if (!m) continue;
          if (m.horizontalOverflow) uxViolations.push(`${r.file}: horizontalOverflow`);
          if (!m.canvasOk) uxViolations.push(`${r.file}: canvas=${m.canvasBg}`);
          if (m.blackTextOnDarkCount > 0) uxViolations.push(`${r.file}: blackOnDark=${m.blackTextOnDarkCount}`);
          if (m.whiteOnWhiteHeadings > 0) uxViolations.push(`${r.file}: whiteOnWhite=${m.whiteOnWhiteHeadings}`);
          if (m.aiCopyMatches.length > 0) uxViolations.push(`${r.file}: aiCopy=${m.aiCopyMatches.join('/')}`);
          if (m.monoMisuseCount > 0) uxViolations.push(`${r.file}: monoMisuse=${m.monoMisuseCount}`);
          if (m.decorativePingBounceCount > 0) uxViolations.push(`${r.file}: decorativePingBounce=${m.decorativePingBounceCount}`);
          if (m.footerMomoPresent) uxViolations.push(`${r.file}: footerMomoPresent`);
          if (m.footerDeadLinks > 0) uxViolations.push(`${r.file}: footerDeadLinks=${m.footerDeadLinks}`);
        }
        assert(
          uxViolations.length === 0,
          `Captured ${summary.totalCaptures} PNGs cleanly; UX rubric audit flagged ${uxViolations.length} violations:\n- ${uxViolations.slice(0, 15).join('\n- ')}`
        );
      },
    },
  ];
}
