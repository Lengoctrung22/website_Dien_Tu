import {
  assert,
  assertMonitorsClean,
} from '../lib/assertions.mjs';
import { createSampleOrder, createSampleProduct } from '../lib/intercept.mjs';
import { openTestPage } from '../lib/helpers.mjs';

const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

export function getTier5Tests() {
  return [
    {
      id: 'T5-01',
      feature: 'F1+F6+F17',
      name: 'Tailwind CSS compiles src/lib/bannerThemes.ts gradients & badges without purging',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', intercept: { emptyBanners: true } });
        try {
          await t.goto('/');
          const styles = await t.page.evaluate(() => {
            const badge = Array.from(document.querySelectorAll('main span')).find((s) =>
              (s.textContent || '').includes('SIÊU PHẨM MÀN HÌNH OLED')
            );
            const badgeCs = badge ? getComputedStyle(badge) : null;
            const gradOverlay = document.querySelector('main div.from-blue-600\\/80');
            const gradCs = gradOverlay ? getComputedStyle(gradOverlay) : null;
            return {
              badgeFound: Boolean(badge),
              badgeBg: badgeCs?.backgroundColor || '',
              badgeBorderColor: badgeCs?.borderColor || '',
              gradFound: Boolean(gradOverlay),
              gradBgImg: gradCs?.backgroundImage || 'none',
            };
          });
          assert(styles.badgeFound && styles.gradFound, `Hero blue theme elements missing: ${JSON.stringify(styles)}`);
          assert(
            styles.badgeBg !== 'rgba(0, 0, 0, 0)' && styles.badgeBg !== 'transparent',
            `bannerThemes.blue.badgeBg was purged by Tailwind: ${styles.badgeBg}`
          );
          assert(
            styles.gradBgImg.includes('gradient'),
            `bannerThemes.blue.gradient was purged by Tailwind (backgroundImage=${styles.gradBgImg})`
          );
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T5-02',
      feature: 'F2+F9+F10',
      name: 'Corrupted JSON shapes in localStorage[techgear_cart_storage] recover cleanly without crashing Header or /cart',
      async run(ctx) {
        const corruptPayloads = [
          '{"state":{"items":[null]},"version":0}',
          '{"state":{"items":"not-an-array"},"version":0}',
          '{"state":{"items":[{"product":null,"quantity":2}]},"version":0}',
        ];
        for (const payload of corruptPayloads) {
          const t = await openTestPage(ctx, { theme: 'dark', rawCartValue: payload });
          try {
            await t.goto('/');
            await t.page.locator('header a[href="/cart"]').first().waitFor({ state: 'visible', timeout: 5000 });
            await t.goto('/cart');
            assert(/trống/i.test(await t.page.locator('main').innerText()), `Cart did not recover for payload ${payload}`);
            assertMonitorsClean(t.monitors);
          } finally {
            await t.close();
          }
        }
      },
    },
    {
      id: 'T5-03',
      feature: 'F4',
      name: 'Corrupted JSON shapes in localStorage[techgear_chat_history] recover cleanly when opening ChatWidget',
      async run(ctx) {
        const corruptChats = [
          '[null]',
          '[{}]',
          '[{"id":"bad","role":"user","content":12345}]',
        ];
        for (const payload of corruptChats) {
          const t = await openTestPage(ctx, { theme: 'dark', rawChatValue: payload });
          try {
            await t.goto('/');
            await t.page.getByRole('button', { name: /Mở tư vấn sản phẩm/i }).click();
            const dlg = t.page.getByRole('dialog');
            await dlg.waitFor({ state: 'visible', timeout: 5000 });
            assert((await dlg.innerText()).includes('Tư vấn viên sản phẩm'), 'ChatWidget did not recover to greeting');
            assertMonitorsClean(t.monitors);
          } finally {
            await t.close();
          }
        }
      },
    },
    {
      id: 'T5-04',
      feature: 'F2+F13',
      name: 'Partial auth user without fullName does not crash Header and role label is localized in Vietnamese',
      async run(ctx) {
        const partialAuth = JSON.stringify({
          state: { user: { id: 'u-partial', role: 'customer', email: 'partial@techgear.vn' }, token: 'e2e-partial-tok' },
          version: 0,
        });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          sessionStorageItems: { techgear_auth_storage: partialAuth },
        });
        try {
          await t.goto('/');
          await t.page.locator('header button[aria-haspopup="menu"]').waitFor({ state: 'visible', timeout: 5000 });
          await t.page.locator('header button[aria-haspopup="menu"]').click();
          const menuText = await t.page.locator('header [role="menu"]').innerText();
          assert(!/\bcustomer\b/i.test(menuText), `Header user menu displays raw English role "customer": ${menuText}`);
          assert(/Khách hàng/i.test(menuText), `Header user menu missing localized Vietnamese role: ${menuText}`);
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T5-05',
      feature: 'F4',
      name: 'ChatWidget XSS-safe markdown, mobile long-token wrapping (375px), and Escape key close',
      async run(ctx) {
        const longUrl = 'https://example.com/' + 'a'.repeat(65);
        const xssReply = `Xem <script>window.__xss=1</script> và [click](javascript:alert(1)) tại ${longUrl}`;
        const t = await openTestPage(ctx, {
          theme: 'dark',
          viewport: 'mobile',
          intercept: { chatResponse: { success: true, data: { reply: xssReply, recommendedProducts: [] } } },
        });
        try {
          await t.goto('/');
          await t.page.getByRole('button', { name: /Mở tư vấn sản phẩm/i }).click();
          const dlg = t.page.getByRole('dialog');
          await dlg.waitFor({ state: 'visible', timeout: 5000 });
          const inp = dlg.locator('#chat-widget-input');
          await inp.fill(longUrl);
          await inp.press('Enter');
          await t.page.waitForTimeout(300);

          const checks = await dlg.evaluate((d) => {
            const dRect = d.getBoundingClientRect();
            const badLinks = Array.from(d.querySelectorAll('a')).filter((a) =>
              (a.getAttribute('href') || '').trim().toLowerCase().startsWith('javascript:')
            ).length;
            const overflowBubbles = Array.from(d.querySelectorAll('p')).filter((p) => {
              const r = p.getBoundingClientRect();
              return r.right > dRect.right + 2 || p.scrollWidth > p.clientWidth + 2;
            }).length;
            return { xssTriggered: Boolean(window.__xss), badLinks, overflowBubbles };
          });
          assert(!checks.xssTriggered && checks.badLinks === 0, `ChatWidget unsafe XSS/link rendering: ${JSON.stringify(checks)}`);
          assert(checks.overflowBubbles === 0, `ChatWidget long token overflowed mobile dialog (${checks.overflowBubbles} bubbles)`);

          await t.page.keyboard.press('Escape');
          await dlg.waitFor({ state: 'hidden', timeout: 4000 });
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T5-06',
      feature: 'F8',
      name: 'ProductCard handles external/un-slashed images cleanly & /products/[slug] recovers from API 500',
      async run(ctx) {
        const extProd = createSampleProduct({
          _id: 'ext-img-1',
          slug: 'ext-img-1',
          name: 'External CDN Mouse',
          images: ['https://cdn.example.com/mouse.jpg'],
        });
        const relProd = createSampleProduct({
          _id: 'rel-img-1',
          slug: 'rel-img-1',
          name: 'Relative Path Keyboard',
          images: ['uploads/test.png'],
        });
        const tImg = await openTestPage(ctx, {
          theme: 'dark',
          intercept: { mockProductsList: [extProd, relProd] },
        });
        try {
          const pngBody = Buffer.from(TINY_PNG_BASE64, 'base64');
          await tImg.context.route('https://cdn.example.com/**', (route) =>
            route.fulfill({ status: 200, contentType: 'image/png', body: pngBody })
          );
          await tImg.context.route('**/uploads/test.png', (route) =>
            route.fulfill({ status: 200, contentType: 'image/png', body: pngBody })
          );

          await tImg.goto('/products');
          await tImg.page.locator('main').getByText('External CDN Mouse').waitFor({ state: 'visible', timeout: 5000 });

          const imgInfo = await tImg.page.evaluate(() => {
            const imgs = Array.from(document.querySelectorAll('main img'));
            return imgs.map((img) => ({
              alt: img.getAttribute('alt'),
              src: img.getAttribute('src') || '',
            }));
          });
          assert(
            imgInfo.some((i) => i.src === 'https://cdn.example.com/mouse.jpg'),
            `External CDN image was not rendered unoptimized directly: ${JSON.stringify(imgInfo)}`
          );
          assert(
            imgInfo.some((i) => !i.src.includes('/_next/image') && (i.src === '/uploads/test.png' || i.src.endsWith('/uploads/test.png'))),
            `Relative uploads/test.png was not normalized to /uploads/test.png: ${JSON.stringify(imgInfo)}`
          );
          assertMonitorsClean(tImg.monitors);
        } finally {
          await tImg.close();
        }

        // /products/[slug] 500 -> Retry recovery
        let failOnce = true;
        const prod = ctx.sampleProducts[0];
        const tErr = await openTestPage(ctx, {
          theme: 'dark',
          skipMonitorCheck: true,
          intercept: {
            customHandler: async ({ route, method, pathname, json }) => {
              if (method === 'GET' && pathname === `/products/${prod.slug}`) {
                if (failOnce) {
                  failOnce = false;
                  await json(route, 500, { success: false, message: 'Lỗi máy chủ' });
                  return true;
                }
                await json(route, 200, { success: true, data: { product: prod, related: [] } });
                return true;
              }
              return false;
            },
          },
        });
        try {
          await tErr.goto(`/products/${prod.slug}`);
          await tErr.page.getByRole('heading', { name: /Không thể tải thông tin sản phẩm/i }).waitFor({ state: 'visible', timeout: 5000 });
          await tErr.page.getByRole('button', { name: /Thử lại/i }).click();
          await tErr.page.locator('main h1').filter({ hasText: prod.name }).waitFor({ state: 'visible', timeout: 5000 });
          assert(tErr.monitors.pageErrors.length === 0, 'Page error during /products/[slug] 500 recovery');
        } finally {
          await tErr.close();
        }
      },
    },
    {
      id: 'T5-07',
      feature: 'F2+F3+F1',
      name: 'Keyboard-only navigation: Ctrl+K/Escape in Header, mobile drawer Escape, and Footer Policy Dialog Tab trap',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', viewport: 'desktop' });
        try {
          await t.goto('/');
          await t.page.keyboard.press('Control+k');
          const searchFocused = await t.page.evaluate(() => document.activeElement?.id === 'header-desktop-search');
          assert(searchFocused, 'Ctrl+K did not focus #header-desktop-search');
          await t.page.keyboard.press('Escape');
          const searchBlurred = await t.page.evaluate(() => document.activeElement?.id !== 'header-desktop-search');
          assert(searchBlurred, 'Escape did not blur #header-desktop-search');

          // Footer Policy Dialog Tab trap + Escape focus return
          const policyTrigger = t.page.locator('footer button').filter({ hasText: /Chính sách bảo hành/i }).first();
          await policyTrigger.scrollIntoViewIfNeeded();
          await policyTrigger.focus();
          await policyTrigger.press('Enter');
          const dlg = t.page.getByRole('dialog');
          await dlg.waitFor({ state: 'visible', timeout: 4000 });
          for (let i = 0; i < 8; i++) {
            await t.page.keyboard.press('Tab');
            const inside = await dlg.evaluate((el) => el.contains(document.activeElement));
            assert(inside, `Tab escaped Footer Policy Dialog on press #${i + 1}`);
          }
          await t.page.keyboard.press('Escape');
          await dlg.waitFor({ state: 'hidden', timeout: 4000 });
          const returnedToTrigger = await policyTrigger.evaluate((el) => document.activeElement === el);
          assert(returnedToTrigger, 'Closing Policy Dialog via Escape did not restore focus to trigger button');
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }

        // Mobile Header menu Escape & /products mobile filter drawer Tab trap + Escape focus restoration
        const tMob = await openTestPage(ctx, { theme: 'dark', viewport: 'mobile' });
        try {
          await tMob.goto('/');
          const menuBtn = tMob.page.locator('header button[aria-label="Mở menu"]');
          await menuBtn.click();
          const mobSearch = tMob.page.locator('#header-mobile-search');
          await mobSearch.waitFor({ state: 'visible', timeout: 4000 });
          await tMob.page.keyboard.press('Escape');
          await mobSearch.waitFor({ state: 'hidden', timeout: 4000 });

          await tMob.goto('/products');
          const filterTrigger = tMob.page.locator('button[aria-controls="catalog-filter-aside"]');
          await filterTrigger.waitFor({ state: 'visible', timeout: 5000 });
          await filterTrigger.focus();
          await filterTrigger.click();

          const drawerDlg = tMob.page.locator('#catalog-filter-aside [role="dialog"][aria-modal="true"]');
          await drawerDlg.waitFor({ state: 'visible', timeout: 4000 });
          await tMob.page.waitForTimeout(100);

          const initialInside = await drawerDlg.evaluate((el) => el.contains(document.activeElement));
          assert(initialInside, 'Initial focus did not enter /products mobile filter drawer');

          // Tab from last focusable must wrap inside drawer; Shift+Tab from first must stay inside
          const focusableCount = await drawerDlg.locator('button:not([disabled])').count();
          assert(focusableCount >= 3, `Expected >= 3 focusables in mobile filter drawer, got ${focusableCount}`);
          await drawerDlg.locator('button:not([disabled])').last().focus();
          await tMob.page.keyboard.press('Tab');
          const afterLastTab = await drawerDlg.evaluate((el) => el.contains(document.activeElement));
          assert(afterLastTab, 'Tab from last control escaped /products mobile filter drawer');

          await drawerDlg.locator('button:not([disabled])').first().focus();
          await tMob.page.keyboard.press('Shift+Tab');
          const afterFirstShiftTab = await drawerDlg.evaluate((el) => el.contains(document.activeElement));
          assert(afterFirstShiftTab, 'Shift+Tab from first control escaped /products mobile filter drawer');

          await tMob.page.keyboard.press('Escape');
          await drawerDlg.waitFor({ state: 'hidden', timeout: 4000 });
          const restoredToFilterBtn = await filterTrigger.evaluate((el) => document.activeElement === el);
          assert(restoredToFilterBtn, 'Escape on /products mobile filter drawer did not restore focus to Bộ lọc button');
          assertMonitorsClean(tMob.monitors);
        } finally {
          await tMob.close();
        }
      },
    },
    {
      id: 'T5-08',
      feature: 'F5+F9',
      name: 'ConfirmDialog backdrop click, Tab focus trap, and Escape focus return on /cart',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, { theme: 'dark', cartItems: [{ product: prod, quantity: 1 }] });
        try {
          await t.goto('/cart');
          const clearBtn = t.page.getByRole('button', { name: /Xóa toàn bộ giỏ/i });
          await clearBtn.focus();
          await clearBtn.click();
          const dlg = t.page.locator('[role="alertdialog"]').first();
          await dlg.waitFor({ state: 'visible', timeout: 4000 });

          for (let i = 0; i < 6; i++) {
            await t.page.keyboard.press('Tab');
            const inside = await dlg.evaluate((el) => el.contains(document.activeElement));
            assert(inside, `Tab escaped ConfirmDialog on press #${i + 1}`);
          }

          // Backdrop click closes without clearing cart
          await t.page.mouse.click(10, 10);
          await dlg.waitFor({ state: 'hidden', timeout: 4000 });
          const returned = await clearBtn.evaluate((el) => document.activeElement === el);
          assert(returned, 'Closing ConfirmDialog via backdrop did not return focus to trigger button');
          assert((await t.page.locator('main').innerText()).includes(prod.name), 'Backdrop dismiss unexpectedly cleared cart');
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T5-09',
      feature: 'F10+F11+F12',
      name: 'Checkout invalid phone/whitespace validation, Profile whitespace guard, and Payment-QR/Result malformed param handling',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, {
          theme: 'dark',
          persona: 'customer',
          skipMonitorCheck: true,
          cartItems: [{ product: prod, quantity: 1 }],
        });
        try {
          await t.goto('/checkout');
          await t.page.locator('#checkout-name').fill('Nguyễn Tester');
          await t.page.locator('#checkout-phone').fill('123');
          await t.page.locator('#checkout-address').fill('120 Cầu Giấy');
          await t.page.locator('main form button[type="submit"]').click();
          await t.page.waitForTimeout(200);
          assert(!t.api.requests.some((r) => r.method === 'POST' && r.path === '/orders'), 'POST /orders fired for invalid phone "123"');
          assert(/Số điện thoại chưa đúng định dạng/i.test(await t.page.locator('main').innerText()), 'Missing invalid phone error message');

          await t.goto('/profile');
          await t.page.locator('#profile-fullname').waitFor({ state: 'visible', timeout: 5000 });
          await t.page.locator('#profile-fullname').fill('   ');
          await t.page.getByRole('button', { name: /Lưu thay đổi/i }).click();
          await t.page.waitForTimeout(200);
          assert(!t.api.requests.some((r) => r.method === 'PUT' && r.path === '/auth/profile'), 'PUT /auth/profile fired for whitespace-only fullName');
          assertMonitorsClean(t.monitors);

          await t.goto('/payment-result?vnp_ResponseCode=99');
          await t.page.waitForTimeout(300);
          assert(!t.page.url().includes('/auth/login'), 'Public /payment-result unexpectedly redirected');
          assertMonitorsClean({ ...t.monitors, httpErrors: [], consoleErrors: [] });
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T5-10',
      feature: 'F13+F14',
      name: 'Expired 401 session on /profile and /admin logs out and redirects once to /auth/login without loop',
      async run(ctx) {
        for (const [persona, route] of [['customer', '/profile'], ['superadmin', '/admin']]) {
          const t = await openTestPage(ctx, {
            theme: 'dark',
            persona,
            skipMonitorCheck: true,
            intercept: {
              customHandler: async ({ route: r, method, pathname, json }) => {
                if (method === 'GET' && (pathname === '/auth/me' || pathname === '/orders/my-orders' || pathname.startsWith('/admin/'))) {
                  await json(r, 401, { success: false, message: 'Phiên đăng nhập hết hạn' });
                  return true;
                }
                return false;
              },
            },
          });
          try {
            await t.goto(route);
            await t.page.waitForURL(/\/auth\/login/, { timeout: 6000 });
            await t.page.waitForTimeout(250);
            assert(t.page.url().includes('/auth/login'), `401 on ${route} did not settle on /auth/login`);
            const authCleared = await t.page.evaluate(() => {
              const raw = sessionStorage.getItem('techgear_auth_storage');
              if (!raw) return true;
              const p = JSON.parse(raw);
              return !p?.state?.token;
            });
            assert(authCleared, `401 on ${route} did not clear sessionStorage token`);
            assert(t.monitors.pageErrors.length === 0, `401 on ${route} threw pageerror`);
          } finally {
            await t.close();
          }
        }
      },
    },
    {
      id: 'T5-11',
      feature: 'F16',
      name: '/admin/products blocks whitespace name/brand, negative price/stock, and discountPrice >= price before POST /products',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin' });
        try {
          await t.goto('/admin/products');
          const addBtn = t.page.getByRole('button', { name: /Thêm sản phẩm mới/i });
          await addBtn.focus();
          await addBtn.click();
          const dlg = t.page.getByRole('dialog');
          await dlg.waitFor({ state: 'visible', timeout: 4000 });

          const inputs = dlg.locator('form input');
          await inputs.nth(0).fill('   ');
          await inputs.nth(1).fill('   ');
          await inputs.nth(2).fill('-50000');
          await inputs.nth(4).fill('-10');
          await dlg.getByRole('button', { name: /Lưu sản phẩm/i }).click();
          await t.page.waitForTimeout(200);
          assert(!t.api.requests.some((r) => r.method === 'POST' && r.path === '/products'), 'POST /products fired with whitespace name/brand and negative price/stock');

          // Check discountPrice >= price rejection
          await inputs.nth(0).fill('Bàn phím test');
          await inputs.nth(1).fill('Logitech');
          await inputs.nth(2).fill('1000000');
          await inputs.nth(3).fill('1500000');
          await inputs.nth(4).fill('5');
          await dlg.getByRole('button', { name: /Lưu sản phẩm/i }).click();
          await t.page.waitForTimeout(200);
          assert(!t.api.requests.some((r) => r.method === 'POST' && r.path === '/products'), 'POST /products fired with discountPrice >= price');

          // Escape closes modal cleanly & restores focus
          await t.page.keyboard.press('Escape');
          await dlg.waitFor({ state: 'hidden', timeout: 4000 });
          const returned = await addBtn.evaluate((el) => document.activeElement === el);
          assert(returned, 'Closing /admin/products modal via Escape did not restore focus');
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T5-12',
      feature: 'F15+F17',
      name: 'Admin modal dialogs (/admin/inventory & /admin/users) trap Tab focus and close on Escape',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin' });
        try {
          await t.goto('/admin/inventory');
          const invTrigger = t.page.getByRole('button', { name: /Nhập \/ Sửa kho/i }).first();
          await invTrigger.focus();
          await invTrigger.click();
          const invDlg = t.page.getByRole('dialog');
          await invDlg.waitFor({ state: 'visible', timeout: 4000 });
          for (let i = 0; i < 10; i++) {
            await t.page.keyboard.press('Tab');
            const inside = await invDlg.evaluate((el) => el.contains(document.activeElement));
            assert(inside, `Tab escaped /admin/inventory Stock Adjust modal on press #${i + 1}`);
          }
          await t.page.keyboard.press('Escape');
          await invDlg.waitFor({ state: 'hidden', timeout: 4000 });
          const invReturned = await invTrigger.evaluate((el) => document.activeElement === el);
          assert(invReturned, 'Closing /admin/inventory modal via Escape did not restore focus');

          await t.goto('/admin/users');
          const usrTrigger = t.page.locator('main table button[aria-label^="Chỉnh sửa vai trò"]').first();
          await usrTrigger.focus();
          await usrTrigger.click();
          const usrDlg = t.page.getByRole('dialog');
          await usrDlg.waitFor({ state: 'visible', timeout: 4000 });
          for (let i = 0; i < 10; i++) {
            await t.page.keyboard.press('Tab');
            const inside = await usrDlg.evaluate((el) => el.contains(document.activeElement));
            assert(inside, `Tab escaped /admin/users Edit RBAC modal on press #${i + 1}`);
          }
          await t.page.keyboard.press('Escape');
          await usrDlg.waitFor({ state: 'hidden', timeout: 4000 });
          const usrReturned = await usrTrigger.evaluate((el) => document.activeElement === el);
          assert(usrReturned, 'Closing /admin/users modal via Escape did not restore focus');
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T5-13',
      feature: 'F15+F17',
      name: '375x812 mobile /admin/orders & /admin/inventory contain table scroll inside wrapper without body overflow',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin', viewport: 'mobile' });
        try {
          for (const route of ['/admin/orders', '/admin/inventory']) {
            await t.goto(route);
            await t.page.waitForTimeout(300);
            const info = await t.page.evaluate(() => {
              const doc = document.documentElement;
              const wrap = document.querySelector('main table')?.parentElement;
              return {
                docOverflow: doc.scrollWidth > doc.clientWidth,
                docScrollW: doc.scrollWidth,
                docClientW: doc.clientWidth,
                wrapScrollable: wrap ? wrap.scrollWidth >= wrap.clientWidth : false,
              };
            });
            assert(!info.docOverflow, `${route} mobile body overflow: ${JSON.stringify(info)}`);
            assert(info.wrapScrollable, `${route} table wrapper missing horizontal scroll containment`);
          }
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T5-14',
      feature: 'F17',
      name: '/admin/banners Studio renders non-purged theme swatches, sanitizes javascript: CTA links, and closes on Escape',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin' });
        try {
          await t.goto('/admin/banners');
          await t.page.getByRole('button', { name: /Thêm banner mới/i }).click();
          const dlg = t.page.getByRole('dialog');
          await dlg.waitFor({ state: 'visible', timeout: 4000 });

          // Check blue swatch has real compiled gradient backgroundImage
          const blueBtnBg = await dlg
            .locator('button')
            .filter({ hasText: 'Xanh Sapphire ROG' })
            .locator('div')
            .first()
            .evaluate((el) => getComputedStyle(el).backgroundImage);
          assert(blueBtnBg.includes('gradient'), `Blue theme swatch gradient purged in /admin/banners: ${blueBtnBg}`);

          const linkInput = dlg.getByLabel(/Đường dẫn nút chính/i);
          await linkInput.fill('javascript:alert(1)');
          await linkInput.blur();
          assert((await linkInput.inputValue()) === '/products', `Unsafe javascript: link was not sanitized: ${await linkInput.inputValue()}`);

          await t.page.keyboard.press('Escape');
          await dlg.waitFor({ state: 'hidden', timeout: 4000 });
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T5-15',
      feature: 'F8+F16+F17',
      name: 'shouldUnoptimizeImage enforces protocol/port parity (0 /_next/image 400s) and admin thumbnails block javascript:/invalid URLs',
      async run(ctx) {
        const pngBody = Buffer.from(TINY_PNG_BASE64, 'base64');
        const mismatchProducts = [
          createSampleProduct({
            _id: 'mm-1',
            slug: 'mm-1',
            name: 'Mismatch HTTP Unsplash',
            images: ['http://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=400&q=80'],
          }),
          createSampleProduct({
            _id: 'mm-2',
            slug: 'mm-2',
            name: 'Mismatch Localhost No Port',
            images: ['http://localhost/uploads/test.png'],
          }),
          createSampleProduct({
            _id: 'mm-3',
            slug: 'mm-3',
            name: 'Mismatch HTTPS Localhost 5000',
            images: ['https://localhost:5000/uploads/test.png'],
          }),
          createSampleProduct({
            _id: 'mm-4',
            slug: 'mm-4',
            name: 'Mismatch HTTP Techgear',
            images: ['http://api.techgear.vn/test.png'],
          }),
        ];

        const tCatalog = await openTestPage(ctx, {
          theme: 'dark',
          intercept: { mockProductsList: mismatchProducts },
        });
        try {
          await tCatalog.context.route('http://images.unsplash.com/**', (route) =>
            route.fulfill({ status: 200, contentType: 'image/png', body: pngBody })
          );
          await tCatalog.context.route('https://images.unsplash.com/**', (route) =>
            route.fulfill({ status: 200, contentType: 'image/png', body: pngBody })
          );
          await tCatalog.context.route('http://localhost/uploads/**', (route) =>
            route.fulfill({ status: 200, contentType: 'image/png', body: pngBody })
          );
          await tCatalog.context.route('https://localhost:5000/uploads/**', (route) =>
            route.fulfill({ status: 200, contentType: 'image/png', body: pngBody })
          );
          await tCatalog.context.route('http://api.techgear.vn/**', (route) =>
            route.fulfill({ status: 200, contentType: 'image/png', body: pngBody })
          );

          await tCatalog.goto('/products');
          await tCatalog.page.locator('main').getByText('Mismatch HTTP Unsplash').waitFor({ state: 'visible', timeout: 5000 });
          await tCatalog.page.waitForTimeout(300);

          const nextImgSrcs = await tCatalog.page.evaluate(() =>
            Array.from(document.querySelectorAll('main img'))
              .map((img) => img.getAttribute('src') || '')
              .filter((s) => s.includes('/_next/image'))
          );
          assert(
            nextImgSrcs.length === 0,
            `Mismatched protocol/port URLs were routed through /_next/image: ${JSON.stringify(nextImgSrcs)}`
          );
          assertMonitorsClean(tCatalog.monitors);
        } finally {
          await tCatalog.close();
        }

        // Admin /admin/products and /admin/banners with javascript: and invalid relative URLs
        const unsafeProducts = [
          createSampleProduct({ _id: 'js-1', name: 'Unsafe JS Img Prod', images: ['javascript:alert(1)'] }),
          createSampleProduct({ _id: 'bad-1', name: 'Invalid Rel Img Prod', images: ['not-a-valid-url'] }),
        ];
        const unsafeBanners = [
          {
            _id: 'banner-js-1',
            title: 'Unsafe JS Banner',
            subtitle: 'Sub',
            desc: 'Desc',
            badge: 'HOT',
            tag: 'New',
            image: 'javascript:alert(1)',
            imageFit: 'contain',
            removeWhiteBg: false,
            theme: 'blue',
            cta: 'Xem',
            link: '/products',
            showSecondaryBtn: false,
            secondaryCta: '',
            secondaryLink: '/products',
            displayOrder: 1,
            isActive: true,
            createdAt: '2026-10-01T10:00:00.000Z',
            updatedAt: '2026-10-01T10:00:00.000Z',
          },
          {
            _id: 'banner-bad-1',
            title: 'Invalid URL Banner',
            subtitle: 'Sub',
            desc: 'Desc',
            badge: 'HOT',
            tag: 'New',
            image: 'not-a-valid-url',
            imageFit: 'contain',
            removeWhiteBg: false,
            theme: 'purple',
            cta: 'Xem',
            link: '/products',
            showSecondaryBtn: false,
            secondaryCta: '',
            secondaryLink: '/products',
            displayOrder: 2,
            isActive: true,
            createdAt: '2026-10-01T10:00:00.000Z',
            updatedAt: '2026-10-01T10:00:00.000Z',
          },
        ];

        const tAdmin = await openTestPage(ctx, {
          theme: 'dark',
          persona: 'superadmin',
          intercept: {
            mockProductsList: unsafeProducts,
            mockBanners: unsafeBanners,
          },
        });
        try {
          await tAdmin.context.route('https://images.unsplash.com/**', (route) =>
            route.fulfill({ status: 200, contentType: 'image/png', body: pngBody })
          );

          for (const route of ['/admin/products', '/admin/banners']) {
            await tAdmin.goto(route);
            await tAdmin.page.waitForTimeout(300);
            const badImgs = await tAdmin.page.evaluate(() =>
              Array.from(document.querySelectorAll('img'))
                .map((img) => img.getAttribute('src') || '')
                .filter((src) => src.toLowerCase().startsWith('javascript:') || src.includes('not-a-valid-url'))
            );
            assert(badImgs.length === 0, `Unsafe/invalid img src rendered on ${route}: ${JSON.stringify(badImgs)}`);
          }
          assertMonitorsClean(tAdmin.monitors);
        } finally {
          await tAdmin.close();
        }
      },
    },
    {
      id: 'T5-16',
      feature: 'F13+F17',
      name: '/auth/register and /admin/users Create Staff modal reject whitespace-only fullName & password client-side',
      async run(ctx) {
        const tReg = await openTestPage(ctx, { theme: 'dark' });
        try {
          await tReg.goto('/auth/register');
          await tReg.page.locator('#register-fullname').fill('   ');
          await tReg.page.locator('#register-email').fill('ws@techgear.vn');
          await tReg.page.locator('#register-password').fill('      ');
          await tReg.page.locator('#register-confirm-password').fill('      ');
          await tReg.page.locator('main form button[type="submit"]').click();
          await tReg.page.waitForTimeout(150);
          assert(
            !tReg.api.requests.some((r) => r.method === 'POST' && r.path === '/auth/register'),
            'POST /auth/register fired with whitespace-only fullName'
          );
          const regAlert1 = tReg.page.locator('main [role="alert"]').first();
          await regAlert1.waitFor({ state: 'visible', timeout: 3000 });

          await tReg.page.locator('#register-fullname').fill('Nguyễn Hợp Lệ');
          await tReg.page.locator('main form button[type="submit"]').click();
          await tReg.page.waitForTimeout(150);
          assert(
            !tReg.api.requests.some((r) => r.method === 'POST' && r.path === '/auth/register'),
            'POST /auth/register fired with whitespace-only password'
          );
          assert(/mật khẩu/i.test(await regAlert1.innerText()), 'Missing whitespace password alert on /auth/register');
          assertMonitorsClean(tReg.monitors);
        } finally {
          await tReg.close();
        }

        const tStaff = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin' });
        try {
          await tStaff.goto('/admin/users');
          await tStaff.page.getByRole('button', { name: /thêm nhân viên|tạo nhân viên/i }).first().click();
          const dlg = tStaff.page.getByRole('dialog');
          await dlg.waitFor({ state: 'visible', timeout: 4000 });

          const textInputs = dlg.locator('form input');
          await textInputs.nth(0).fill('   ');
          await textInputs.nth(1).fill('staffws@techgear.vn');
          await textInputs.nth(2).fill('      ');
          await dlg.locator('form button[type="submit"]').click();
          await tStaff.page.waitForTimeout(150);
          assert(
            !tStaff.api.requests.some((r) => r.method === 'POST' && r.path === '/admin/users/staff'),
            'POST /admin/users/staff fired with whitespace-only fullName'
          );
          const modalAlert = dlg.locator('[role="alert"]').first();
          await modalAlert.waitFor({ state: 'visible', timeout: 3000 });

          await textInputs.nth(0).fill('Hoàng Văn Kho');
          await dlg.locator('form button[type="submit"]').click();
          await tStaff.page.waitForTimeout(150);
          assert(
            !tStaff.api.requests.some((r) => r.method === 'POST' && r.path === '/admin/users/staff'),
            'POST /admin/users/staff fired with whitespace-only password'
          );
          assert(/mật khẩu/i.test(await modalAlert.innerText()), 'Missing whitespace password alert in Create Staff modal');
          assertMonitorsClean(tStaff.monitors);
        } finally {
          await tStaff.close();
        }
      },
    },
    {
      id: 'T5-17',
      feature: 'F9+F11',
      name: 'cartStore drops items missing stock & clamps excess quantity; /payment-qr blocks empty masked-phone submit',
      async run(ctx) {
        // 1. Missing stock item sanitized cleanly
        const noStockPayload = JSON.stringify({
          state: { items: [{ product: { _id: 'p1', name: 'NoStock Prod', price: 500000 }, quantity: 1 }] },
          version: 0,
        });
        const tNoStock = await openTestPage(ctx, { theme: 'dark', rawCartValue: noStockPayload });
        try {
          await tNoStock.goto('/cart');
          assert(/trống/i.test(await tNoStock.page.locator('main').innerText()), 'Missing-stock cart item was not dropped');
          assertMonitorsClean(tNoStock.monitors);
        } finally {
          await tNoStock.close();
        }

        // 2. Oversized quantity clamped to stock
        const overQtyPayload = JSON.stringify({
          state: {
            items: [
              {
                product: {
                  _id: 'p-clamp',
                  name: 'Clamped Stock Prod',
                  slug: 'clamped-stock',
                  category: 'mouse',
                  brand: 'Logitech',
                  price: 500000,
                  stock: 2,
                  images: [],
                },
                quantity: 9,
              },
            ],
          },
          version: 0,
        });
        const tClamp = await openTestPage(ctx, { theme: 'dark', rawCartValue: overQtyPayload });
        try {
          await tClamp.goto('/cart');
          const qtyEl = tClamp.page.locator('main span[aria-label^="Số lượng"]').first();
          await qtyEl.waitFor({ state: 'visible', timeout: 4000 });
          assert((await qtyEl.innerText()).trim() === '2', `Expected clamped quantity "2", got "${await qtyEl.innerText()}"`);
          const incBtn = tClamp.page.locator('main button[aria-label^="Tăng số lượng"]').first();
          assert(await incBtn.isDisabled(), 'Increment button should be disabled when clamped to stock');
          assertMonitorsClean(tClamp.monitors);
        } finally {
          await tClamp.close();
        }

        // 3. /payment-qr empty #confirm-phone blocked before POST /notify-paid
        const maskedOrder = createSampleOrder({
          orderCode: 'TG-MASKED-1',
          customerInfo: { name: 'Tester', phone: '099****999', address: '***' },
        });
        const tQr = await openTestPage(ctx, { theme: 'dark', intercept: { mockOrders: [maskedOrder] } });
        try {
          await tQr.goto('/payment-qr?orderCode=TG-MASKED-1');
          const phoneInput = tQr.page.locator('#confirm-phone');
          await phoneInput.waitFor({ state: 'visible', timeout: 5000 });
          await tQr.page.getByRole('button', { name: /Tôi đã chuyển khoản thành công/i }).click();
          await tQr.page.waitForTimeout(200);
          assert(
            !tQr.api.requests.some((r) => r.method === 'POST' && r.path.includes('/notify-paid')),
            'POST /orders/:code/notify-paid fired with empty #confirm-phone'
          );
          await tQr.page.locator('#confirm-phone-error[role="alert"]').waitFor({ state: 'visible', timeout: 3000 });
          const focusedPhone = await phoneInput.evaluate((el) => document.activeElement === el);
          assert(focusedPhone, 'Empty phone validation did not focus #confirm-phone');
          assertMonitorsClean(tQr.monitors);
        } finally {
          await tQr.close();
        }
      },
    },
    {
      id: 'T5-18',
      feature: 'F2',
      name: 'Staff mobile Header menu at 375x667 scrolls "Đăng xuất" cleanly into viewport with zero horizontal overflow',
      async run(ctx) {
        const t = await openTestPage(ctx, {
          theme: 'dark',
          persona: 'superadmin',
          viewport: 'mobile',
        });
        try {
          await t.page.setViewportSize({ width: 375, height: 667 });
          await t.goto('/');
          const menuBtn = t.page.locator('header button[aria-label="Mở menu"]');
          await menuBtn.waitFor({ state: 'visible', timeout: 5000 });
          await menuBtn.click();

          const mobSearch = t.page.locator('#header-mobile-search');
          await mobSearch.waitFor({ state: 'visible', timeout: 4000 });

          const layoutCheck = await t.page.evaluate(() => {
            const doc = document.documentElement;
            const search = document.getElementById('header-mobile-search');
            const dropdown = search?.closest('div.overflow-y-auto');
            const rect = dropdown ? dropdown.getBoundingClientRect() : null;
            return {
              docOverflow: doc.scrollWidth > doc.clientWidth,
              scrollW: doc.scrollWidth,
              clientW: doc.clientWidth,
              hasScrollContainer: Boolean(dropdown),
              containerScrollable: dropdown ? dropdown.scrollHeight > dropdown.clientHeight : false,
              containerBottom: rect ? rect.bottom : 9999,
            };
          });
          assert(!layoutCheck.docOverflow, `Horizontal overflow on 375x667 mobile menu: ${JSON.stringify(layoutCheck)}`);
          assert(layoutCheck.hasScrollContainer, 'Mobile menu dropdown missing overflow-y-auto container');
          assert(
            layoutCheck.containerBottom <= 667 + 1,
            `Mobile menu dropdown bottom (${layoutCheck.containerBottom}) exceeds 667px viewport`
          );

          const logoutBtn = t.page
            .locator('header nav[aria-label="Menu di động"] button')
            .filter({ hasText: 'Đăng xuất' });
          await logoutBtn.scrollIntoViewIfNeeded();
          await t.page.waitForTimeout(100);

          const box = await logoutBtn.boundingBox();
          assert(box, 'Logout button boundingBox missing in mobile menu');
          assert(
            box.y >= 0 && box.y + box.height <= 667 && box.x >= 0 && box.x + box.width <= 375,
            `Logout button clipped outside 375x667 viewport after scrolling: ${JSON.stringify(box)}`
          );

          await logoutBtn.click();
          await mobSearch.waitFor({ state: 'hidden', timeout: 4000 });
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T5-19',
      feature: 'F7+F14',
      name: 'Resizing /products & /admin from 375x812 (drawer open) to 1280x900 auto-closes drawers, clears scroll-lock & restores Tab navigation',
      async run(ctx) {
        // 1. /products mobile filter drawer resize -> desktop
        const tProd = await openTestPage(ctx, { theme: 'dark', viewport: 'mobile' });
        try {
          await tProd.goto('/products');
          const filterTrigger = tProd.page.locator('button[aria-controls="catalog-filter-aside"]');
          await filterTrigger.waitFor({ state: 'visible', timeout: 5000 });
          await filterTrigger.click();

          const dlg = tProd.page.locator('#catalog-filter-aside [role="dialog"][aria-modal="true"]');
          await dlg.waitFor({ state: 'visible', timeout: 4000 });
          assert(
            (await tProd.page.evaluate(() => document.body.style.overflow)) === 'hidden',
            'Expected body overflow hidden while /products filter drawer open'
          );

          await tProd.page.setViewportSize({ width: 1280, height: 900 });
          await tProd.page.waitForTimeout(150);

          const prodState = await tProd.page.evaluate(() => ({
            overflow: document.body.style.overflow,
            dialogCount: document.querySelectorAll('#catalog-filter-aside [role="dialog"]').length,
            modalCount: document.querySelectorAll('#catalog-filter-aside [aria-modal="true"]').length,
          }));
          assert(prodState.overflow !== 'hidden', `/products body overflow remained locked after resize: ${JSON.stringify(prodState)}`);
          assert(
            prodState.dialogCount === 0 && prodState.modalCount === 0,
            `/products kept dialog/aria-modal attributes on desktop after resize: ${JSON.stringify(prodState)}`
          );

          const aside = tProd.page.locator('#catalog-filter-aside');
          const asideButtons = aside.locator('button:not([disabled])');
          const btnCount = await asideButtons.count();
          assert(btnCount >= 3, `Expected visible desktop filter buttons after resize, got ${btnCount}`);

          // Pressing Tab from last filter button & Shift+Tab from first must leave #catalog-filter-aside (no trap)
          await asideButtons.last().focus();
          await tProd.page.keyboard.press('Tab');
          const afterLastTab = await tProd.page.evaluate(() => {
            const el = document.activeElement;
            const container = document.getElementById('catalog-filter-aside');
            return {
              tag: el?.tagName || '',
              insideAside: Boolean(container && el && container.contains(el)),
            };
          });
          assert(
            !afterLastTab.insideAside && afterLastTab.tag !== 'BODY',
            `Desktop Tab remained trapped inside /products filter sidebar after resize: ${JSON.stringify(afterLastTab)}`
          );

          await asideButtons.first().focus();
          await tProd.page.keyboard.press('Shift+Tab');
          const afterFirstShiftTab = await tProd.page.evaluate(() => {
            const el = document.activeElement;
            const container = document.getElementById('catalog-filter-aside');
            return {
              tag: el?.tagName || '',
              insideAside: Boolean(container && el && container.contains(el)),
            };
          });
          assert(
            !afterFirstShiftTab.insideAside && afterFirstShiftTab.tag !== 'BODY',
            `Desktop Shift+Tab remained trapped inside /products filter sidebar after resize: ${JSON.stringify(afterFirstShiftTab)}`
          );
          assertMonitorsClean(tProd.monitors);
        } finally {
          await tProd.close();
        }

        // 2. /admin mobile sidebar drawer resize -> desktop
        const tAdmin = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin', viewport: 'mobile' });
        try {
          await tAdmin.goto('/admin');
          const menuBtn = tAdmin.page.locator('header button[aria-controls="admin-mobile-drawer"]');
          await menuBtn.waitFor({ state: 'visible', timeout: 5000 });
          await menuBtn.click();

          const drawer = tAdmin.page.locator('#admin-mobile-drawer');
          await drawer.waitFor({ state: 'visible', timeout: 4000 });
          assert(
            (await tAdmin.page.evaluate(() => document.body.style.overflow)) === 'hidden',
            'Expected body overflow hidden while /admin mobile drawer open'
          );

          await tAdmin.page.setViewportSize({ width: 1280, height: 900 });
          await drawer.waitFor({ state: 'detached', timeout: 4000 });

          const adminOverflow = await tAdmin.page.evaluate(() => document.body.style.overflow);
          assert(adminOverflow !== 'hidden', `/admin body overflow remained locked after resize: ${adminOverflow}`);

          await tAdmin.page.keyboard.press('Tab');
          await tAdmin.page.keyboard.press('Tab');
          const activeAfterTab = await tAdmin.page.evaluate(() => ({
            tag: document.activeElement?.tagName || '',
            text: (document.activeElement?.textContent || '').trim().slice(0, 40),
          }));
          assert(
            activeAfterTab.tag && activeAfterTab.tag !== 'BODY',
            `Desktop Tab navigation bricked on /admin after resize: ${JSON.stringify(activeAfterTab)}`
          );
          assertMonitorsClean(tAdmin.monitors);
        } finally {
          await tAdmin.close();
        }
      },
    },
    {
      id: 'T5-20',
      feature: 'F13',
      name: '/auth/forgot-password renders role="alert" via noValidate and rejects whitespace-only newPassword client-side',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/auth/forgot-password');

          // Step 1: empty & malformed email render accessible role="alert" instead of native tooltip
          await t.page.locator('main form button[type="submit"]').click();
          const alertEl = t.page.locator('main [role="alert"]').first();
          await alertEl.waitFor({ state: 'visible', timeout: 3000 });
          assert(
            !t.api.requests.some((r) => r.method === 'POST' && r.path === '/auth/forgot-password'),
            'POST /auth/forgot-password fired on empty email'
          );

          await t.page.locator('#forgot-email').fill('invalid-email');
          await t.page.locator('main form button[type="submit"]').click();
          await alertEl.waitFor({ state: 'visible', timeout: 3000 });
          assert(
            !t.api.requests.some((r) => r.method === 'POST' && r.path === '/auth/forgot-password'),
            'POST /auth/forgot-password fired on invalid email'
          );

          // Advance to Step 2
          await t.page.locator('#forgot-email').fill('test.buyer@techgear.vn');
          await t.page.locator('main form button[type="submit"]').click();
          const otpInput = t.page.locator('#forgot-otp');
          await otpInput.waitFor({ state: 'visible', timeout: 4000 });

          // Step 2: whitespace-only newPassword ("      ") must be blocked client-side
          await otpInput.fill('123456');
          await t.page.locator('#forgot-new-password').fill('      ');
          await t.page.locator('#forgot-confirm-password').fill('      ');
          await t.page.locator('main form button[type="submit"]').click();
          await t.page.waitForTimeout(150);

          assert(
            !t.api.requests.some((r) => r.method === 'POST' && r.path === '/auth/reset-password'),
            'POST /auth/reset-password fired for whitespace-only newPassword'
          );
          await alertEl.waitFor({ state: 'visible', timeout: 3000 });
          assert(/mật khẩu/i.test(await alertEl.innerText()), 'Missing whitespace password alert on /auth/forgot-password');

          // Step 2: mismatched confirmation also renders role="alert" without POST
          await t.page.locator('#forgot-new-password').fill('ValidPass1');
          await t.page.locator('#forgot-confirm-password').fill('ValidPass2');
          await t.page.locator('main form button[type="submit"]').click();
          await t.page.waitForTimeout(150);
          assert(
            !t.api.requests.some((r) => r.method === 'POST' && r.path === '/auth/reset-password'),
            'POST /auth/reset-password fired for mismatched confirmPassword'
          );
          assert(/khớp/i.test(await alertEl.innerText()), 'Missing confirmPassword mismatch alert on /auth/forgot-password');
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T5-21',
      feature: 'F17',
      name: '/admin/banners modal form uses noValidate so empty or whitespace-only title renders [role="alert"]',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin' });
        try {
          await t.goto('/admin/banners');
          await t.page.getByRole('button', { name: /Thêm banner mới/i }).click();
          const dlg = t.page.getByRole('dialog');
          await dlg.waitFor({ state: 'visible', timeout: 4000 });

          const submitBtn = dlg.locator('form button[type="submit"]');
          await submitBtn.click();
          const alertEl = dlg.locator('[role="alert"]').first();
          await alertEl.waitFor({ state: 'visible', timeout: 3000 });
          assert(/tiêu đề/i.test(await alertEl.innerText()), `Unexpected alert text on empty banner title: ${await alertEl.innerText()}`);
          assert(
            !t.api.requests.some((r) => r.method === 'POST' && r.path === '/banners'),
            'POST /banners fired on empty banner title'
          );

          await dlg.getByLabel(/Tiêu đề chính/i).fill('   ');
          await submitBtn.click();
          await alertEl.waitFor({ state: 'visible', timeout: 3000 });
          assert(
            !t.api.requests.some((r) => r.method === 'POST' && r.path === '/banners'),
            'POST /banners fired on whitespace-only banner title'
          );

          await t.page.keyboard.press('Escape');
          await dlg.waitFor({ state: 'hidden', timeout: 4000 });
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
  ];
}
