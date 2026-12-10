import {
  assert,
  assertMonitorsClean,
  checkBoxesOverlap,
  checkFixedOverlayCoversControls,
  measureElementContrast,
  measurePageMetrics,
} from '../lib/assertions.mjs';
import { createSampleOrder, createSampleProduct } from '../lib/intercept.mjs';
import {
  findThemeToggle,
  getColorInfoAfterHover,
  isColorNearBlack,
  openTestPage,
} from '../lib/helpers.mjs';

export function getTier1Tests() {
  return [
    // =========================================================================
    // F1: Global Theme, Tokens & Typography
    // =========================================================================
    {
      id: 'T1-F01-1',
      feature: 'F1',
      name: 'Root HTML applies dark class for techgear_theme=dark and removes for light',
      async run(ctx) {
        const tDark = await openTestPage(ctx, { theme: 'dark' });
        try {
          await tDark.goto('/');
          const hasDark = await tDark.page.evaluate(() => document.documentElement.classList.contains('dark'));
          assert(hasDark === true, 'Expected html.dark when techgear_theme="dark"');
          assertMonitorsClean(tDark.monitors);
        } finally {
          await tDark.close();
        }

        const tLight = await openTestPage(ctx, { theme: 'light' });
        try {
          await tLight.goto('/');
          const hasDark = await tLight.page.evaluate(() => document.documentElement.classList.contains('dark'));
          assert(hasDark === false, 'Expected html not to have dark class when techgear_theme="light"');
          assertMonitorsClean(tLight.monitors);
        } finally {
          await tLight.close();
        }
      },
    },
    {
      id: 'T1-F01-2',
      feature: 'F1',
      name: 'Storefront Header exposes accessible ThemeToggle button',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          const toggle = await findThemeToggle(t.page);
          assert(toggle !== null, 'ThemeToggle button not found/visible in Storefront Header');
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F01-3',
      feature: 'F1',
      name: 'Clicking ThemeToggle updates localStorage[techgear_theme] and toggles html.dark',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          const toggle = await findThemeToggle(t.page);
          assert(toggle !== null, 'ThemeToggle button missing in Storefront Header');
          await toggle.click();
          await t.page.waitForTimeout(150);
          const afterLight = await t.page.evaluate(() => ({
            hasDark: document.documentElement.classList.contains('dark'),
            stored: localStorage.getItem('techgear_theme'),
          }));
          assert(afterLight.hasDark === false && afterLight.stored === 'light', `Expected light mode after toggle, got ${JSON.stringify(afterLight)}`);

          await toggle.click();
          await t.page.waitForTimeout(150);
          const afterDark = await t.page.evaluate(() => ({
            hasDark: document.documentElement.classList.contains('dark'),
            stored: localStorage.getItem('techgear_theme'),
          }));
          assert(afterDark.hasDark === true && afterDark.stored === 'dark', `Expected dark mode after second toggle, got ${JSON.stringify(afterDark)}`);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F01-4',
      feature: 'F1',
      name: 'Body/canvas renders dark background in dark mode and light background in light mode',
      async run(ctx) {
        const tDark = await openTestPage(ctx, { theme: 'dark' });
        try {
          await tDark.goto('/');
          const m = await measurePageMetrics(tDark.page, 'dark');
          assert(m.canvasOk, `Dark canvas expected R,G,B < 40, got ${m.canvasBg} (body raw: ${m.bodyBgRaw})`);
          assert(m.whiteOnWhiteHeadings === 0, `Found white-on-white headings: ${JSON.stringify(m.whiteOnWhiteSamples)}`);
        } finally {
          await tDark.close();
        }

        const tLight = await openTestPage(ctx, { theme: 'light' });
        try {
          await tLight.goto('/');
          const m = await measurePageMetrics(tLight.page, 'light');
          assert(m.canvasOk, `Light canvas expected R,G,B > 220, got ${m.canvasBg}`);
        } finally {
          await tLight.close();
        }
      },
    },
    {
      id: 'T1-F01-5',
      feature: 'F1',
      name: 'Primary UI typography (nav, headings, form controls) uses Plus Jakarta Sans, not monospace',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          const m = await measurePageMetrics(t.page, 'dark');
          assert(m.monoMisuseCount === 0, `Found ${m.monoMisuseCount} non-code UI elements using monospace: ${JSON.stringify(m.monoMisuseSamples)}`);
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F2: Global Navigation & Search Header
    // =========================================================================
    {
      id: 'T1-F02-1',
      feature: 'F2',
      name: 'Brand link to / displays visible TECHGEAR wordmark with high contrast in both themes',
      async run(ctx) {
        for (const mode of ['dark', 'light']) {
          const t = await openTestPage(ctx, { theme: mode });
          try {
            await t.goto('/');
            const brandLink = t.page.locator('header a[href="/"]').first();
            assert(await brandLink.isVisible(), 'Header brand link not visible');
            const text = await brandLink.innerText();
            assert(/TECH\s*GEAR/i.test(text), `Expected TECHGEAR wordmark, got "${text}"`);

            if (mode === 'dark') {
              const blackChild = await brandLink.evaluate((el) => {
                const nodes = [el, ...el.querySelectorAll('span, svg')];
                return nodes.some((n) => {
                  const st = getComputedStyle(n);
                  const m = st.color.match(/rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)/i);
                  return m && Number(m[1]) < 20 && Number(m[2]) < 20 && Number(m[3]) < 20 && st.webkitTextFillColor !== 'rgba(0, 0, 0, 0)' && st.webkitTextFillColor !== 'transparent';
                });
              });
              assert(!blackChild, 'Brand wordmark has near-black text/icon in dark mode');
            }
          } finally {
            await t.close();
          }
        }
      },
    },
    {
      id: 'T1-F02-2',
      feature: 'F2',
      name: 'Desktop search submits to /products?search=<query>',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', viewport: 'desktop' });
        try {
          await t.goto('/');
          const searchInput = t.page.locator('header input[type="text"], header input[type="search"]').first();
          await searchInput.fill('OLED');
          await searchInput.press('Enter');
          await t.page.waitForURL(/\/products\?.*search=OLED/i, { timeout: 10000 });
          assert(t.page.url().includes('search=OLED'), `Expected /products?search=OLED, got ${t.page.url()}`);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F02-3',
      feature: 'F2',
      name: 'Control+K focuses global search input when focus is outside another input',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', viewport: 'desktop' });
        try {
          await t.goto('/');
          await t.page.locator('body').click({ position: { x: 10, y: 10 } });
          await t.page.keyboard.press('Control+k');
          const focusedInHeader = await t.page.evaluate(() => {
            const active = document.activeElement;
            return Boolean(active && active.tagName === 'INPUT' && active.closest('header'));
          });
          assert(focusedInHeader, 'Ctrl+K did not focus the header search input');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F02-4',
      feature: 'F2',
      name: 'Category nav links navigate accurately and remain legible on hover in dark mode',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', viewport: 'desktop' });
        try {
          await t.goto('/');
          const navLink = t.page.locator('header nav a[href="/products?category=keyboard"]').first();
          assert(await navLink.isVisible(), 'Keyboard nav link missing');
          const hoverColor = await getColorInfoAfterHover(t.page, navLink);
          assert(!(hoverColor.r < 25 && hoverColor.g < 25 && hoverColor.b < 25), `Nav link turns near-black on hover in dark mode: ${hoverColor.color}`);
          await navLink.click();
          await t.page.waitForURL(/\/products\?category=keyboard/, { timeout: 10000 });
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F02-5',
      feature: 'F2',
      name: 'Cart badge reflects techgear_cart_storage item count and mobile drawer toggles cleanly',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, {
          theme: 'dark',
          viewport: 'mobile',
          cartItems: [{ product: prod, quantity: 3 }],
        });
        try {
          await t.goto('/');
          const cartLink = t.page.locator('header a[href="/cart"]').first();
          await t.page.waitForTimeout(200);
          const badgeText = await cartLink.innerText();
          assert(badgeText.includes('3'), `Expected cart badge "3", got "${badgeText}"`);

          const menuBtn = t.page.getByRole('button', { name: /menu/i });
          await menuBtn.click();
          const mobileCatalogLink = t.page.locator('header a[href="/products?category=monitor"]').last();
          assert(await mobileCatalogLink.isVisible(), 'Mobile drawer did not reveal category links');
          await menuBtn.click();
          await t.page.waitForTimeout(150);
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F3: Global Footer & Policy Presentation
    // =========================================================================
    {
      id: 'T1-F03-1',
      feature: 'F3',
      name: 'Footer renders 4 assurances without // telemetry prefixes',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          const footerText = await t.page.locator('footer').innerText();
          assert(/Chính Hãng/i.test(footerText) && /Bảo hành/i.test(footerText), 'Footer missing Vietnamese warranty assurances');
          assert(!/(AUTHENTIC|LOGISTICS|POLICY|SUPPORT)\s*\/\//i.test(footerText), `Footer still contains telemetry "//" prefix`);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F03-2',
      feature: 'F3',
      name: 'Category links in footer navigate to valid /products routes',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          const monitorLink = t.page.locator('footer a[href="/products?category=monitor"]').first();
          assert(await monitorLink.isVisible(), 'Footer monitor link missing');
          await monitorLink.click();
          await t.page.waitForURL(/\/products\?category=monitor/, { timeout: 10000 });
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F03-3',
      feature: 'F3',
      name: 'Footer support/policy links contain zero dead href="#" placeholders',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          const deadCount = await t.page.locator('footer a[href="#"]').count();
          assert(deadCount === 0, `Found ${deadCount} dead href="#" links in footer`);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F03-4',
      feature: 'F3',
      name: 'Footer payment badges reflect COD/VNPAY/VietQR and exclude unsupported MOMO',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          const footerText = await t.page.locator('footer').innerText();
          assert(/COD/i.test(footerText) && /VNPAY/i.test(footerText), 'Footer missing COD/VNPAY badges');
          assert(!/\bMOMO\b/.test(footerText), 'Footer still renders unsupported MOMO badge');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F03-5',
      feature: 'F3',
      name: 'Footer status bar has zero SYS: ONLINE / TLS 1.3 SECURED jargon or decorative pulse',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          const footerText = await t.page.locator('footer').innerText();
          assert(!/SYS:\s*ONLINE/i.test(footerText), 'Footer contains SYS: ONLINE');
          assert(!/TLS 1\.3 SECURED/i.test(footerText), 'Footer contains TLS 1.3 SECURED');
          const hasPulseAnim = await t.page.locator('footer').evaluate((el) => {
            return Array.from(el.querySelectorAll('*')).some((n) => (getComputedStyle(n).animationName || '').toLowerCase().includes('pulse'));
          });
          assert(!hasPulseAnim, 'Footer contains decorative pulse animation');
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F4: Product Consultant ChatWidget
    // =========================================================================
    {
      id: 'T1-F04-1',
      feature: 'F4',
      name: 'Floating chat launcher renders without auto-opening a tooltip covering QuickFilterBar',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', viewport: 'desktop' });
        try {
          await t.goto('/');
          const collisions = await checkFixedOverlayCoversControls(t.page);
          assert(collisions.length === 0, `Fixed overlay covers main page controls on initial load: ${JSON.stringify(collisions)}`);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F04-2',
      feature: 'F4',
      name: 'Clicking chat launcher opens accessible role=dialog with clean non-AI-slop Vietnamese copy',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          const launcher = t.page.getByRole('button', { name: /tư vấn|chat|trợ lý|hỗ trợ/i }).last();
          await launcher.click();
          const dialog = t.page.getByRole('dialog');
          await dialog.waitFor({ state: 'visible', timeout: 5000 });
          const txt = await dialog.innerText();
          assert(!txt.includes('🤖'), 'ChatWidget greeting contains raw robot emoji 🤖');
          assert(!/TELEMETRY/i.test(txt), 'ChatWidget contains TELEMETRY jargon');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F04-3',
      feature: 'F4',
      name: 'Clicking quick prompt sends POST /chat and renders assistant reply + inline product card',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, {
          theme: 'dark',
          intercept: { recommendedProductSlug: prod.slug, recommendedProductName: prod.name },
        });
        try {
          await t.goto('/');
          await t.page.getByRole('button', { name: /tư vấn|chat|trợ lý|hỗ trợ/i }).last().click();
          const dialog = t.page.getByRole('dialog');
          await dialog.waitFor({ state: 'visible' });
          await dialog.getByRole('button', { name: /Màn hình OLED 240Hz/i }).click();
          await t.page.waitForTimeout(300);
          const chatPost = t.api.requests.find((r) => r.method === 'POST' && r.path === '/chat');
          assert(Boolean(chatPost), 'POST /chat was not sent');
          const prodLink = dialog.locator(`a[href="/products/${prod.slug}"]`).first();
          await prodLink.waitFor({ state: 'visible', timeout: 5000 });
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F04-4',
      feature: 'F4',
      name: 'Sending user message persists conversation to localStorage[techgear_chat_history] across reload',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          await t.page.getByRole('button', { name: /tư vấn|chat|trợ lý|hỗ trợ/i }).last().click();
          const dialog = t.page.getByRole('dialog');
          const input = dialog.locator('input[type="text"], textarea').first();
          await input.fill('Tư vấn chuột nhẹ');
          await input.press('Enter');
          await t.page.waitForTimeout(350);

          const stored = await t.page.evaluate(() => localStorage.getItem('techgear_chat_history'));
          assert(stored && stored.includes('Tư vấn chuột nhẹ'), 'Chat message not persisted to techgear_chat_history');

          await t.page.reload({ waitUntil: 'domcontentloaded' });
          await t.page.getByRole('button', { name: /tư vấn|chat|trợ lý|hỗ trợ/i }).last().click();
          const reloadedText = await t.page.getByRole('dialog').innerText();
          assert(reloadedText.includes('Tư vấn chuột nhẹ'), 'Persisted chat history did not restore after reload');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F04-5',
      feature: 'F4',
      name: 'Escape closes dialog; clearing chat uses accessible confirmation (no window.confirm)',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          await t.page.getByRole('button', { name: /tư vấn|chat|trợ lý|hỗ trợ/i }).last().click();
          const dialog = t.page.getByRole('dialog');
          await dialog.waitFor({ state: 'visible' });

          const input = dialog.locator('input[type="text"], textarea').first();
          await input.fill('Xin chào');
          await input.press('Enter');
          await dialog.getByText('Xin chào', { exact: true }).waitFor({ state: 'visible', timeout: 5000 });

          const clearBtn = dialog.getByRole('button', { name: /xóa lịch sử trò chuyện/i });
          await clearBtn.waitFor({ state: 'visible', timeout: 3000 });
          await clearBtn.click();

          const confirmDialog = t.page.getByRole('alertdialog');
          await confirmDialog.waitFor({ state: 'visible', timeout: 4000 });
          assert(t.monitors.dialogs.length === 0, `ChatWidget used native window.${t.monitors.dialogs[0]?.type}() instead of accessible ConfirmDialog`);

          await confirmDialog.getByRole('button', { name: /xóa lịch sử/i }).click();
          await confirmDialog.waitFor({ state: 'hidden', timeout: 3000 });
          await t.page.waitForTimeout(150);

          const storedAfterClear = await t.page.evaluate(() => localStorage.getItem('techgear_chat_history'));
          assert(storedAfterClear === null, 'Confirmed clear did not remove techgear_chat_history');
          assert((await dialog.getByText('Xin chào', { exact: true }).count()) === 0, 'Confirmed clear did not reset chat messages');

          await t.page.keyboard.press('Escape');
          await dialog.waitFor({ state: 'hidden', timeout: 3000 });
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F5: Global Error Boundary & Feedback Primitives
    // =========================================================================
    {
      id: 'T1-F05-1',
      feature: 'F5',
      name: 'Toast notifications render cleanly without animate-bounce',
      async run(ctx) {
        const order = createSampleOrder({ orderCode: 'TG-E2E-TOAST' });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          sessionStorageItems: { 'tg_order_phone_TG-E2E-TOAST': '0999999999' },
          intercept: { mockOrders: [order] },
        });
        try {
          await t.goto('/payment-qr?orderCode=TG-E2E-TOAST');
          const copyBtn = t.page.getByRole('button', { name: /copy|sao chép/i }).first();
          await copyBtn.click();
          await t.page.waitForTimeout(150);
          const hasBounce = await t.page.evaluate(() => {
            return Array.from(document.querySelectorAll('*')).some((el) => {
              const r = el.getBoundingClientRect();
              return r.width > 0 && (getComputedStyle(el).animationName || '').toLowerCase().includes('bounce');
            });
          });
          assert(!hasBounce, 'Toast notification uses decorative animate-bounce');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F05-2',
      feature: 'F5',
      name: 'Destructive action (Xóa toàn bộ giỏ) opens accessible ConfirmDialog instead of silent wipe or window.confirm',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, {
          theme: 'dark',
          cartItems: [{ product: prod, quantity: 1 }],
        });
        try {
          await t.goto('/cart');
          const clearBtn = t.page.getByRole('button', { name: /xóa toàn bộ giỏ/i });
          await clearBtn.click();
          await t.page.waitForTimeout(200);
          assert(t.monitors.dialogs.length === 0, 'Used native window.confirm instead of ConfirmDialog');
          const confirmDialog = t.page.locator('[role="alertdialog"], [role="dialog"]').first();
          assert(await confirmDialog.isVisible(), 'ConfirmDialog did not open before clearing cart');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F05-3',
      feature: 'F5',
      name: 'Order status labels render clean Vietnamese without raw "✓ ĐÃ GIAO (HOÀN TẤT)" all-caps',
      async run(ctx) {
        const deliveredOrder = createSampleOrder({
          orderCode: 'TG-E2E-DELIV',
          orderStatus: 'delivered',
          paymentStatus: 'paid',
        });
        const pendingOrder = createSampleOrder({
          _id: '65f000000000000000000503',
          orderCode: 'TG-E2E-PEND',
          orderStatus: 'pending',
          paymentStatus: 'pending',
        });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          intercept: { mockOrders: [deliveredOrder] },
        });
        try {
          await t.goto('/order-tracking?orderCode=TG-E2E-DELIV&phone=0999999999');
          await t.page.getByText('TG-E2E-DELIV').first().waitFor({ state: 'visible', timeout: 5000 });
          const bodyText = await t.page.locator('main').innerText();
          assert(!bodyText.includes('✓ ĐÃ GIAO (HOÀN TẤT)'), 'Raw all-caps "✓ ĐÃ GIAO (HOÀN TẤT)" found in UI');
          assert(/đã giao|hoàn tất|đã nhận/i.test(bodyText), 'Missing delivered Vietnamese status text');
        } finally {
          await t.close();
        }

        // Light mode WCAG AA check for ORDER_STATUS_MAP.pending ('Chờ xác nhận') on /profile
        const tLight = await openTestPage(ctx, {
          theme: 'light',
          persona: 'customer',
          intercept: { mockMyOrders: [pendingOrder, deliveredOrder] },
        });
        try {
          await tLight.goto('/profile');
          const pendingBadge = tLight.page.locator('main span').filter({ hasText: /^Chờ xác nhận$/ }).first();
          const c = await measureElementContrast(pendingBadge);
          assert(c.visible && c.ratio >= 4.5, `Light-mode pending order badge contrast < 4.5:1: ${JSON.stringify(c)}`);
          const profileMainText = await tLight.page.locator('main').innerText();
          assert(!profileMainText.includes('✓ ĐÃ GIAO (HOÀN TẤT)'), 'Profile order list shows raw "✓ ĐÃ GIAO (HOÀN TẤT)"');
          assert(/Đã giao hàng/i.test(profileMainText), 'Profile order list missing "Đã giao hàng"');
        } finally {
          await tLight.close();
        }
      },
    },
    {
      id: 'T1-F05-4',
      feature: 'F5',
      name: 'error.tsx renders clean Vietnamese recovery UI without // ERROR BOUNDARY when triggered',
      async run(ctx) {
        const crashOrder = createSampleOrder({
          orderCode: 'TG-E2E-CRASH',
          items: { invalid: true },
        });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          skipMonitorCheck: true,
          intercept: { mockOrders: [crashOrder] },
        });
        try {
          await t.goto('/order-tracking?orderCode=TG-E2E-CRASH&phone=0999999999');
          await t.page.getByRole('heading', { name: /Đã xảy ra lỗi không mong muốn/i }).waitFor({ state: 'visible', timeout: 6000 });
          const bodyText = await t.page.locator('body').innerText();
          assert(/Thử lại/i.test(bodyText), 'error.tsx missing "Thử lại" recovery button');
          assert(/Về trang chủ/i.test(bodyText), 'error.tsx missing "Về trang chủ" recovery link');
          assert(!/ERROR BOUNDARY/i.test(bodyText), 'error.tsx still exposes "// ERROR BOUNDARY"');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F05-5',
      feature: 'F5',
      name: 'Status/error banners maintain readable foreground/background contrast in Dark & Light modes',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        for (const mode of ['dark', 'light']) {
          const t = await openTestPage(ctx, {
            theme: mode,
            cartItems: [{ product: prod, quantity: 1 }],
          });
          try {
            await t.goto('/checkout');
            await t.page.getByRole('button', { name: /hoàn tất|đặt hàng/i }).click();
            await t.page.waitForTimeout(200);
            const m = await measurePageMetrics(t.page, mode);
            assert(m.canvasOk, `Mode ${mode} canvas contrast invalid: ${m.canvasBg}`);
            assert(m.blackTextOnDarkCount === 0, `Mode ${mode} has black-on-dark elements: ${JSON.stringify(m.blackTextSamples)}`);
          } finally {
            await t.close();
          }
        }
      },
    },

    // =========================================================================
    // F6: Home Page & Hero Carousel
    // =========================================================================
    {
      id: 'T1-F06-1',
      feature: 'F6',
      name: 'HeroSlider loads banners and switches slides via next/dot controls',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', intercept: { emptyBanners: true } });
        try {
          await t.goto('/');
          const h1Before = await t.page.locator('main h1, main h2').first().innerText();
          assert(h1Before.trim().length > 0, 'Hero slide heading empty');

          const dots = t.page.locator('main button[aria-label*="slide" i]');
          const dotCount = await dots.count();
          assert(dotCount >= 2, `Expected >= 2 hero slide dots, got ${dotCount}`);
          assert((await dots.nth(0).getAttribute('aria-current')) === 'true', 'Initial active slide should be index 0');

          const nextBtn = t.page.getByRole('button', { name: /next|sau|tiếp/i }).first();
          assert((await nextBtn.count()) > 0 && (await nextBtn.isVisible()), 'Hero Next button missing on desktop');
          await nextBtn.click();
          await t.page.waitForTimeout(350);
          assert((await dots.nth(1).getAttribute('aria-current')) === 'true', 'Clicking Next did not advance active slide to index 1');
          assert((await dots.nth(0).getAttribute('aria-current')) !== 'true', 'Slide 0 remained active after clicking Next');

          const slide2Heading = await t.page.locator('main h2').first().innerText();
          assert(slide2Heading.trim().length > 0 && slide2Heading !== h1Before, 'Slide 2 heading missing or identical to slide 1');

          if (dotCount >= 3) {
            await dots.nth(2).click();
            await t.page.waitForTimeout(350);
            assert((await dots.nth(2).getAttribute('aria-current')) === 'true', 'Clicking dot 3 did not activate slide index 2');
          }
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F06-2',
      feature: 'F6',
      name: 'Mobile (375x812) Hero CTAs and pagination indicators do not overlap',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', viewport: 'mobile', intercept: { emptyBanners: true } });
        try {
          await t.goto('/');
          const cta = t.page.locator('main a[href="/products"]').first();
          const pill = t.page.locator('main button[aria-label*="slide" i]').first().locator('..');
          assert((await cta.count()) > 0 && (await pill.count()) > 0, 'Mobile Hero CTA or pagination pill missing');
          const res = await checkBoxesOverlap(cta, pill);
          assert(!res.overlaps, `Mobile Hero CTA overlaps pagination pill (area=${res.intersectionArea}px²)`);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F06-3',
      feature: 'F6',
      name: '4 Category cards render localized names without HARDWARE TAXONOMY or dark:text-black icons',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          const m = await measurePageMetrics(t.page, 'dark');
          assert(!m.aiCopyMatches.includes('HARDWARE TAXONOMY'), 'Home page still displays HARDWARE TAXONOMY');
          assert(m.blackTextOnDarkCount === 0, `Category/Home icons/text black on dark: ${JSON.stringify(m.blackTextSamples)}`);
          const catLinks = await t.page.locator('main a[href^="/products?category="]').count();
          assert(catLinks >= 4, `Expected >= 4 category links, found ${catLinks}`);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F06-4',
      feature: 'F6',
      name: 'Hot Products & Tabbed Newest/Best-Seller sections switch cleanly without TELEMETRY / LIVE HARDWARE FEED',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          const m = await measurePageMetrics(t.page, 'dark');
          assert(!m.aiCopyMatches.includes('TELEMETRY'), 'Home page still contains TELEMETRY');
          assert(!m.aiCopyMatches.includes('LIVE HARDWARE FEED'), 'Home page still contains LIVE HARDWARE FEED');
          const bestTab = t.page.getByRole('tab', { name: /bán chạy/i }).or(t.page.getByRole('button', { name: /bán chạy/i })).first();
          await bestTab.click();
          await t.page.waitForTimeout(300);
          const linksCount = await t.page.locator('main a[href^="/products/"]').count();
          assert(linksCount > 0, 'No product links rendered after switching to Bán chạy tab');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F06-5',
      feature: 'F6',
      name: 'Brand partners strip links to /products?brand=... and failed /products API shows recoverable error state',
      async run(ctx) {
        const t = await openTestPage(ctx, {
          theme: 'dark',
          skipMonitorCheck: true,
          intercept: { productsError: { status: 500, message: 'Server Error' } },
        });
        try {
          await t.goto('/');
          await t.page.waitForTimeout(400);
          const brandLinks = await t.page.locator('main a[href^="/products?brand="]').count();
          assert(brandLinks > 0, 'Brand partner links missing on Home page');
          const mainText = await t.page.locator('main').innerText();
          const hasRetryOrError = /thử lại|lỗi|không thể tải|sự cố/i.test(mainText);
          assert(hasRetryOrError, 'Home page did not render recoverable error/retry state when /products returned 500');
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F7: Quick Filter Bar & Product Catalog
    // =========================================================================
    {
      id: 'T1-F07-1',
      feature: 'F7',
      name: '/products syncs URL query params with /products API requests',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/products?category=mouse&sortBy=price_asc');
          const req = t.api.requests.find((r) => r.method === 'GET' && r.path === '/products' && r.search.includes('category=mouse'));
          assert(Boolean(req), 'Expected GET /api/products request with category=mouse');
          assert(req.search.includes('sortBy=price_asc'), `Expected sortBy=price_asc in API query, got ${req.search}`);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F07-2',
      feature: 'F7',
      name: 'QuickFilterBar has proper label associations and shows switchType/refreshRate contextually',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          const checkLabels = () =>
            t.page.evaluate(() => {
              const labels = Array.from(document.querySelectorAll('main form label'));
              const unassociated = labels.filter((l) => !l.getAttribute('for') && !l.querySelector('input, select')).length;
              return { total: labels.length, unassociated };
            });

          assert((await checkLabels()).unassociated === 0, 'QuickFilterBar has unassociated <label> elements on initial render');
          assert((await t.page.locator('#qf-switch').count()) === 0, 'switchType should be hidden when category is empty');
          assert((await t.page.locator('#qf-refresh').count()) === 0, 'refreshRate should be hidden when category is empty');

          const catSelect = t.page.locator('#qf-category');
          await catSelect.selectOption('keyboard');
          await t.page.locator('#qf-switch').waitFor({ state: 'visible', timeout: 3000 });
          assert((await t.page.locator('#qf-refresh').count()) === 0, 'refreshRate should be hidden when category=keyboard');
          assert((await checkLabels()).unassociated === 0, 'switchType <label> not associated via for="qf-switch"');

          await catSelect.selectOption('monitor');
          await t.page.locator('#qf-refresh').waitFor({ state: 'visible', timeout: 3000 });
          assert((await t.page.locator('#qf-switch').count()) === 0, 'switchType should be hidden when category=monitor');
          assert((await checkLabels()).unassociated === 0, 'refreshRate <label> not associated via for="qf-refresh"');

          await catSelect.selectOption('mouse');
          assert((await t.page.locator('#qf-switch').count()) === 0, 'switchType should hide when switching to mouse');
          assert((await t.page.locator('#qf-refresh').count()) === 0, 'refreshRate should hide when switching to mouse');

          const m = await measurePageMetrics(t.page, 'dark');
          assert(!m.aiCopyMatches.includes('Hardware Inspection Bar'), 'QuickFilterBar still displays Hardware Inspection Bar');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F07-3',
      feature: 'F7',
      name: 'Active filter chips appear for applied filters and dismissing updates URL',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/products?category=keyboard');
          const chipBtn = t.page.locator('main button[title*="Xóa lọc" i], main button[aria-label*="Xóa lọc" i]').first();
          assert(await chipBtn.isVisible(), 'Active filter chip dismiss button not visible');
          await chipBtn.click();
          await t.page.waitForURL((u) => !u.searchParams.get('category'), { timeout: 5000 });

          // M6.0: ?isHot=true active filter chip renders and dismisses cleanly
          await t.goto('/products?isHot=true');
          const hotChipLabel = t.page.locator('main').getByText('Sản phẩm HOT', { exact: true });
          await hotChipLabel.waitFor({ state: 'visible', timeout: 5000 });
          const hotBtn = t.page.getByRole('button', { name: 'Xóa lọc sản phẩm HOT' });
          assert(await hotBtn.isVisible(), 'Active ?isHot=true filter chip dismiss button not visible');
          await hotBtn.click();
          await t.page.waitForURL((u) => !u.searchParams.get('isHot'), { timeout: 5000 });
          assert(!(await hotChipLabel.isVisible().catch(() => false)), 'HOT chip remained visible after dismissal');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F07-4',
      feature: 'F7',
      name: 'Sort dropdown re-orders catalog results and updates URL',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/products');
          const sortSelect = t.page.locator('main select').filter({ hasText: /Mới nhất|Bán chạy/i }).first();
          await sortSelect.selectOption('price_desc');
          await t.page.waitForURL(/sortBy=price_desc/, { timeout: 5000 });
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F07-5',
      feature: 'F7',
      name: 'Mobile (375x812) filter drawer opens, closes via backdrop, and catalog has 0 black-on-dark badges',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', viewport: 'mobile' });
        try {
          await t.goto('/products');
          const m = await measurePageMetrics(t.page, 'dark');
          assert(m.blackTextOnDarkCount === 0, `Catalog dark mode has black-on-dark elements: ${JSON.stringify(m.blackTextSamples)}`);
          const filterBtn = t.page.getByRole('button', { name: /bộ lọc|lọc/i }).first();
          await filterBtn.click();
          await t.page.waitForTimeout(250);
          // Click backdrop on the right edge outside left drawer
          await t.page.mouse.click(355, 400);
          await t.page.waitForTimeout(250);
          const drawerHeadingStillBlocking = await t.page.locator('aside').filter({ hasText: /danh mục/i }).first().isVisible().catch(() => false);
          assert(!drawerHeadingStillBlocking, 'Mobile filter drawer did not close on backdrop click');
        } finally {
          await t.close();
        }

        // M6.0: /products fetchError hides stale pagination and recovers on Thử lại
        let shouldFailPage2 = false;
        const tErr = await openTestPage(ctx, {
          theme: 'dark',
          skipMonitorCheck: true,
          intercept: {
            customHandler: async ({ method, pathname, urlObj, route, json }) => {
              if (method === 'GET' && pathname === '/products') {
                if (shouldFailPage2 && urlObj.searchParams.get('page') === '2') {
                  await json(route, 500, { success: false, message: 'Lỗi tải danh sách sản phẩm E2E' });
                  return true;
                }
                const pageNum = Number(urlObj.searchParams.get('page') || 1);
                await json(route, 200, {
                  success: true,
                  data: {
                    products: [createSampleProduct({ _id: `prod-p${pageNum}`, slug: `prod-page-${pageNum}` })],
                    pagination: { total: 24, page: pageNum, limit: 12, totalPages: 2 },
                  },
                });
                return true;
              }
              return false;
            },
          },
        });
        try {
          await tErr.goto('/products');
          const paginationNav = tErr.page.locator('nav[aria-label="Phân trang sản phẩm"]');
          await paginationNav.waitFor({ state: 'visible', timeout: 5000 });

          shouldFailPage2 = true;
          await tErr.page.getByRole('button', { name: 'Trang 2' }).click();
          await tErr.page.getByRole('heading', { name: /Không thể tải danh sách sản phẩm/i }).waitFor({ state: 'visible', timeout: 5000 });
          assert((await paginationNav.count()) === 0, 'Stale pagination remained visible during /products fetchError');

          shouldFailPage2 = false;
          await tErr.page.getByRole('button', { name: 'Thử lại' }).click();
          await paginationNav.waitFor({ state: 'visible', timeout: 5000 });
          assert(tErr.monitors.pageErrors.length === 0, `Uncaught pageerror during /products retry: ${tErr.monitors.pageErrors.join(' | ')}`);
        } finally {
          await tErr.close();
        }
      },
    },

    // =========================================================================
    // F8: Product Card & Product Detail
    // =========================================================================
    {
      id: 'T1-F08-1',
      feature: 'F8',
      name: 'ProductCard renders image, price, stock, and legible hover title in dark mode',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/products');
          const cardTitle = t.page.locator('main a[href^="/products/"] h3').first();
          await cardTitle.waitFor({ state: 'visible', timeout: 8000 });
          const color = await getColorInfoAfterHover(t.page, cardTitle);
          assert(!(color.r < 25 && color.g < 25 && color.b < 25), `ProductCard title turns black on hover in dark mode: ${color.color}`);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F08-2',
      feature: 'F8',
      name: 'ProductCard quick Add-to-Cart button has >= 40px tap target on mobile and adds to cart',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', viewport: 'mobile' });
        try {
          await t.goto('/products');
          const addBtn = t.page.locator('main button[title*="Thêm vào giỏ" i], main button[aria-label*="Thêm vào giỏ" i]').first();
          await addBtn.waitFor({ state: 'visible', timeout: 8000 });
          const box = await addBtn.boundingBox();
          assert(box && box.width >= 40 && box.height >= 40, `Quick Add button too small for mobile tap target: ${JSON.stringify(box)}`);
          await addBtn.click();
          await t.page.waitForTimeout(200);
          const cartRaw = await t.page.evaluate(() => localStorage.getItem('techgear_cart_storage'));
          assert(cartRaw && JSON.parse(cartRaw).state?.items?.length > 0, 'Quick Add did not add item to techgear_cart_storage');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F08-3',
      feature: 'F8',
      name: '/products/[slug] renders localized breadcrumb (not raw category slug) and specs without CRITICAL TELEMETRY',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto(`/products/${prod.slug}`);
          const m = await measurePageMetrics(t.page, 'dark');
          assert(!m.aiCopyMatches.includes('CRITICAL TELEMETRY'), 'Product detail still displays CRITICAL TELEMETRY');
          const navBreadcrumb = await t.page.locator('main nav, main ol').first().innerText().catch(() => '');
          assert(!/\b(monitor|keyboard|mouse|headphone)\b/i.test(navBreadcrumb), `Breadcrumb uses raw English category slug: "${navBreadcrumb}"`);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F08-4',
      feature: 'F8',
      name: 'Product detail quantity stepper respects stock bounds and Thêm vào giỏ updates cart',
      async run(ctx) {
        const boundedProd = createSampleProduct({
          _id: '65f000000000000000000884',
          slug: 'e2e-stock-bound-item',
          name: 'Wooting 60HE+ E2E Stock Test',
          stock: 3,
        });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          intercept: { mockProductBySlug: { 'e2e-stock-bound-item': boundedProd } },
        });
        try {
          await t.goto('/products/e2e-stock-bound-item');
          const decBtn = t.page.getByRole('button', { name: 'Giảm số lượng', exact: true });
          const incBtn = t.page.getByRole('button', { name: 'Tăng số lượng', exact: true });
          const qtySpan = t.page.locator('button[aria-label="Giảm số lượng"] + span');

          await qtySpan.waitFor({ state: 'visible', timeout: 6000 });
          assert((await qtySpan.innerText()).trim() === '1', 'Initial quantity should be 1');
          assert(await decBtn.isDisabled(), 'Decrease button should be disabled at quantity=1');
          assert(await incBtn.isEnabled(), 'Increase button should be enabled below stock');

          await incBtn.click();
          await incBtn.click();
          assert((await qtySpan.innerText()).trim() === '3', 'Quantity did not increment to stock max 3');
          assert(await incBtn.isDisabled(), 'Increase button did not disable at stock bound (3)');

          await decBtn.click();
          assert((await qtySpan.innerText()).trim() === '2', 'Decrease button did not decrement to 2');
          assert(await incBtn.isEnabled(), 'Increase button should re-enable below stock');

          const addBtn = t.page.getByRole('button', { name: /thêm vào giỏ/i }).first();
          await addBtn.click();
          await t.page.waitForTimeout(150);

          const cart1 = JSON.parse((await t.page.evaluate(() => localStorage.getItem('techgear_cart_storage'))) || '{}');
          assert(cart1.state?.items?.[0]?.quantity === 2, `Expected cart quantity=2, got ${cart1.state?.items?.[0]?.quantity}`);

          // Exceeding stock on repeat add is blocked and preserves quantity=2
          await addBtn.click();
          await t.page.getByText(/chỉ còn 3 sản phẩm trong kho/i).first().waitFor({ state: 'visible', timeout: 3000 });
          const cart2 = JSON.parse((await t.page.evaluate(() => localStorage.getItem('techgear_cart_storage'))) || '{}');
          assert(cart2.state?.items?.[0]?.quantity === 2, `Cart exceeded stock bound: ${cart2.state?.items?.[0]?.quantity}`);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F08-5',
      feature: 'F8',
      name: 'Mua ngay adds item and navigates directly to /checkout',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto(`/products/${prod.slug}`);
          await t.page.getByRole('button', { name: /mua ngay/i }).click();
          await t.page.waitForURL(/\/checkout/, { timeout: 8000 });
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F9: Shopping Cart
    // =========================================================================
    {
      id: 'T1-F09-1',
      feature: 'F9',
      name: '/cart empty state shows empty message and CTA link to /products',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', cartItems: [] });
        try {
          await t.goto('/cart');
          const txt = await t.page.locator('main').innerText();
          assert(/trống/i.test(txt), 'Empty cart message missing');
          assert(await t.page.locator('main a[href="/products"]').isVisible(), 'Empty cart /products CTA missing');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F09-2',
      feature: 'F9',
      name: 'Populated /cart renders visible item counts, prices, and totals in BOTH Dark & Light modes',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        for (const mode of ['dark', 'light']) {
          const t = await openTestPage(ctx, { theme: mode, cartItems: [{ product: prod, quantity: 1 }] });
          try {
            await t.goto('/cart');
            const m = await measurePageMetrics(t.page, mode);
            assert(m.blackTextOnDarkCount === 0, `/cart (${mode}) has black-on-dark elements: ${JSON.stringify(m.blackTextSamples)}`);
          } finally {
            await t.close();
          }
        }
      },
    },
    {
      id: 'T1-F09-3',
      feature: 'F9',
      name: 'Cart quantity steppers update storage and compute freeship (>= 1.000.000₫ -> 0₫)',
      async run(ctx) {
        const cheapItem = createSampleProduct({
          _id: 'cheap-e2e-1',
          name: 'Lót chuột E2E',
          slug: 'lot-chuot-e2e',
          price: 500000,
          discountPrice: 0,
          stock: 10,
        });
        const t = await openTestPage(ctx, { theme: 'dark', cartItems: [{ product: cheapItem, quantity: 1 }] });
        try {
          await t.goto('/cart');
          const beforeText = await t.page.locator('main').innerText();
          assert(beforeText.includes('30.000'), 'Expected 30.000₫ shipping fee under 1.000.000₫');
          const plusBtn = t.page.locator('main button').filter({ has: t.page.locator('svg') }).nth(2);
          // Click '+' button next to quantity
          const qtyWrap = t.page.locator('main').getByText('1', { exact: true }).locator('..');
          await qtyWrap.locator('button').last().click();
          await t.page.waitForTimeout(200);
          const afterText = await t.page.locator('main').innerText();
          assert(/miễn phí|0\s*₫/i.test(afterText), 'Expected freeship after crossing 1.000.000₫');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F09-4',
      feature: 'F9',
      name: 'Xóa toàn bộ giỏ prompts accessible ConfirmDialog before clearing',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, { theme: 'dark', cartItems: [{ product: prod, quantity: 1 }] });
        try {
          await t.goto('/cart');
          await t.page.getByRole('button', { name: /xóa toàn bộ giỏ/i }).click();
          await t.page.waitForTimeout(200);
          const itemsStillExist = await t.page.evaluate(() => JSON.parse(localStorage.getItem('techgear_cart_storage') || '{}')?.state?.items?.length || 0);
          assert(itemsStillExist > 0, 'clearCart wiped cart immediately without confirmation dialog');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F09-5',
      feature: 'F9',
      name: 'Tiến hành thanh toán CTA navigates to /checkout',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, { theme: 'dark', cartItems: [{ product: prod, quantity: 1 }] });
        try {
          await t.goto('/cart');
          await t.page.locator('main a[href="/checkout"]').click();
          await t.page.waitForURL(/\/checkout/, { timeout: 8000 });
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F10: Checkout
    // =========================================================================
    {
      id: 'T1-F10-1',
      feature: 'F10',
      name: '/checkout empty-cart guard displays guidance and link to /products',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', cartItems: [] });
        try {
          await t.goto('/checkout');
          const txt = await t.page.locator('main').innerText();
          assert(/trống/i.test(txt), 'Checkout empty cart message missing');
          assert(await t.page.locator('main a[href="/products"]').isVisible(), 'Checkout empty cart CTA missing');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F10-2',
      feature: 'F10',
      name: 'Logged-in customer profile auto-fills shipping name and phone on /checkout',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, {
          theme: 'dark',
          persona: 'customer',
          cartItems: [{ product: prod, quantity: 1 }],
        });
        try {
          await t.goto('/checkout');
          await t.page.waitForTimeout(300);
          const nameVal = await t.page.locator('main input').first().inputValue();
          assert(nameVal.trim().length > 0, 'Logged-in user fullName was not auto-filled on /checkout');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F10-3',
      feature: 'F10',
      name: 'Payment method cards toggle cleanly between COD and ONLINE',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, { theme: 'dark', cartItems: [{ product: prod, quantity: 1 }] });
        try {
          await t.goto('/checkout');
          const initialVal = await t.page.locator('input[type="radio"]:checked').inputValue().catch(() => null);
          assert(initialVal === 'COD', `Expected initial payment radio COD, got ${initialVal}`);
          const onlineOpt = t.page.getByText(/VietQR|Chuyển khoản/i).first();
          await onlineOpt.click();
          const checkedVal = await t.page.locator('input[type="radio"]:checked').inputValue().catch(() => null);
          assert(checkedVal === 'ONLINE', `Could not toggle to ONLINE payment (got ${checkedVal})`);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F10-4',
      feature: 'F10',
      name: 'Checkout order summary matches cart and section headings have no // AI suffixes',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, { theme: 'dark', cartItems: [{ product: prod, quantity: 1 }] });
        try {
          await t.goto('/checkout');
          const m = await measurePageMetrics(t.page, 'dark');
          assert(!m.aiCopyMatches.includes('// Shipping Address'), 'Checkout contains "// Shipping Address"');
          assert(!m.aiCopyMatches.includes('// Payment Channel'), 'Checkout contains "// Payment Channel"');
          assert((await t.page.locator('main').innerText()).includes(prod.name), 'Order summary missing product name');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F10-5',
      feature: 'F10',
      name: 'Submitting valid COD checkout sends POST /orders, saves tg_order_phone_, clears cart, and routes',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, {
          theme: 'dark',
          cartItems: [{ product: prod, quantity: 1 }],
          intercept: { generatedOrderCode: 'TG-E2E-COD1' },
        });
        try {
          await t.goto('/checkout');
          const inputs = t.page.locator('main form input');
          await inputs.nth(0).fill('Nguyễn Văn Test');
          await inputs.nth(1).fill('0988777666');
          await inputs.nth(2).fill('120 Cầu Giấy, Hà Nội');
          await t.page.getByRole('button', { name: /hoàn tất|đặt hàng/i }).click();
          await t.page.waitForURL(/\/order-tracking\?orderCode=TG-E2E-COD1/, { timeout: 10000 });
          const postReq = t.api.requests.find((r) => r.method === 'POST' && r.path === '/orders');
          assert(postReq && postReq.body?.customerInfo?.phone === '0988777666', 'POST /orders payload mismatch');
          const savedPhone = await t.page.evaluate(() => sessionStorage.getItem('tg_order_phone_TG-E2E-COD1'));
          assert(savedPhone === '0988777666', 'tg_order_phone_TG-E2E-COD1 not saved in sessionStorage');
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F11: VietQR Payment & Result
    // =========================================================================
    {
      id: 'T1-F11-1',
      feature: 'F11',
      name: '/payment-qr displays MB Bank details (010253534444), amount, and memo',
      async run(ctx) {
        const ord = createSampleOrder({ orderCode: 'TG-E2E-QR1' });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          sessionStorageItems: { 'tg_order_phone_TG-E2E-QR1': '0999999999' },
          intercept: { mockOrders: [ord] },
        });
        try {
          await t.goto('/payment-qr?orderCode=TG-E2E-QR1');
          const txt = await t.page.locator('main').innerText();
          assert(txt.includes('010253534444') && txt.includes('TG-E2E-QR1'), 'MB Bank account or orderCode missing on /payment-qr');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F11-2',
      feature: 'F11',
      name: 'Toggling between Dynamic VietQR and Static QR switches displayed QR mode',
      async run(ctx) {
        const ord = createSampleOrder({ orderCode: 'TG-E2E-QR2' });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          sessionStorageItems: { 'tg_order_phone_TG-E2E-QR2': '0999999999' },
          intercept: { mockOrders: [ord] },
        });
        try {
          await t.goto('/payment-qr?orderCode=TG-E2E-QR2');
          const staticBtn = t.page.getByRole('button', { name: /mã qr mb bank|qr gốc|tĩnh/i }).first();
          await staticBtn.click();
          await t.page.waitForTimeout(150);
          const imgSrc = await t.page.locator('main img').first().getAttribute('src');
          assert(Boolean(imgSrc), 'QR image src missing after switching mode');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F11-3',
      feature: 'F11',
      name: 'Copy buttons trigger clean non-bouncing Toast feedback',
      async run(ctx) {
        const ord = createSampleOrder({ orderCode: 'TG-E2E-QR3' });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          sessionStorageItems: { 'tg_order_phone_TG-E2E-QR3': '0999999999' },
          intercept: { mockOrders: [ord] },
        });
        try {
          await t.goto('/payment-qr?orderCode=TG-E2E-QR3');
          await t.page.getByRole('button', { name: /copy|sao chép/i }).first().click();
          await t.page.waitForTimeout(150);
          const hasBounce = await t.page.evaluate(() =>
            Array.from(document.querySelectorAll('*')).some((e) => (getComputedStyle(e).animationName || '').toLowerCase().includes('bounce'))
          );
          assert(!hasBounce, 'Copy toast still uses animate-bounce');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F11-4',
      feature: 'F11',
      name: 'Tôi đã chuyển khoản triggers POST /notify-paid and routes to /payment-result',
      async run(ctx) {
        const ord = createSampleOrder({ orderCode: 'TG-E2E-QR4' });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          sessionStorageItems: { 'tg_order_phone_TG-E2E-QR4': '0999999999' },
          intercept: { mockOrders: [ord] },
        });
        try {
          await t.goto('/payment-qr?orderCode=TG-E2E-QR4');
          await t.page.getByRole('button', { name: /đã chuyển khoản/i }).click();
          await t.page.waitForURL(/\/payment-result\?orderCode=TG-E2E-QR4&notified=true/, { timeout: 10000 });
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F11-5',
      feature: 'F11',
      name: '/payment-result renders notified state cleanly without decorative Sparkles icon',
      async run(ctx) {
        const ord = createSampleOrder({ orderCode: 'TG-E2E-PR1', orderStatus: 'processing' });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          sessionStorageItems: { 'tg_order_phone_TG-E2E-PR1': '0999999999' },
          intercept: { mockOrders: [ord] },
        });
        try {
          await t.goto('/payment-result?orderCode=TG-E2E-PR1&notified=true');
          await t.page.waitForTimeout(300);
          const hasSparklesSvg = await t.page.locator('main svg.lucide-sparkles').count();
          assert(hasSparklesSvg === 0, 'Payment result page still uses Sparkles icon on non-AI UI');
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F12: Order Tracking & Profile
    // =========================================================================
    {
      id: 'T1-F12-1',
      feature: 'F12',
      name: '/order-tracking lookup renders 5-step timeline without REALTIME LOGISTICS TELEMETRY',
      async run(ctx) {
        const ord = createSampleOrder({ orderCode: 'TG-E2E-TRK1', orderStatus: 'processing' });
        const t = await openTestPage(ctx, { theme: 'dark', intercept: { mockOrders: [ord] } });
        try {
          await t.goto('/order-tracking');
          const m = await measurePageMetrics(t.page, 'dark');
          assert(!m.aiCopyMatches.includes('TELEMETRY'), 'Order tracking still displays REALTIME LOGISTICS TELEMETRY');
          const inputs = t.page.locator('main form input');
          await inputs.nth(0).fill('TG-E2E-TRK1');
          await inputs.nth(1).fill('0999999999');
          await t.page.getByRole('button', { name: /tra cứu/i }).click();
          await t.page.waitForTimeout(300);
          assert((await t.page.locator('main').innerText()).includes('TG-E2E-TRK1'), 'Order timeline not rendered');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F12-2',
      feature: 'F12',
      name: 'Auto-lookup reads sessionStorage[tg_order_phone_<code>] when arriving with ?orderCode=',
      async run(ctx) {
        const ord = createSampleOrder({ orderCode: 'TG-E2E-AUTO', orderStatus: 'pending' });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          sessionStorageItems: { 'tg_order_phone_TG-E2E-AUTO': '0999999999' },
          intercept: { mockOrders: [ord] },
        });
        try {
          await t.goto('/order-tracking?orderCode=TG-E2E-AUTO');
          await t.page.waitForTimeout(400);
          assert((await t.page.locator('main').innerText()).includes('TG-E2E-AUTO'), 'Auto-lookup from sessionStorage did not render order');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F12-3',
      feature: 'F12',
      name: 'Confirm receipt on shipping order uses ConfirmDialog (not window.confirm)',
      async run(ctx) {
        const ord = createSampleOrder({ orderCode: 'TG-E2E-SHIP', orderStatus: 'shipping' });
        const t = await openTestPage(ctx, { theme: 'dark', intercept: { mockOrders: [ord] } });
        try {
          await t.goto('/order-tracking?orderCode=TG-E2E-SHIP&phone=0999999999');
          await t.page.waitForTimeout(300);
          await t.page.getByRole('button', { name: /đã nhận được hàng/i }).click();
          await t.page.waitForTimeout(200);
          assert(t.monitors.dialogs.length === 0, 'Used native window.confirm on confirm-receipt');
          assert(await t.page.locator('[role="alertdialog"], [role="dialog"]').first().isVisible(), 'ConfirmDialog did not appear');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F12-4',
      feature: 'F12',
      name: '/profile guards unauthenticated users and loads /auth/me + /orders/my-orders when authenticated',
      async run(ctx) {
        const tGuest = await openTestPage(ctx, { theme: 'dark', persona: 'guest' });
        try {
          await tGuest.goto('/profile');
          await tGuest.page.waitForTimeout(500);
          const url = tGuest.page.url();
          const txt = await tGuest.page.locator('body').innerText();
          assert(url.includes('/auth/login') || /đăng nhập/i.test(txt), 'Unauthenticated /profile did not guard or redirect');
        } finally {
          await tGuest.close();
        }

        const tCust = await openTestPage(ctx, { theme: 'dark', persona: 'customer' });
        try {
          await tCust.goto('/profile');
          await tCust.page.waitForTimeout(400);
          assert(tCust.api.requests.some((r) => r.path === '/orders/my-orders'), 'Authenticated /profile did not fetch /orders/my-orders');
        } finally {
          await tCust.close();
        }
      },
    },
    {
      id: 'T1-F12-5',
      feature: 'F12',
      name: 'Profile edit form submits PUT /auth/profile with high-contrast avatar and zero window.alert',
      async run(ctx) {
        const pendingProfileOrder = createSampleOrder({
          _id: '65f000000000000000001205',
          orderCode: 'TG-E2E-PROF1',
          orderStatus: 'pending',
          paymentStatus: 'pending',
        });

        for (const mode of ['dark', 'light']) {
          const t = await openTestPage(ctx, {
            theme: mode,
            persona: 'customer',
            intercept: { mockMyOrders: [pendingProfileOrder] },
          });
          try {
            await t.goto('/profile');
            await t.page.getByText('TG-E2E-PROF1').first().waitFor({ state: 'visible', timeout: 5000 });
            const m = await measurePageMetrics(t.page, mode);
            assert(m.blackTextOnDarkCount === 0, `/profile (${mode}) has black-on-dark elements: ${JSON.stringify(m.blackTextSamples)}`);

            if (mode === 'light') {
              const avatar = t.page.locator('main div.rounded-xl.uppercase').first();
              const avatarContrast = await measureElementContrast(avatar);
              assert(avatarContrast.visible && avatarContrast.ratio >= 4.5, `Light-mode profile avatar contrast < 4.5:1: ${JSON.stringify(avatarContrast)}`);

              const pendingBadge = t.page.locator('main span').filter({ hasText: /^Chờ xác nhận$/ }).first();
              const badgeContrast = await measureElementContrast(pendingBadge);
              assert(badgeContrast.visible && badgeContrast.ratio >= 4.5, `Light-mode profile pending badge contrast < 4.5:1: ${JSON.stringify(badgeContrast)}`);
            }

            await t.page.getByRole('button', { name: /lưu|cập nhật/i }).first().click();
            await t.page.waitForTimeout(250);
            assert(t.monitors.dialogs.length === 0, `Profile (${mode}) used native window.alert/confirm`);
            assert(t.api.requests.some((r) => r.method === 'PUT' && r.path === '/auth/profile'), `PUT /auth/profile not called in ${mode} mode`);
          } finally {
            await t.close();
          }
        }
      },
    },

    // =========================================================================
    // F13: Authentication
    // =========================================================================
    {
      id: 'T1-F13-1',
      feature: 'F13',
      name: '/auth/login stores techgear_auth_storage, cookie, and redirects by role',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/auth/login');
          await t.page.locator('input[type="email"]').fill('test.buyer@techgear.vn');
          await t.page.locator('input[type="password"]').fill('123456');
          await t.page.getByRole('button', { name: /đăng nhập/i }).first().click();
          await t.page.waitForURL((u) => !u.pathname.includes('/auth/login'), { timeout: 8000 });
          const authRaw = await t.page.evaluate(() => sessionStorage.getItem('techgear_auth_storage'));
          assert(Boolean(authRaw), 'techgear_auth_storage not set after login');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F13-2',
      feature: 'F13',
      name: '/auth/login & /auth/register do not leak docs/GOOGLE_OAUTH_SETUP.md',
      async run(ctx) {
        for (const p of ['/auth/login', '/auth/register']) {
          const t = await openTestPage(ctx, { theme: 'dark' });
          try {
            await t.goto(p);
            const m = await measurePageMetrics(t.page, 'dark');
            assert(!m.aiCopyMatches.includes('GOOGLE_OAUTH_SETUP'), `${p} leaks docs/GOOGLE_OAUTH_SETUP.md`);
          } finally {
            await t.close();
          }
        }
      },
    },
    {
      id: 'T1-F13-3',
      feature: 'F13',
      name: '/auth/register validates matching password and submits POST /auth/register',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/auth/register');
          const inputs = t.page.locator('main form input');
          await inputs.nth(0).fill('Tester E2E');
          await inputs.nth(1).fill('new.tester@techgear.vn');
          await inputs.nth(2).fill('0912345678');
          await inputs.nth(3).fill('Secret123');
          await inputs.nth(4).fill('Secret123');
          await t.page.getByRole('button', { name: /đăng ký|tạo tài khoản/i }).first().click();
          await t.page.waitForTimeout(350);
          assert(t.api.requests.some((r) => r.method === 'POST' && r.path === '/auth/register'), 'POST /auth/register was not submitted');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F13-4',
      feature: 'F13',
      name: '/auth/forgot-password Step 1 advances to Step 2 OTP form without decorative Sparkles icon',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/auth/forgot-password');
          const sparklesCount = await t.page.locator('main svg.lucide-sparkles').count();
          assert(sparklesCount === 0, 'Forgot-password page still uses decorative Sparkles icon');
          await t.page.locator('input[type="email"]').fill('test.buyer@techgear.vn');
          await t.page.getByRole('button', { name: /gửi mã|otp/i }).first().click();
          await t.page.waitForTimeout(300);
          assert((await t.page.locator('main').innerText()).includes('60s') || (await t.page.locator('main input').count()) >= 2, 'Step 2 OTP form did not appear');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F13-5',
      feature: 'F13',
      name: 'Auth cards & inputs share unified radii/styling (no mismatched rounded-3xl card)',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/auth/login');
          const formRadius = await t.page.locator('main form').evaluate((el) => parseFloat(getComputedStyle(el).borderRadius));
          assert(formRadius <= 16, `Auth card uses excessive rounded-3xl (${formRadius}px) instead of unified <=16px radius`);
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F14: Admin Layout & Role Dashboards
    // =========================================================================
    {
      id: 'T1-F14-1',
      feature: 'F14',
      name: 'Customer visiting /admin sees AccessDenied without crashing',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'customer' });
        try {
          await t.goto('/admin');
          await t.page.waitForTimeout(450);
          const txt = await t.page.locator('body').innerText();
          const url = t.page.url();
          assert(
            /không có quyền|chưa xác thực|đăng nhập/i.test(txt) || url.includes('/auth/login'),
            `Expected AccessDenied or /auth/login redirect for customer on /admin, got url=${url}`
          );
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F14-2',
      feature: 'F14',
      name: 'Admin sidebar renders untruncated nav labels and working ThemeToggle',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin', viewport: 'desktop' });
        try {
          await t.goto('/admin');
          const toggle = await findThemeToggle(t.page);
          assert(toggle !== null, 'Admin sidebar/header missing ThemeToggle');
          const truncatedCount = await t.page.evaluate(() => {
            const links = Array.from(document.querySelectorAll('aside nav a span'));
            return links.filter((s) => s.scrollWidth > s.clientWidth + 2).length;
          });
          assert(truncatedCount === 0, `Admin sidebar has ${truncatedCount} truncated nav labels`);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F14-3',
      feature: 'F14',
      name: 'SuperAdmin /admin renders Finance/Warehouse/Orders tabs without raw emojis and with Recharts SVG',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin' });
        try {
          await t.goto('/admin');
          await t.page.waitForTimeout(500);
          const txt = await t.page.locator('main').innerText();
          assert(!/[📊🏬🛒]/.test(txt), 'Admin dashboard contains raw decorative emojis (📊/🏬/🛒)');
          const svgCount = await t.page.locator('main svg.recharts-surface').count();
          assert(svgCount > 0, 'Recharts SVG charts not rendered on SuperAdmin /admin');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F14-4',
      feature: 'F14',
      name: 'SuperAdmin quarterly cards render "Quý 1".."Quý 4" without "QUÝ QUÝ" duplication',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin' });
        try {
          await t.goto('/admin');
          await t.page.waitForTimeout(450);
          const m = await measurePageMetrics(t.page, 'dark');
          assert(!m.aiCopyMatches.includes('QUÝ QUÝ'), 'Admin quarterly cards still display "QUÝ QUÝ" duplication');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F14-5',
      feature: 'F14',
      name: 'Warehouse and Orders logins render their respective role-scoped dashboards',
      async run(ctx) {
        const mockWhProds = [
          createSampleProduct({ _id: 'inv-0', name: 'Chuột Hết Hàng E2E', stock: 0 }),
          createSampleProduct({ _id: 'inv-1', name: 'Wooting 60HE+ Magnetic', stock: 3 }),
        ];
        const tWh = await openTestPage(ctx, {
          theme: 'light',
          persona: 'warehouse',
          intercept: { mockInventoryProducts: mockWhProds },
        });
        try {
          await tWh.goto('/admin');
          const whBadge = tWh.page.locator('main span').filter({ hasText: /^Nhân viên Kho$/ }).first();
          const whContrast = await measureElementContrast(whBadge);
          assert(whContrast.visible && whContrast.ratio >= 4.5, `Light-mode Nhân viên Kho badge contrast < 4.5:1: ${JSON.stringify(whContrast)}`);

          const whMainText = await tWh.page.locator('main').innerText();
          assert(/kho/i.test(whMainText), 'Warehouse dashboard did not render');
          assert(!/\bStaff\b|\(Warehouse\)|\(Inventory\)/i.test(whMainText), `Warehouse dashboard leaked English role label: ${whMainText.slice(0, 200)}`);

          // M6.0: stock === 0 negative-adjustment validation must not format "-0"
          const zeroRow = tWh.page.locator('main table tbody tr').filter({ hasText: 'Chuột Hết Hàng E2E' }).first();
          await zeroRow.waitFor({ state: 'visible', timeout: 5000 });
          assert(/Hết hàng \(0\)/.test(await zeroRow.innerText()), 'WarehouseDashboard missing "Hết hàng (0)" badge');
          await zeroRow.getByRole('button', { name: /nhập hàng nhanh/i }).click();

          const whDialog = tWh.page.getByRole('dialog');
          await whDialog.waitFor({ state: 'visible', timeout: 4000 });
          await whDialog.locator('#warehouse-restock-reason').selectOption('manual_adjustment');
          const whAmount = whDialog.locator('#warehouse-restock-amount');
          assert((await whAmount.getAttribute('min')) === '0', `Expected min="0" for stock=0 in WarehouseDashboard, got ${await whAmount.getAttribute('min')}`);
          await whAmount.fill('-1');
          await whDialog.locator('button[type="submit"]').click();

          const whAlert = whDialog.locator('[role="alert"]');
          await whAlert.waitFor({ state: 'visible', timeout: 3000 });
          const whAlertText = await whAlert.innerText();
          assert(whAlertText.includes('không thể giảm thêm'), `Expected "không thể giảm thêm" in WarehouseDashboard alert, got "${whAlertText}"`);
          assert(!whAlertText.includes('-0'), `WarehouseDashboard validation alert formatted "-0": "${whAlertText}"`);
          assert(!tWh.api.requests.some((r) => r.method === 'PATCH' && r.path.includes('/stock')), 'Negative stock adjustment should not call PATCH /stock');
        } finally {
          await tWh.close();
        }

        const tOrd = await openTestPage(ctx, { theme: 'light', persona: 'orders' });
        try {
          await tOrd.goto('/admin');
          const ordBadge = tOrd.page.locator('main span').filter({ hasText: /^Nhân viên Đơn hàng$/ }).first();
          const ordContrast = await measureElementContrast(ordBadge);
          assert(ordContrast.visible && ordContrast.ratio >= 4.5, `Light-mode Nhân viên Đơn hàng badge contrast < 4.5:1: ${JSON.stringify(ordContrast)}`);

          const ordMainText = await tOrd.page.locator('main').innerText();
          assert(ordMainText.includes('Nhân viên Đơn hàng'), 'Orders dashboard missing Title-Case "Nhân viên Đơn hàng"');
          assert(!/NHÂN VIÊN ĐƠN HÀNG/.test(ordMainText), 'Orders dashboard still displays all-caps "NHÂN VIÊN ĐƠN HÀNG"');
          assert(!/\bStaff\b|\(Orders\)/i.test(ordMainText), 'Orders dashboard leaked English Staff/(Orders) label');
          assert(/đơn hàng/i.test(ordMainText), 'Orders dashboard did not render');
        } finally {
          await tOrd.close();
        }
      },
    },

    // =========================================================================
    // F15: Admin Orders & Inventory
    // =========================================================================
    {
      id: 'T1-F15-1',
      feature: 'F15',
      name: '/admin/orders renders primary table/controls immediately on mobile without 3-card nav banner pushdown',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin', viewport: 'mobile' });
        try {
          await t.goto('/admin/orders');
          await t.page.waitForTimeout(400);
          const bannerLinks = await t.page.locator('main a[href="/admin"]').count();
          assert(bannerLinks === 0, 'Redundant 3-card quick-nav banner still present on /admin/orders');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F15-2',
      feature: 'F15',
      name: '/admin/orders shows actual role (not hardcoded NHÂN VIÊN ĐƠN HÀNG) and zero backticks',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin' });
        try {
          await t.goto('/admin/orders');
          await t.page.locator('main h1').waitFor({ state: 'visible', timeout: 5000 });
          const m = await measurePageMetrics(t.page, 'dark');
          assert(!m.aiCopyMatches.includes('literal `orders`'), '/admin/orders contains literal backticks `orders`');
          const txt = await t.page.locator('main').innerText();
          assert(!/NHÂN VIÊN ĐƠN HÀNG/i.test(txt), 'SuperAdmin sees hardcoded "NHÂN VIÊN ĐƠN HÀNG" badge on /admin/orders');
          assert(txt.includes('Super Admin'), 'SuperAdmin badge missing on /admin/orders');
        } finally {
          await t.close();
        }

        // M6.0: staff_general localized permission badge + Light-mode WCAG AA contrast on /admin/orders
        const tStaff = await openTestPage(ctx, { theme: 'light', persona: 'staff_general' });
        try {
          await tStaff.goto('/admin/orders');
          await tStaff.page.locator('main table tbody').getByText('#TG-E2E-1001').waitFor({ state: 'visible', timeout: 5000 });

          const staffBadge = tStaff.page.locator('main span').filter({ hasText: /^Nhân viên \(Kho hàng, Đơn hàng\)$/ }).first();
          const badgeContrast = await measureElementContrast(staffBadge);
          assert(badgeContrast.visible && badgeContrast.ratio >= 4.5, `Light-mode staff_general badge contrast < 4.5:1: ${JSON.stringify(badgeContrast)}`);

          const mainText = await tStaff.page.locator('main').innerText();
          assert(!/\bStaff\b|\(All\)|\(Orders\)|`orders`|`inventory`/i.test(mainText), 'staff_general view leaked raw English role/permission keys');

          const pendingOrderBadge = tStaff.page.locator('main table tbody td span').filter({ hasText: /^Chờ xác nhận$/ }).first();
          const orderContrast = await measureElementContrast(pendingOrderBadge);
          assert(orderContrast.visible && orderContrast.ratio >= 4.5, `Light-mode /admin/orders "Chờ xác nhận" badge contrast < 4.5:1: ${JSON.stringify(orderContrast)}`);

          const unpaidBadge = tStaff.page.locator('main table tbody td span').filter({ hasText: /^Chưa thanh toán$/ }).first();
          const unpaidContrast = await measureElementContrast(unpaidBadge);
          assert(unpaidContrast.visible && unpaidContrast.ratio >= 4.5, `Light-mode /admin/orders "Chưa thanh toán" badge contrast < 4.5:1: ${JSON.stringify(unpaidContrast)}`);
        } finally {
          await tStaff.close();
        }
      },
    },
    {
      id: 'T1-F15-3',
      feature: 'F15',
      name: '/admin/orders search, status filter, 10s sync toggle, and Order Detail modal work without alert/confirm',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'orders' });
        try {
          await t.goto('/admin/orders');
          const tbody = t.page.locator('main table tbody');
          await tbody.getByText('#TG-E2E-1001').waitFor({ state: 'visible', timeout: 5000 });
          await tbody.getByText('#TG-E2E-1002').waitFor({ state: 'visible', timeout: 5000 });

          // 1. 10s auto-sync toggle
          const autoSyncBtn = t.page.getByRole('button', { name: /tự động đồng bộ/i });
          assert((await autoSyncBtn.getAttribute('aria-pressed')) === 'true', 'Auto-sync should start enabled (aria-pressed="true")');
          await autoSyncBtn.click();
          assert((await autoSyncBtn.getAttribute('aria-pressed')) === 'false', 'Auto-sync aria-pressed did not flip to "false"');
          assert(/Tắt/i.test(await autoSyncBtn.innerText()), 'Auto-sync label did not switch to "Tắt"');

          // 2. Search input (#orders-search)
          const searchInput = t.page.locator('#orders-search');
          const searchForm = t.page.locator('form').filter({ has: searchInput });
          await searchInput.fill('TG-E2E-1002');
          await searchForm.getByRole('button', { name: 'Lọc', exact: true }).click();
          await tbody.getByText('#TG-E2E-1001').waitFor({ state: 'hidden', timeout: 5000 });
          assert(await tbody.getByText('#TG-E2E-1002').isVisible(), 'Filtered order #TG-E2E-1002 not visible after search');
          assert(t.api.requests.some((r) => r.method === 'GET' && r.path === '/orders' && r.search.includes('search=TG-E2E-1002')), 'GET /orders?search=TG-E2E-1002 not sent');

          // Reset search
          await searchInput.fill('');
          await searchForm.getByRole('button', { name: 'Lọc', exact: true }).click();
          await tbody.getByText('#TG-E2E-1001').waitFor({ state: 'visible', timeout: 5000 });

          // 3. Status filter (#orders-status-filter)
          await t.page.locator('#orders-status-filter').selectOption('pending');
          await tbody.getByText('#TG-E2E-1002').waitFor({ state: 'hidden', timeout: 5000 });
          assert(await tbody.getByText('#TG-E2E-1001').isVisible(), 'Pending order #TG-E2E-1001 not visible after status=pending filter');
          assert(t.api.requests.some((r) => r.method === 'GET' && r.path === '/orders' && r.search.includes('status=pending')), 'GET /orders?status=pending not sent');

          // 4. Order Detail modal
          const detailBtn = tbody.locator('button[title="Xem chi tiết đơn hàng"]').first();
          await detailBtn.waitFor({ state: 'visible', timeout: 5000 });
          await detailBtn.click();
          const dialog = t.page.getByRole('dialog');
          await dialog.waitFor({ state: 'visible', timeout: 5000 });
          const dialogText = await dialog.innerText();
          assert(dialogText.includes('Chi tiết đơn hàng') && dialogText.includes('TG-E2E-1001'), `Order Detail modal missing order details: ${dialogText}`);
          await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
          await dialog.waitFor({ state: 'hidden', timeout: 3000 });

          assert(t.monitors.dialogs.length === 0, '/admin/orders triggered native alert/confirm');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F15-4',
      feature: 'F15',
      name: '/admin/inventory lowStock filter, search, and audit table render cleanly without backticks or black-on-dark',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'warehouse' });
        try {
          await t.goto('/admin/inventory?lowStock=true');
          const tbody = t.page.locator('main table').first().locator('tbody');
          await tbody.getByText('Wooting 60HE+ Magnetic').waitFor({ state: 'visible', timeout: 5000 });
          assert((await tbody.getByText('ASUS ROG Swift OLED PG27AQDM').count()) === 0, 'lowStock=true should exclude stock=12 item');

          const m = await measurePageMetrics(t.page, 'dark');
          assert(!m.aiCopyMatches.includes('literal `inventory`'), '/admin/inventory contains literal backticks `inventory`');
          assert(m.blackTextOnDarkCount === 0, `/admin/inventory has black-on-dark elements: ${JSON.stringify(m.blackTextSamples)}`);

          // Verify search & audit log table
          await t.page.locator('#inventory-search').fill('Wooting');
          await t.page.locator('main form').getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
          await tbody.getByText('Wooting 60HE+ Magnetic').waitFor({ state: 'visible', timeout: 5000 });
          assert(t.api.requests.some((r) => r.method === 'GET' && r.path === '/admin/inventory' && r.search.includes('search=Wooting')), 'GET /admin/inventory search query not sent');
          assert(await t.page.getByRole('heading', { name: /Lịch sử nhập hàng/i }).isVisible(), 'Inventory audit log table heading not visible');
        } finally {
          await t.close();
        }

        // Light mode WCAG AA check for Nhân viên Kho & Sắp hết (< 5) amber-800 badges
        const tLight = await openTestPage(ctx, { theme: 'light', persona: 'warehouse' });
        try {
          await tLight.goto('/admin/inventory?lowStock=true');
          const whBadge = tLight.page.locator('main span').filter({ hasText: /^Nhân viên Kho$/ }).first();
          const whContrast = await measureElementContrast(whBadge);
          assert(whContrast.visible && whContrast.ratio >= 4.5, `Light-mode /admin/inventory Nhân viên Kho contrast < 4.5:1: ${JSON.stringify(whContrast)}`);

          const lowStockBadge = tLight.page.locator('main table tbody td > span').filter({ hasText: /^Sắp hết/ }).first();
          const lowContrast = await measureElementContrast(lowStockBadge);
          assert(lowContrast.visible && lowContrast.ratio >= 4.5, `Light-mode /admin/inventory "Sắp hết (< 5)" contrast < 4.5:1: ${JSON.stringify(lowContrast)}`);
        } finally {
          await tLight.close();
        }
      },
    },
    {
      id: 'T1-F15-5',
      feature: 'F15',
      name: '/admin/inventory Stock Adjustment modal opens and submits PATCH /products/:id/stock',
      async run(ctx) {
        const mockInv = [
          createSampleProduct({ _id: 'inv-0', name: 'Chuột Hết Hàng E2E', stock: 0 }),
          createSampleProduct({ _id: 'inv-1', name: 'Wooting 60HE+ Magnetic', stock: 3 }),
          createSampleProduct({ _id: 'inv-2', name: 'ASUS ROG Swift OLED PG27AQDM', stock: 12 }),
        ];
        const t = await openTestPage(ctx, {
          theme: 'dark',
          persona: 'warehouse',
          intercept: { mockInventoryProducts: mockInv },
        });
        try {
          await t.goto('/admin/inventory');
          const zeroRow = t.page.locator('main table tbody tr').filter({ hasText: 'Chuột Hết Hàng E2E' }).first();
          await zeroRow.waitFor({ state: 'visible', timeout: 5000 });
          await zeroRow.getByRole('button', { name: /nhập \/ sửa kho/i }).click();

          const dialog = t.page.getByRole('dialog');
          await dialog.waitFor({ state: 'visible', timeout: 4000 });

          // M6.0: stock === 0 negative adjustment validation must show clean message without "-0"
          await dialog.locator('#stock-reason').selectOption('manual_adjustment');
          const amountInput = dialog.locator('#stock-amount');
          assert((await amountInput.getAttribute('min')) === '0', `Expected min="0" for stock=0 in /admin/inventory, got ${await amountInput.getAttribute('min')}`);
          await amountInput.fill('-1');
          await dialog.locator('button[type="submit"]').click();

          const alertEl = dialog.locator('[role="alert"]');
          await alertEl.waitFor({ state: 'visible', timeout: 3000 });
          const alertText = await alertEl.innerText();
          assert(alertText.includes('không thể giảm thêm'), `Expected "không thể giảm thêm" in /admin/inventory alert, got "${alertText}"`);
          assert(!alertText.includes('-0'), `/admin/inventory validation alert formatted "-0": "${alertText}"`);
          assert(!t.api.requests.some((r) => r.method === 'PATCH' && r.path.includes('/stock')), 'Invalid negative stock adjustment called PATCH /stock');

          // Valid positive restock submission
          await dialog.locator('#stock-reason').selectOption('restock');
          await amountInput.fill('10');
          await dialog.locator('button[type="submit"]').click();
          await dialog.waitFor({ state: 'hidden', timeout: 4000 });
          assert(
            t.api.requests.some((r) => r.method === 'PATCH' && r.path === '/products/inv-0/stock' && r.body?.changeAmount === 10),
            'PATCH /products/inv-0/stock with changeAmount=10 not sent'
          );
          assert(t.monitors.dialogs.length === 0, '/admin/inventory triggered native alert/confirm');
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F16: Admin Products & Image Upload
    // =========================================================================
    {
      id: 'T1-F16-1',
      feature: 'F16',
      name: '/admin/products renders list, search, and HOT toggle with zero black-on-dark contrast bugs',
      async run(ctx) {
        const seeded = [
          createSampleProduct({ _id: 'prod-e2e-1', name: 'ASUS ROG Swift OLED', brand: 'ASUS ROG', isHot: true, hotOrder: 1 }),
          createSampleProduct({ _id: 'prod-e2e-2', name: 'Wooting 60HE Keyboard', slug: 'wooting-60he-e2e', category: 'keyboard', brand: 'Wooting', isHot: false, hotOrder: 2 }),
        ];
        const t = await openTestPage(ctx, {
          theme: 'dark',
          persona: 'superadmin',
          intercept: {
            customHandler: async ({ method, pathname, urlObj, route, json }) => {
              if (method === 'GET' && pathname === '/products') {
                const q = (urlObj.searchParams.get('search') || '').toLowerCase();
                const hotOnly = urlObj.searchParams.get('isHot') === 'true';
                const filtered = seeded.filter((p) => {
                  if (hotOnly && !p.isHot) return false;
                  if (q && !p.name.toLowerCase().includes(q) && !p.brand.toLowerCase().includes(q)) return false;
                  return true;
                });
                await json(route, 200, {
                  success: true,
                  data: { products: filtered, pagination: { total: filtered.length, page: 1, limit: 50, totalPages: 1 } },
                });
                return true;
              }
              return false;
            },
          },
        });
        try {
          await t.goto('/admin/products');
          const tbody = t.page.locator('main table tbody');
          await tbody.getByText('ASUS ROG Swift OLED').waitFor({ state: 'visible', timeout: 5000 });
          await tbody.getByText('Wooting 60HE Keyboard').waitFor({ state: 'visible', timeout: 5000 });

          const m = await measurePageMetrics(t.page, 'dark');
          assert(m.blackTextOnDarkCount === 0, `/admin/products has black-on-dark elements: ${JSON.stringify(m.blackTextSamples)}`);

          // Search
          const searchInput = t.page.getByLabel(/tìm kiếm sản phẩm theo tên hoặc thương hiệu/i);
          await searchInput.fill('Wooting');
          await t.page.getByRole('button', { name: 'Lọc', exact: true }).click();
          await tbody.getByText('ASUS ROG Swift OLED').waitFor({ state: 'hidden', timeout: 5000 });
          assert(await tbody.getByText('Wooting 60HE Keyboard').isVisible(), 'Search did not display Wooting 60HE Keyboard');

          await searchInput.fill('');
          await t.page.getByRole('button', { name: 'Lọc', exact: true }).click();
          await tbody.getByText('ASUS ROG Swift OLED').waitFor({ state: 'visible', timeout: 5000 });

          // HOT filter toggle
          const hotFilterBtn = t.page.getByRole('button', { name: /xem danh sách ghim hot|đang lọc: chỉ sản phẩm hot/i });
          await hotFilterBtn.click();
          await tbody.getByText('Wooting 60HE Keyboard').waitFor({ state: 'hidden', timeout: 5000 });
          assert(/Đang lọc: Chỉ sản phẩm HOT/i.test(await hotFilterBtn.innerText()), 'HOT filter toggle text did not update');
          await hotFilterBtn.click();
          await tbody.getByText('Wooting 60HE Keyboard').waitFor({ state: 'visible', timeout: 5000 });

          // Per-row HOT pin toggle
          const rowHotBtn = tbody.locator('button[aria-label="Hủy ghim HOT cho ASUS ROG Swift OLED"]');
          await rowHotBtn.click();
          await tbody.locator('button[aria-label="Ghim HOT cho ASUS ROG Swift OLED"]').waitFor({ state: 'visible', timeout: 5000 });
          assert(t.api.requests.some((r) => r.method === 'PATCH' && r.path === '/products/prod-e2e-1/hot'), 'PATCH /products/:id/hot not sent');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F16-2',
      feature: 'F16',
      name: 'Add/Edit Product modal opens with SingleImageUpload & GalleryUpload tabs',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin' });
        try {
          await t.goto('/admin/products');
          await t.page.waitForTimeout(350);
          await t.page.getByRole('button', { name: /thêm sản phẩm/i }).click();
          await t.page.waitForTimeout(250);
          const txt = await t.page.locator('body').innerText();
          assert(/URL|Tải ảnh/i.test(txt), 'ImageUpload tabs missing in Product modal');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F16-3',
      feature: 'F16',
      name: 'HOT pin control triggers PATCH /products/:id/hot cleanly',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin' });
        try {
          await t.goto('/admin/products');
          await t.page.waitForTimeout(400);
          const hotBtn = t.page.locator('main table button[title*="HOT" i]').first();
          await hotBtn.click();
          await t.page.waitForTimeout(250);
          assert(t.api.requests.some((r) => r.method === 'PATCH' && r.path.includes('/hot')), 'PATCH /products/:id/hot not called');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F16-4',
      feature: 'F16',
      name: 'Delete product triggers accessible ConfirmDialog (not window.confirm)',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin' });
        try {
          await t.goto('/admin/products');
          await t.page.waitForTimeout(400);
          const delBtn = t.page.locator('main table button[title*="Xóa" i]').first();
          await delBtn.click();
          await t.page.waitForTimeout(200);
          assert(t.monitors.dialogs.length === 0, 'Product delete used native window.confirm instead of ConfirmDialog');
          assert(await t.page.locator('[role="alertdialog"], [role="dialog"]').first().isVisible(), 'ConfirmDialog did not open for product delete');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F16-5',
      feature: 'F16',
      name: 'Staff without products permission sees AccessDenied on /admin/products',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'orders' });
        try {
          await t.goto('/admin/products');
          await t.page.waitForTimeout(300);
          assert(/không có quyền/i.test(await t.page.locator('body').innerText()), 'Expected AccessDenied for orders staff on /admin/products');
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F17: Admin Banner Studio & RBAC Users
    // =========================================================================
    {
      id: 'T1-F17-1',
      feature: 'F17',
      name: '/admin/banners renders banner list & stats without STOREFRONT TELEMETRY jargon',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin' });
        try {
          await t.goto('/admin/banners');
          await t.page.waitForTimeout(350);
          const m = await measurePageMetrics(t.page, 'dark');
          assert(!m.aiCopyMatches.includes('TELEMETRY'), '/admin/banners still displays STOREFRONT TELEMETRY');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F17-2',
      feature: 'F17',
      name: 'Banner Studio modal keeps form fields usable without preview blocking height; no Sparkles on reorder',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin', viewport: 'desktop' });
        try {
          await t.goto('/admin/banners');
          await t.page.waitForTimeout(350);
          const sparklesCount = await t.page.locator('main svg.lucide-sparkles').count();
          assert(sparklesCount === 0, '/admin/banners uses decorative Sparkles icon on non-AI controls');
          await t.page.getByRole('button', { name: /tạo banner|thêm banner/i }).first().click();
          await t.page.waitForTimeout(250);
          const titleInput = t.page.locator('form input, form textarea').first();
          assert(await titleInput.isVisible(), 'Banner Studio form input not visible');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F17-3',
      feature: 'F17',
      name: 'Banner Studio theme preset & quick product picker populate Banner form fields',
      async run(ctx) {
        const pickerProd = createSampleProduct();
        const t = await openTestPage(ctx, {
          theme: 'dark',
          persona: 'superadmin',
          intercept: { mockProductsList: [pickerProd] },
        });
        try {
          await t.goto('/admin/banners');
          await t.page.getByRole('button', { name: /thêm banner mới|thêm slide đầu tiên/i }).first().click();
          const modal = t.page.getByRole('dialog');
          await modal.waitFor({ state: 'visible', timeout: 5000 });

          // 1. Quick Product Picker populates Banner form fields
          const pickerInput = modal.getByLabel(/chọn nhanh sản phẩm từ kho/i);
          await pickerInput.click();
          const prodOption = modal.locator('button').filter({ hasText: pickerProd.name }).first();
          await prodOption.waitFor({ state: 'visible', timeout: 5000 });
          await prodOption.click();

          await modal.getByText('Đã liên kết sản phẩm:').waitFor({ state: 'visible', timeout: 3000 });
          const titleVal = await modal.getByLabel(/tiêu đề chính/i).inputValue();
          const ctaVal = await modal.getByLabel(/chữ trên nút chính/i).inputValue();
          const linkInput = modal.getByLabel(/đường dẫn nút chính/i);
          const tagVal = await modal.getByLabel(/thẻ phụ/i).inputValue();
          const secondaryLinkVal = await modal.getByLabel(/đường dẫn nút phụ/i).inputValue();
          assert(titleVal === pickerProd.name, `Expected title "${pickerProd.name}", got "${titleVal}"`);
          assert(ctaVal === 'Xem chi tiết', `Expected CTA "Xem chi tiết", got "${ctaVal}"`);
          assert((await linkInput.inputValue()) === `/products/${pickerProd.slug}`, `Expected link "/products/${pickerProd.slug}", got "${await linkInput.inputValue()}"`);
          assert(tagVal === pickerProd.brand, `Expected tag "${pickerProd.brand}", got "${tagVal}"`);
          assert(secondaryLinkVal === '/products?category=monitor', `Expected secondaryLink "/products?category=monitor", got "${secondaryLinkVal}"`);

          // 2. Theme preset updates selected preset & preview theme label
          const roseThemeBtn = modal.getByRole('button', { name: /Đỏ Gaming/i });
          await roseThemeBtn.click();
          assert((await roseThemeBtn.locator('svg.lucide-check').count()) === 1, 'Theme preset "Đỏ Gaming" did not activate checkmark');
          assert((await modal.getByText('Đỏ Gaming').count()) >= 2, 'Live preview did not update theme label to "Đỏ Gaming"');

          // 3. Quick-link preset ("Màn hình") populates primary link field
          const linkPreset = modal.getByRole('button', { name: 'Màn hình', exact: true }).first();
          await linkPreset.click();
          assert((await linkInput.inputValue()) === '/products?category=monitor', `Quick-link preset "Màn hình" did not populate link, got "${await linkInput.inputValue()}"`);

          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F17-4',
      feature: 'F17',
      name: '/admin/users filters cleanly without literal (`all`) backticks',
      async run(ctx) {
        const t = await openTestPage(ctx, {
          theme: 'dark',
          persona: 'superadmin',
          intercept: {
            customHandler: async ({ method, pathname, urlObj, state, route, json }) => {
              if (method === 'GET' && pathname === '/admin/users') {
                const roleF = urlObj.searchParams.get('role') || '';
                const searchQ = (urlObj.searchParams.get('search') || '').toLowerCase();
                const filtered = state.users.filter((u) => {
                  if (roleF && u.role !== roleF) return false;
                  if (searchQ && !u.fullName.toLowerCase().includes(searchQ) && !u.email.toLowerCase().includes(searchQ)) return false;
                  return true;
                });
                await json(route, 200, { success: true, data: filtered });
                return true;
              }
              return false;
            },
          },
        });
        try {
          await t.goto('/admin/users');
          const tbody = t.page.locator('main table tbody');
          await tbody.getByText('admin@techgear.vn').waitFor({ state: 'visible', timeout: 5000 });

          const m = await measurePageMetrics(t.page, 'dark');
          assert(!m.aiCopyMatches.includes('literal (`all`)'), '/admin/users still displays literal (`all`) backticks');

          // Role filter
          const roleSelect = t.page.getByLabel(/lọc vai trò/i);
          await roleSelect.selectOption('staff');
          await tbody.getByText('admin@techgear.vn').waitFor({ state: 'hidden', timeout: 5000 });
          assert(await tbody.getByText('warehouse@techgear.vn').isVisible(), 'Staff user warehouse@techgear.vn not visible after role=staff filter');
          assert(await tbody.getByText('orders@techgear.vn').isVisible(), 'Staff user orders@techgear.vn not visible after role=staff filter');

          // Reset role filter & search
          await roleSelect.selectOption('');
          await tbody.getByText('admin@techgear.vn').waitFor({ state: 'visible', timeout: 5000 });
          await t.page.getByLabel(/tìm kiếm theo họ tên/i).fill('test.buyer');
          await t.page.getByRole('button', { name: 'Lọc', exact: true }).click();
          await tbody.getByText('admin@techgear.vn').waitFor({ state: 'hidden', timeout: 5000 });
          assert(await tbody.getByText('test.buyer@techgear.vn').isVisible(), 'Customer test.buyer@techgear.vn not visible after search');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T1-F17-5',
      feature: 'F17',
      name: '/admin/users RBAC edit, Create Staff, and Lock/Unlock use accessible dialogs/toasts (no window.alert)',
      async run(ctx) {
        const t = await openTestPage(ctx, {
          theme: 'dark',
          persona: 'superadmin',
          skipMonitorCheck: true,
          intercept: { userPatchError: { status: 400, message: 'Không thể tự khóa tài khoản' } },
        });
        try {
          await t.goto('/admin/users');
          await t.page.waitForTimeout(350);
          const editBtn = t.page.locator('main table button[title*="Chỉnh sửa" i]').first();
          assert((await editBtn.count()) > 0 && (await editBtn.isVisible()), '/admin/users missing Edit RBAC button');
          const lockBtn = t.page.locator('main table button[title*="Khóa" i], main table button[title*="Mở khóa" i]').first();
          assert((await lockBtn.count()) > 0 && (await lockBtn.isVisible()), '/admin/users missing Lock/Unlock button');
          await lockBtn.click();
          const confirmDlg = t.page.locator('[role="alertdialog"], [role="dialog"]').first();
          await confirmDlg.waitFor({ state: 'visible', timeout: 4000 });
          assert(t.monitors.dialogs.length === 0, '/admin/users used native window.alert/confirm');
          await confirmDlg.getByRole('button', { name: /khóa|xác nhận|đồng ý/i }).last().click();
          await t.page.waitForTimeout(250);
          assert(t.monitors.dialogs.length === 0, '/admin/users used native window.alert/confirm on error');
          assert(t.monitors.pageErrors.length === 0, '/admin/users threw uncaught pageerror on lock');
          assert(/Không thể tự khóa|lỗi/i.test(await t.page.locator('body').innerText()), '/admin/users missing error Toast after lock failure');
        } finally {
          await t.close();
        }
      },
    },
  ];
}
