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

export function getTier2Tests() {
  return [
    // =========================================================================
    // F1 Theme Boundaries (5)
    // =========================================================================
    {
      id: 'T2-F01-1',
      feature: 'F1',
      name: 'Corrupted localStorage[techgear_theme] recovers gracefully without pageerror',
      async run(ctx) {
        const t = await openTestPage(ctx, { rawThemeValue: 'invalid-corrupt-theme' });
        try {
          await t.goto('/');
          await t.page.locator('main h1, main h2').first().waitFor({ state: 'visible', timeout: 5000 });
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F01-2',
      feature: 'F1',
      name: 'Toggling theme 3 times rapidly leaves html.dark and localStorage synchronized',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          const toggle = await findThemeToggle(t.page);
          assert(toggle !== null, 'ThemeToggle missing in Header');
          await toggle.click();
          await toggle.click();
          await toggle.click();
          await t.page.waitForTimeout(200);
          const state = await t.page.evaluate(() => ({
            hasDark: document.documentElement.classList.contains('dark'),
            stored: localStorage.getItem('techgear_theme'),
          }));
          assert(state.hasDark === false && state.stored === 'light', `Desynced theme state after 3 rapid toggles: ${JSON.stringify(state)}`);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F01-3',
      feature: 'F1',
      name: 'Direct deep-link load in Light mode renders light canvas without overflow',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'light' });
        try {
          await t.goto('/products');
          const m = await measurePageMetrics(t.page, 'light');
          assert(m.canvasOk, `Expected light canvas, got ${m.canvasBg}`);
          assert(!m.horizontalOverflow, 'Horizontal overflow in light mode /products');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F01-4',
      feature: 'F1',
      name: 'Direct deep-link load in Dark mode has zero blackTextOnDark across / and /cart',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, { theme: 'dark', cartItems: [{ product: prod, quantity: 1 }] });
        try {
          await t.goto('/');
          const mHome = await measurePageMetrics(t.page, 'dark');
          assert(mHome.blackTextOnDarkCount === 0, `/ dark mode blackTextOnDark=${mHome.blackTextOnDarkCount}: ${JSON.stringify(mHome.blackTextSamples)}`);
          await t.goto('/cart');
          const mCart = await measurePageMetrics(t.page, 'dark');
          assert(mCart.blackTextOnDarkCount === 0, `/cart dark mode blackTextOnDark=${mCart.blackTextOnDarkCount}: ${JSON.stringify(mCart.blackTextSamples)}`);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F01-5',
      feature: 'F1',
      name: 'Reduced-motion & mobile viewport preserves readable contrast and zero horizontal overflow',
      async run(ctx) {
        for (const mode of ['dark', 'light']) {
          const t = await openTestPage(ctx, { theme: mode, viewport: 'mobile' });
          try {
            await t.page.emulateMedia({ reducedMotion: 'reduce' });
            await t.goto('/');
            const m = await measurePageMetrics(t.page, mode);
            assert(!m.horizontalOverflow, `Mobile (${mode}) overflow: scrollWidth=${m.scrollWidth} > clientWidth=${m.clientWidth}`);
            assert(m.canvasOk, `${mode} canvas invalid: ${m.canvasBg}`);
            assert(m.blackTextOnDarkCount === 0, `Mobile (${mode}) blackTextOnDark=${m.blackTextOnDarkCount}: ${JSON.stringify(m.blackTextSamples)}`);
            assert(m.whiteOnWhiteHeadings === 0, `Mobile (${mode}) whiteOnWhiteHeadings=${m.whiteOnWhiteHeadings}: ${JSON.stringify(m.whiteOnWhiteSamples)}`);
            if (mode === 'light') {
              const catHeading = t.page.getByRole('heading', { name: /Danh Mục Sản Phẩm Nổi Bật/i });
              const c = await measureElementContrast(catHeading);
              assert(c.visible && c.ratio >= 4.5, `Light-mode mobile heading contrast < 4.5:1: ${JSON.stringify(c)}`);
            }
          } finally {
            await t.close();
          }
        }
      },
    },

    // =========================================================================
    // F2 Header Boundaries (5)
    // =========================================================================
    {
      id: 'T2-F02-1',
      feature: 'F2',
      name: 'Empty or whitespace-only header search submit does not navigate away',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          const input = t.page.locator('header input[type="text"], header input[type="search"]').first();
          await input.fill('   ');
          await input.press('Enter');
          await t.page.waitForTimeout(250);
          assert(!t.page.url().includes('/products?search='), 'Whitespace search navigated to /products?search=');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F02-2',
      feature: 'F2',
      name: 'Special characters in search query are URI-encoded safely without crashing /products',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          const input = t.page.locator('header input[type="text"], header input[type="search"]').first();
          await input.fill('OLED 240Hz & % +');
          await input.press('Enter');
          await t.page.waitForURL(/\/products\?search=/, { timeout: 8000 });
          const navUrl = t.page.url();
          assert(
            navUrl.includes('%26') && navUrl.includes('%25') && navUrl.includes('%2B'),
            `Navigated URL did not URI-encode &, %, + safely: ${navUrl}`
          );
          await t.page.waitForTimeout(250);
          const productReq = t.api.requests.find((r) => r.method === 'GET' && r.path === '/products' && r.search.includes('search='));
          assert(
            productReq && productReq.search.includes('%26') && productReq.search.includes('%25') && productReq.search.includes('%2B'),
            `GET /products query did not preserve encoded &, %, +: ${productReq?.search}`
          );
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F02-3',
      feature: 'F2',
      name: 'Pressing Ctrl+K inside another input does NOT hijack focus to Header search',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, { theme: 'dark', cartItems: [{ product: prod, quantity: 1 }] });
        try {
          await t.goto('/checkout');
          const checkoutInput = t.page.locator('main form input').first();
          await checkoutInput.click();
          await t.page.keyboard.press('Control+k');
          const hijacked = await t.page.evaluate(() => Boolean(document.activeElement?.closest('header')));
          assert(!hijacked, 'Ctrl+K hijacked focus from checkout input to header search');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F02-4',
      feature: 'F2',
      name: 'Cart badge displays 99+ when techgear_cart_storage total quantity > 99',
      async run(ctx) {
        const bigProd = createSampleProduct({ _id: 'big-stock-1', stock: 200 });
        const t = await openTestPage(ctx, { theme: 'dark', cartItems: [{ product: bigProd, quantity: 105 }] });
        try {
          await t.goto('/');
          await t.page.waitForTimeout(200);
          const badge = await t.page.locator('header a[href="/cart"]').first().innerText();
          assert(badge.includes('99+'), `Expected 99+ cart badge, got "${badge}"`);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F02-5',
      feature: 'F2',
      name: 'Top ticker strip on mobile (375x812) does not clip/truncate mid-number or overflow',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', viewport: 'mobile' });
        try {
          await t.goto('/');
          const tickerClipped = await t.page.evaluate(() => {
            const spans = Array.from(document.querySelectorAll('header > div:first-child span'));
            return spans.some((s) => {
              const r = s.getBoundingClientRect();
              return r.width > 0 && s.scrollWidth > s.clientWidth + 2;
            });
          });
          assert(!tickerClipped, 'Mobile header ticker strip truncates/clips text mid-number');
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F3 Footer Boundaries (5)
    // =========================================================================
    {
      id: 'T2-F03-1',
      feature: 'F3',
      name: 'Footer renders with 0 horizontal overflow on mobile and desktop',
      async run(ctx) {
        for (const vp of ['desktop', 'mobile']) {
          const t = await openTestPage(ctx, { theme: 'dark', viewport: vp });
          try {
            await t.goto('/');
            const m = await measurePageMetrics(t.page, 'dark');
            assert(!m.horizontalOverflow, `Footer/page overflow on ${vp}: ${m.scrollWidth}>${m.clientWidth}`);
          } finally {
            await t.close();
          }
        }
      },
    },
    {
      id: 'T2-F03-2',
      feature: 'F3',
      name: 'All footer <a> links have valid non-empty targets (no href="#" or javascript:void)',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          const badLinks = await t.page.evaluate(() => {
            return Array.from(document.querySelectorAll('footer a')).filter((a) => {
              const h = (a.getAttribute('href') || '').trim();
              return !h || h === '#' || h.startsWith('javascript:');
            }).length;
          });
          assert(badLinks === 0, `Footer contains ${badLinks} dead/invalid href links`);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F03-3',
      feature: 'F3',
      name: 'Footer text contrast meets readability in both Light & Dark modes',
      async run(ctx) {
        for (const mode of ['dark', 'light']) {
          const t = await openTestPage(ctx, { theme: mode });
          try {
            await t.goto('/');
            const m = await measurePageMetrics(t.page, mode);
            assert(m.blackTextOnDarkCount === 0, `Footer/page (${mode}) has blackTextOnDark: ${JSON.stringify(m.blackTextSamples)}`);
            assert(m.whiteOnWhiteHeadings === 0, `Footer/page (${mode}) has whiteOnWhiteHeadings: ${JSON.stringify(m.whiteOnWhiteSamples)}`);
            if (mode === 'light') {
              const footerLink = t.page.locator('footer a[href^="/products"]').first();
              const c = await measureElementContrast(footerLink);
              assert(c.visible && c.ratio >= 4.5, `Light-mode footer link contrast < 4.5:1: ${JSON.stringify(c)}`);
            }
          } finally {
            await t.close();
          }
        }
      },
    },
    {
      id: 'T2-F03-4',
      feature: 'F3',
      name: 'Clicking every category link in Footer routes cleanly with 200 status',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          const hrefs = await t.page.locator('footer a[href^="/products"]').evaluateAll((els) => els.map((e) => e.getAttribute('href')));
          assert(hrefs.length >= 4, 'Expected >= 4 footer product links');
          for (const h of hrefs.slice(0, 5)) {
            const res = await t.page.goto(`${ctx.baseUrl}${h}`, { waitUntil: 'domcontentloaded' });
            assert(res && res.status() < 400, `Footer link ${h} returned ${res?.status()}`);
          }
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F03-5',
      feature: 'F3',
      name: 'Footer bottom bar wraps cleanly on 375x812 without horizontal overflow',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', viewport: 'mobile' });
        try {
          await t.goto('/');
          await t.page.locator('footer').scrollIntoViewIfNeeded();
          const m = await measurePageMetrics(t.page, 'dark');
          assert(!m.horizontalOverflow, 'Footer bottom bar causes horizontal overflow on mobile');
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F4 ChatWidget Boundaries (5)
    // =========================================================================
    {
      id: 'T2-F04-1',
      feature: 'F4',
      name: 'On initial / load at desktop & mobile, ChatWidget does not cover QuickFilterBar controls',
      async run(ctx) {
        for (const vp of ['desktop', 'mobile']) {
          const t = await openTestPage(ctx, { theme: 'dark', viewport: vp });
          try {
            await t.goto('/');
            const collisions = await checkFixedOverlayCoversControls(t.page);
            assert(collisions.length === 0, `ChatWidget covers controls on ${vp}: ${JSON.stringify(collisions)}`);
          } finally {
            await t.close();
          }
        }
      },
    },
    {
      id: 'T2-F04-2',
      feature: 'F4',
      name: 'Corrupted JSON in localStorage[techgear_chat_history] recovers gracefully',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', rawChatValue: '{broken-json' });
        try {
          await t.goto('/');
          await t.page.getByRole('button', { name: /tư vấn|chat|trợ lý|hỗ trợ/i }).last().click();
          const dialog = t.page.getByRole('dialog');
          await dialog.waitFor({ state: 'visible' });
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F04-3',
      feature: 'F4',
      name: 'Submitting empty/whitespace chat message is blocked (no POST /chat)',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          await t.page.getByRole('button', { name: /tư vấn|chat|trợ lý|hỗ trợ/i }).last().click();
          const dialog = t.page.getByRole('dialog');
          const input = dialog.locator('input[type="text"], textarea').first();
          await input.fill('    ');
          await input.press('Enter');
          await t.page.waitForTimeout(200);
          assert(!t.api.requests.some((r) => r.method === 'POST' && r.path === '/chat'), 'POST /chat fired for whitespace message');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F04-4',
      feature: 'F4',
      name: 'Network 500 on POST /chat displays inline error instead of crashing dialog',
      async run(ctx) {
        const t = await openTestPage(ctx, {
          theme: 'dark',
          skipMonitorCheck: true,
          intercept: { chatError: { status: 500, message: 'AI Service Unavailable' } },
        });
        try {
          await t.goto('/');
          await t.page.getByRole('button', { name: /tư vấn|chat|trợ lý|hỗ trợ/i }).last().click();
          const dialog = t.page.getByRole('dialog');
          const input = dialog.locator('input[type="text"], textarea').first();
          await input.fill('Test error handling');
          await input.press('Enter');
          await t.page.waitForTimeout(350);
          const txt = await dialog.innerText();
          assert(/lỗi|thử lại|không thể|unavailable/i.test(txt), 'ChatWidget did not display inline error on 500');
          assert(t.monitors.pageErrors.length === 0, 'Page crashed on chat 500');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F04-5',
      feature: 'F4',
      name: 'Clicking outside open ChatWidget dialog dismisses it cleanly',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', viewport: 'desktop' });
        try {
          await t.goto('/');
          await t.page.getByRole('button', { name: /tư vấn|chat|trợ lý|hỗ trợ/i }).last().click();
          const dialog = t.page.getByRole('dialog');
          await dialog.waitFor({ state: 'visible' });
          await t.page.mouse.click(50, 120);
          await t.page.waitForTimeout(250);
          assert(!(await dialog.isVisible().catch(() => false)), 'Clicking outside did not dismiss ChatWidget');
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F5 Feedback & Error Boundary Boundaries (5)
    // =========================================================================
    {
      id: 'T2-F05-1',
      feature: 'F5',
      name: 'Rapid consecutive copy actions on mobile /payment-qr do not overflow viewport',
      async run(ctx) {
        const ord = createSampleOrder({ orderCode: 'TG-E2E-RPD' });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          viewport: 'mobile',
          sessionStorageItems: { 'tg_order_phone_TG-E2E-RPD': '0999999999' },
          intercept: { mockOrders: [ord] },
        });
        try {
          await t.goto('/payment-qr?orderCode=TG-E2E-RPD');
          const copyBtns = t.page.getByRole('button', { name: /copy|sao chép/i });
          await copyBtns.first().waitFor({ state: 'visible', timeout: 5000 });
          const count = await copyBtns.count();
          assert(count >= 3, `Expected >= 3 copy buttons on /payment-qr, found ${count}`);
          for (let i = 0; i < 3; i++) {
            await copyBtns.nth(i).click();
          }
          const toastStatus = t.page.locator('[role="status"]').filter({ hasText: /đã sao chép/i }).first();
          await toastStatus.waitFor({ state: 'visible', timeout: 4000 });
          const m = await measurePageMetrics(t.page, 'dark');
          assert(!m.horizontalOverflow, 'Toast caused horizontal overflow on mobile');
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F05-2',
      feature: 'F5',
      name: 'Cancelling ConfirmDialog via Hủy/Escape leaves cart items untouched',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, { theme: 'dark', cartItems: [{ product: prod, quantity: 1 }] });
        try {
          await t.goto('/cart');
          const clearBtn = t.page.getByRole('button', { name: /xóa toàn bộ giỏ/i });
          await clearBtn.click();
          const dialog = t.page.locator('[role="alertdialog"], [role="dialog"]').first();
          await dialog.waitFor({ state: 'visible', timeout: 4000 });
          const cancelBtn = dialog.getByRole('button', { name: /hủy|không|giữ lại|đóng/i }).first();
          await cancelBtn.click();
          await dialog.waitFor({ state: 'hidden', timeout: 4000 });
          let count = await t.page.evaluate(() => JSON.parse(localStorage.getItem('techgear_cart_storage') || '{}')?.state?.items?.length || 0);
          assert(count === 1, 'Cancelling ConfirmDialog via button still cleared cart items');

          await clearBtn.click();
          await dialog.waitFor({ state: 'visible', timeout: 4000 });
          await t.page.keyboard.press('Escape');
          await dialog.waitFor({ state: 'hidden', timeout: 4000 });
          count = await t.page.evaluate(() => JSON.parse(localStorage.getItem('techgear_cart_storage') || '{}')?.state?.items?.length || 0);
          assert(count === 1, 'Cancelling ConfirmDialog via Escape still cleared cart items');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F05-3',
      feature: 'F5',
      name: 'Unknown route /nonexistent-route-404 renders clean 404 without pageerror',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', skipMonitorCheck: true });
        try {
          const res = await t.page.goto(`${ctx.baseUrl}/nonexistent-route-404`, { waitUntil: 'domcontentloaded' });
          assert(res && res.status() === 404, `Expected 404 status, got ${res?.status()}`);
          assert(t.monitors.pageErrors.length === 0, '404 page triggered uncaught pageerror');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F05-4',
      feature: 'F5',
      name: 'Error boundary / recovery view renders cleanly without // telemetry in both themes',
      async run(ctx) {
        const crashOrder = createSampleOrder({
          orderCode: 'TG-E2E-CRASH2',
          items: { invalid: true },
        });
        for (const mode of ['light', 'dark']) {
          const t = await openTestPage(ctx, {
            theme: mode,
            skipMonitorCheck: true,
            intercept: { mockOrders: [crashOrder] },
          });
          try {
            await t.goto('/order-tracking?orderCode=TG-E2E-CRASH2&phone=0999999999');
            await t.page.getByRole('heading', { name: /Đã xảy ra lỗi không mong muốn/i }).waitFor({ state: 'visible', timeout: 6000 });
            const retryBtn = t.page.getByRole('button', { name: /Thử lại/i });
            const homeLink = t.page.getByRole('link', { name: /Về trang chủ/i });
            assert(await retryBtn.isVisible(), `error.tsx (${mode}) missing "Thử lại" button`);
            assert(await homeLink.isVisible(), `error.tsx (${mode}) missing "Về trang chủ" link`);
            const txt = await t.page.locator('body').innerText();
            assert(!/ERROR BOUNDARY/i.test(txt), `Error boundary (${mode}) leaks // ERROR BOUNDARY`);
          } finally {
            await t.close();
          }
        }
      },
    },
    {
      id: 'T2-F05-5',
      feature: 'F5',
      name: 'Unknown orderStatus string in lookup response renders gracefully without crashing',
      async run(ctx) {
        const weirdOrder = createSampleOrder({ orderCode: 'TG-E2E-WEIRD', orderStatus: 'unknown_custom_status' });
        const t = await openTestPage(ctx, { theme: 'dark', intercept: { mockOrders: [weirdOrder] } });
        try {
          await t.goto('/order-tracking?orderCode=TG-E2E-WEIRD&phone=0999999999');
          await t.page.locator('main').getByText('TG-E2E-WEIRD').first().waitFor({ state: 'visible', timeout: 5000 });
          await t.page.locator('main').getByText('Tiếp nhận đơn').first().waitFor({ state: 'visible', timeout: 5000 });
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F6 Home & Hero Boundaries (5)
    // =========================================================================
    {
      id: 'T2-F06-1',
      feature: 'F6',
      name: 'Empty /banners API response falls back to default hero slides cleanly',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', intercept: { emptyBanners: true } });
        try {
          await t.goto('/');
          const heading = await t.page.locator('main h1, main h2').first().innerText();
          assert(heading.trim().length > 0, 'Fallback hero slide heading missing');
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F06-2',
      feature: 'F6',
      name: 'Failed /products API (500) on Home shows explicit Vietnamese error + retry action',
      async run(ctx) {
        const t = await openTestPage(ctx, {
          theme: 'dark',
          skipMonitorCheck: true,
          intercept: { productsError: { status: 500, message: 'Database down' } },
        });
        try {
          await t.goto('/');
          await t.page.waitForTimeout(450);
          const retryBtn = t.page.locator('main button').filter({ hasText: /thử lại/i }).first();
          assert((await retryBtn.count()) > 0 && (await retryBtn.isVisible()), 'Home page missing retry button when /products fails with 500');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F06-3',
      feature: 'F6',
      name: 'Mobile (375x812) Hero CTA and pagination indicators have zero bounding-box overlap',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', viewport: 'mobile', intercept: { emptyBanners: true } });
        try {
          await t.goto('/');
          const cta = t.page.locator('main a[href="/products"]').first();
          const pill = t.page.locator('main button[aria-label*="slide" i]').first().locator('..');
          assert((await cta.count()) > 0 && (await pill.count()) > 0, 'Mobile Hero CTA or pagination indicator missing');
          const ov = await checkBoxesOverlap(cta, pill);
          assert(!ov.overlaps, `Mobile Hero CTA overlaps pagination indicator (${ov.intersectionArea}px²)`);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F06-4',
      feature: 'F6',
      name: 'Desktop (1440x900) Hero slides have zero horizontal overflow across slide transitions',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', viewport: 'desktop', intercept: { emptyBanners: true } });
        try {
          await t.goto('/');
          const dots = t.page.locator('main button[aria-label*="slide" i]');
          const n = await dots.count();
          assert(n >= 2, `Expected >= 2 Hero slide indicators, found ${n}`);
          for (let i = 0; i < Math.min(n, 3); i++) {
            await dots.nth(i).click();
            await t.page.waitForTimeout(200);
            const m = await measurePageMetrics(t.page, 'dark');
            assert(!m.horizontalOverflow, `Horizontal overflow on Hero slide ${i}`);
          }
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F06-5',
      feature: 'F6',
      name: 'Rapidly toggling Mới nhất -> Bán chạy -> Mới nhất settles cleanly on active tab',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          const newest = t.page.getByRole('tab', { name: /mới nhất|mới về/i }).first();
          const best = t.page.getByRole('tab', { name: /bán chạy/i }).first();
          await newest.waitFor({ state: 'visible', timeout: 5000 });
          await best.click();
          await newest.click();
          await best.click();
          await newest.click();
          await t.page.waitForFunction(
            () =>
              document.getElementById('tab-newest')?.getAttribute('aria-selected') === 'true' &&
              document.getElementById('tab-best-seller')?.getAttribute('aria-selected') === 'false',
            null,
            { timeout: 5000 }
          );
          await t.page.locator('#home-tab-panel a[href^="/products/"]').first().waitFor({ state: 'visible', timeout: 5000 });
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F7 QuickFilterBar & Catalog Boundaries (5)
    // =========================================================================
    {
      id: 'T2-F07-1',
      feature: 'F7',
      name: 'Selecting category=monitor hides keyboard-only switchType filter; selecting keyboard hides refreshRate',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/');
          const catSelect = t.page.locator('#qf-category');
          await catSelect.waitFor({ state: 'visible', timeout: 5000 });
          await catSelect.selectOption('monitor');
          await t.page.waitForTimeout(150);
          assert((await t.page.locator('#qf-switch').count()) === 0, 'switchType filter (#qf-switch) remained mounted when category=monitor');
          assert((await t.page.locator('#qf-refresh').count()) === 1 && (await t.page.locator('#qf-refresh').isVisible()), 'refreshRate filter (#qf-refresh) missing when category=monitor');

          await catSelect.selectOption('keyboard');
          await t.page.waitForTimeout(150);
          assert((await t.page.locator('#qf-refresh').count()) === 0, 'refreshRate filter (#qf-refresh) remained mounted when category=keyboard');
          assert((await t.page.locator('#qf-switch').count()) === 1 && (await t.page.locator('#qf-switch').isVisible()), 'switchType filter (#qf-switch) missing when category=keyboard');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F07-2',
      feature: 'F7',
      name: 'Non-matching search displays clear empty state and Xóa bộ lọc recovery CTA',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/products?search=__NO_MATCH_XYZ_999__');
          await t.page.getByRole('heading', { name: /Không tìm thấy sản phẩm phù hợp/i }).waitFor({ state: 'visible', timeout: 6000 });
          const clearBtn = t.page.getByRole('button', { name: /đặt lại toàn bộ lọc|xóa bộ lọc/i }).first();
          assert(await clearBtn.isVisible(), 'Empty catalog state missing clear filter recovery CTA');
          await clearBtn.click();
          await t.page.waitForFunction(() => !window.location.search.includes('search='), null, { timeout: 6000 });
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F07-3',
      feature: 'F7',
      name: 'Out-of-bounds page param (/products?page=999) renders empty state gracefully without crashing',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/products?page=999');
          await t.page.getByRole('heading', { name: /Không tìm thấy sản phẩm phù hợp/i }).waitFor({ state: 'visible', timeout: 6000 });
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }

        // Verify M6.0 fetchError pagination hiding (!loading && !fetchError && pagination.totalPages > 1)
        const pList = Array.from({ length: 12 }, (_, idx) =>
          createSampleProduct({ _id: `pg-prod-${idx + 1}`, name: `Gear Page Test ${idx + 1}`, slug: `gear-page-${idx + 1}` })
        );
        const tErr = await openTestPage(ctx, {
          theme: 'dark',
          skipMonitorCheck: true,
          intercept: {
            customHandler: async ({ route, method, pathname, urlObj, json }) => {
              if (method === 'GET' && pathname === '/products') {
                if (urlObj.searchParams.get('page') === '2') {
                  await json(route, 500, { success: false, message: 'Không thể tải trang 2' });
                  return true;
                }
                await json(route, 200, {
                  success: true,
                  data: { products: pList, pagination: { total: 36, page: 1, limit: 12, totalPages: 3 } },
                });
                return true;
              }
              return false;
            },
          },
        });
        try {
          await tErr.goto('/products');
          const pagNav = tErr.page.locator('nav[aria-label="Phân trang sản phẩm"]');
          await pagNav.waitFor({ state: 'visible', timeout: 5000 });
          await pagNav.getByRole('button', { name: 'Trang 2', exact: true }).click();
          await tErr.page.getByRole('button', { name: /thử lại/i }).waitFor({ state: 'visible', timeout: 5000 });
          assert((await pagNav.count()) === 0, 'Pagination remained visible during /products fetchError');
        } finally {
          await tErr.close();
        }
      },
    },
    {
      id: 'T2-F07-4',
      feature: 'F7',
      name: 'Mobile filter drawer closes when clicking backdrop overlay outside drawer panel',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', viewport: 'mobile' });
        try {
          await t.goto('/products');
          await t.page.getByRole('button', { name: /bộ lọc|lọc/i }).first().click();
          await t.page.waitForTimeout(250);
          await t.page.mouse.click(355, 450);
          await t.page.waitForTimeout(250);
          const stillOpen = await t.page.locator('aside').filter({ hasText: /danh mục/i }).first().isVisible().catch(() => false);
          assert(!stillOpen, 'Mobile filter drawer ignored backdrop click');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F07-5',
      feature: 'F7',
      name: 'minPrice/maxPrice filters persist in URL across reload',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/products?minPrice=3000000&maxPrice=6000000');
          await t.page.reload({ waitUntil: 'domcontentloaded' });
          assert(t.page.url().includes('minPrice=3000000') && t.page.url().includes('maxPrice=6000000'), 'Price range params lost on reload');
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F8 Product Detail & Card Boundaries (5)
    // =========================================================================
    {
      id: 'T2-F08-1',
      feature: 'F8',
      name: 'Non-existent slug renders "Không tìm thấy sản phẩm" and back link without pageerror',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', skipMonitorCheck: true });
        try {
          await t.goto('/products/nonexistent-slug-999999');
          await t.page.waitForTimeout(350);
          const txt = await t.page.locator('main').innerText();
          assert(/Không tìm thấy sản phẩm/i.test(txt), 'Missing not-found message on invalid slug');
          assert(t.monitors.pageErrors.length === 0, 'Unexpected pageerror on invalid slug');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F08-2',
      feature: 'F8',
      name: 'Out-of-stock product (stock=0) disables Thêm vào giỏ / Mua ngay and shows Hết hàng',
      async run(ctx) {
        const oosProd = createSampleProduct({ slug: 'oos-e2e-prod', stock: 0 });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          intercept: { mockProductBySlug: { 'oos-e2e-prod': oosProd } },
        });
        try {
          await t.goto('/products/oos-e2e-prod');
          await t.page.waitForTimeout(300);
          const txt = await t.page.locator('main').innerText();
          assert(/hết hàng/i.test(txt), 'Out-of-stock label missing');
          const addBtn = t.page.getByRole('button', { name: /thêm vào giỏ/i }).first();
          const buyBtn = t.page.getByRole('button', { name: /mua ngay/i }).first();
          assert(await addBtn.isDisabled(), 'Thêm Vào Giỏ button should be disabled when stock=0');
          assert(await buyBtn.isDisabled(), 'Mua Ngay button should be disabled when stock=0');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F08-3',
      feature: 'F8',
      name: 'Clicking + stepper beyond product.stock clamps cleanly at stock',
      async run(ctx) {
        const lowProd = createSampleProduct({ slug: 'low-stock-e2e', stock: 2 });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          intercept: { mockProductBySlug: { 'low-stock-e2e': lowProd } },
        });
        try {
          await t.goto('/products/low-stock-e2e');
          const plusBtn = t.page.getByRole('button', { name: 'Tăng số lượng', exact: true });
          await plusBtn.waitFor({ state: 'visible', timeout: 5000 });
          await plusBtn.click();
          const qtyText = (await t.page.locator('button[aria-label="Giảm số lượng"] + span').innerText()).trim();
          assert(qtyText === '2', `Expected clamped quantity "2" for stock=2, got "${qtyText}"`);
          assert(await plusBtn.isDisabled(), 'Tăng số lượng button did not become disabled when quantity reached stock=2');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F08-4',
      feature: 'F8',
      name: 'Clicking gallery thumbnail updates primary product image src',
      async run(ctx) {
        const multiImgProd = createSampleProduct({
          slug: 'multi-img-e2e',
          images: [
            'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=800&q=80',
            'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=800&q=80',
          ],
        });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          intercept: { mockProductBySlug: { 'multi-img-e2e': multiImgProd } },
        });
        try {
          await t.goto('/products/multi-img-e2e');
          await t.page.waitForTimeout(300);
          const mainImg = t.page.locator('main img').first();
          const src1 = await mainImg.getAttribute('src');
          const thumbBtn = t.page.locator('main button:has(img)').nth(1);
          await thumbBtn.click();
          await t.page.waitForTimeout(150);
          const src2 = await mainImg.getAttribute('src');
          assert(src1 !== src2, 'Clicking gallery thumbnail did not switch primary product image');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F08-5',
      feature: 'F8',
      name: 'Adding quantity exceeding remaining cart stock shows warning without corrupting cart',
      async run(ctx) {
        const lowProd = createSampleProduct({ _id: 'low-2', slug: 'low-2-e2e', stock: 2 });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          cartItems: [{ product: lowProd, quantity: 2 }],
          intercept: { mockProductBySlug: { 'low-2-e2e': lowProd } },
        });
        try {
          await t.goto('/products/low-2-e2e');
          await t.page.waitForTimeout(300);
          await t.page.getByRole('button', { name: /thêm vào giỏ/i }).first().click();
          await t.page.waitForTimeout(200);
          const cartQty = await t.page.evaluate(() => JSON.parse(localStorage.getItem('techgear_cart_storage'))?.state?.items?.[0]?.quantity);
          assert(cartQty === 2, `Cart quantity exceeded stock=2: got ${cartQty}`);
          assert(/tồn|kho|chỉ còn/i.test(await t.page.locator('body').innerText()), 'Missing stock limit warning message');
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F9 Cart Boundaries (5)
    // =========================================================================
    {
      id: 'T2-F09-1',
      feature: 'F9',
      name: 'Corrupted localStorage[techgear_cart_storage] recovers safely to empty cart',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', rawCartValue: '{not-valid-json' });
        try {
          await t.goto('/cart');
          assert(/trống/i.test(await t.page.locator('main').innerText()), 'Corrupted cart storage did not recover to empty cart');
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F09-2',
      feature: 'F9',
      name: 'Decrementing item quantity to 0 removes line item and updates totals',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, { theme: 'dark', cartItems: [{ product: prod, quantity: 1 }] });
        try {
          await t.goto('/cart');
          const decBtn = t.page.locator('main button[aria-label^="Giảm số lượng"]').first();
          await decBtn.waitFor({ state: 'visible', timeout: 5000 });
          await decBtn.click();
          await t.page.locator('main').getByText(/trống/i).first().waitFor({ state: 'visible', timeout: 4000 });
          const cartLen = await t.page.evaluate(() => JSON.parse(localStorage.getItem('techgear_cart_storage') || '{}')?.state?.items?.length || 0);
          assert(cartLen === 0, `Expected 0 items in localStorage after decrementing 1 -> 0, got ${cartLen}`);
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F09-3',
      feature: 'F9',
      name: 'Subtotal 999,999₫ charges 30,000₫ shipping; 1,000,000₫ unlocks 0₫ freeship',
      async run(ctx) {
        const p999 = createSampleProduct({ _id: 'p999', price: 999999, discountPrice: 0, stock: 5 });
        const t1 = await openTestPage(ctx, { theme: 'dark', cartItems: [{ product: p999, quantity: 1 }] });
        try {
          await t1.goto('/cart');
          assert((await t1.page.locator('main').innerText()).includes('30.000'), '999,999₫ subtotal should charge 30,000₫ shipping');
        } finally {
          await t1.close();
        }

        const p1m = createSampleProduct({ _id: 'p1m', price: 1000000, discountPrice: 0, stock: 5 });
        const t2 = await openTestPage(ctx, { theme: 'dark', cartItems: [{ product: p1m, quantity: 1 }] });
        try {
          await t2.goto('/cart');
          assert(/miễn phí|0\s*₫/i.test(await t2.page.locator('main').innerText()), '1,000,000₫ subtotal should unlock freeship');
        } finally {
          await t2.close();
        }
      },
    },
    {
      id: 'T2-F09-4',
      feature: 'F9',
      name: 'Xóa toàn bộ giỏ -> Hủy preserves items; Xác nhận clears cart',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, { theme: 'dark', cartItems: [{ product: prod, quantity: 1 }] });
        try {
          await t.goto('/cart');
          await t.page.getByRole('button', { name: /xóa toàn bộ giỏ/i }).click();
          await t.page.waitForTimeout(200);
          const dialog = t.page.locator('[role="alertdialog"], [role="dialog"]').first();
          assert(await dialog.isVisible(), 'ConfirmDialog did not open for clearCart');
          await dialog.getByRole('button', { name: /hủy|không|giữ lại|đóng/i }).first().click();
          await t.page.waitForTimeout(150);
          assert((await t.page.locator('main').innerText()).includes(prod.name), 'Hủy cleared cart item');

          await t.page.getByRole('button', { name: /xóa toàn bộ giỏ/i }).click();
          await dialog.waitFor({ state: 'visible' });
          await dialog.getByRole('button', { name: /xóa|xác nhận|đồng ý/i }).last().click();
          await t.page.waitForTimeout(200);
          assert(/trống/i.test(await t.page.locator('main').innerText()), 'Confirming clearCart did not empty cart');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F09-5',
      feature: 'F9',
      name: 'Populated /cart at 375x812 & 1440x900 in Dark mode shows readable prices and 0 overflow',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        for (const vp of ['desktop', 'mobile']) {
          const t = await openTestPage(ctx, { theme: 'dark', viewport: vp, cartItems: [{ product: prod, quantity: 1 }] });
          try {
            await t.goto('/cart');
            const m = await measurePageMetrics(t.page, 'dark');
            assert(!m.horizontalOverflow, `/cart overflow on ${vp}`);
            assert(m.blackTextOnDarkCount === 0, `/cart (${vp}) blackTextOnDark=${m.blackTextOnDarkCount}`);
          } finally {
            await t.close();
          }
        }
      },
    },

    // =========================================================================
    // F10 Checkout Boundaries (5)
    // =========================================================================
    {
      id: 'T2-F10-1',
      feature: 'F10',
      name: 'Visiting /checkout with empty cart blocks submission and shows guidance',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', cartItems: [] });
        try {
          await t.goto('/checkout');
          assert((await t.page.locator('main form').count()) === 0, 'Checkout form should not render with empty cart');
          assert(/trống/i.test(await t.page.locator('main').innerText()), 'Missing empty-cart guidance');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F10-2',
      feature: 'F10',
      name: 'Submitting empty required fields triggers validation and blocks POST /orders',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, { theme: 'dark', cartItems: [{ product: prod, quantity: 1 }] });
        try {
          await t.goto('/checkout');
          await t.page.getByRole('button', { name: /hoàn tất|đặt hàng/i }).click();
          await t.page.waitForTimeout(200);
          assert(!t.api.requests.some((r) => r.method === 'POST' && r.path === '/orders'), 'POST /orders fired with empty shipping fields');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F10-3',
      feature: 'F10',
      name: 'Backend 400 validation error displays readable error without clearing form fields',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, {
          theme: 'dark',
          skipMonitorCheck: true,
          cartItems: [{ product: prod, quantity: 1 }],
          intercept: { createOrderError: { status: 400, message: 'Số điện thoại không hợp lệ' } },
        });
        try {
          await t.goto('/checkout');
          const inputs = t.page.locator('main form input');
          await inputs.nth(0).fill('Nguyễn Văn A');
          await inputs.nth(1).fill('0912345678');
          await inputs.nth(2).fill('Hà Nội');
          await t.page.locator('main form button[type="submit"]').click();
          await t.page.waitForTimeout(250);
          assert((await t.page.locator('main').innerText()).includes('Số điện thoại không hợp lệ'), 'Backend 400 message not rendered');
          assert((await inputs.nth(0).inputValue()) === 'Nguyễn Văn A', 'Form fields were cleared on validation error');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F10-4',
      feature: 'F10',
      name: 'Submitting while POST /orders is in-flight disables submit button to prevent double orders',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, {
          theme: 'dark',
          cartItems: [{ product: prod, quantity: 1 }],
          intercept: { createOrderDelayMs: 600, generatedOrderCode: 'TG-E2E-DELAY' },
        });
        try {
          await t.goto('/checkout');
          const inputs = t.page.locator('main form input');
          await inputs.nth(0).fill('Nguyễn Văn B');
          await inputs.nth(1).fill('0912345678');
          await inputs.nth(2).fill('120 Cầu Giấy');
          const submitBtn = t.page.locator('main form button[type="submit"]');
          await submitBtn.click();
          await t.page.waitForTimeout(100);
          assert(await submitBtn.isDisabled(), 'Submit button was not disabled while POST /orders was in-flight');
          await t.page.waitForURL(/\/order-tracking/, { timeout: 8000 });
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F10-5',
      feature: 'F10',
      name: 'Network 500 on POST /orders preserves cart items and displays error message',
      async run(ctx) {
        const prod = ctx.sampleProducts[0];
        const t = await openTestPage(ctx, {
          theme: 'dark',
          skipMonitorCheck: true,
          cartItems: [{ product: prod, quantity: 1 }],
          intercept: { createOrderError: { status: 500, message: 'Lỗi máy chủ' } },
        });
        try {
          await t.goto('/checkout');
          const inputs = t.page.locator('main form input');
          await inputs.nth(0).fill('Nguyễn Văn C');
          await inputs.nth(1).fill('0912345678');
          await inputs.nth(2).fill('120 Cầu Giấy');
          await t.page.getByRole('button', { name: /hoàn tất|đặt hàng/i }).click();
          await t.page.waitForTimeout(250);
          const cartLen = await t.page.evaluate(() => JSON.parse(localStorage.getItem('techgear_cart_storage'))?.state?.items?.length || 0);
          assert(cartLen === 1, 'Cart was cleared despite POST /orders failing with 500');
          assert(/Lỗi máy chủ|thất bại/i.test(await t.page.locator('main').innerText()), 'Missing error banner on 500');
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F11 Payment QR & Result Boundaries (5)
    // =========================================================================
    {
      id: 'T2-F11-1',
      feature: 'F11',
      name: '/payment-qr without ?orderCode shows clean missing-order error + return link',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/payment-qr');
          assert(/không tìm thấy mã đơn/i.test(await t.page.locator('main').innerText()), 'Missing error message when ?orderCode is omitted');
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F11-2',
      feature: 'F11',
      name: '/payment-qr without tg_order_phone_ and masked phone prompts phone verification input',
      async run(ctx) {
        const maskedOrder = createSampleOrder({
          orderCode: 'TG-E2E-MASK',
          customerInfo: { name: 'Tester', phone: '099****999', address: '***' },
        });
        const t = await openTestPage(ctx, { theme: 'dark', intercept: { mockOrders: [maskedOrder] } });
        try {
          await t.goto('/payment-qr?orderCode=TG-E2E-MASK');
          await t.page.waitForTimeout(300);
          assert((await t.page.locator('main input').count()) >= 1, 'Phone verification input not shown for masked phone');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F11-3',
      feature: 'F11',
      name: '/payment-qr with non-existent orderCode renders error state without pageerror',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', skipMonitorCheck: true });
        try {
          await t.goto('/payment-qr?orderCode=TG-INVALID-999');
          await t.page.waitForTimeout(300);
          assert(/không tìm thấy|không thể tải/i.test(await t.page.locator('main').innerText()), 'Missing error text for non-existent orderCode');
          assert(t.monitors.pageErrors.length === 0, 'Uncaught pageerror on invalid orderCode');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F11-4',
      feature: 'F11',
      name: '/payment-result?vnp_ResponseCode=24 renders failed payment UI and retry link',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', skipMonitorCheck: true });
        try {
          await t.goto('/payment-result?vnp_ResponseCode=24&vnp_TxnRef=TG-E2E-FAIL');
          await t.page.waitForTimeout(350);
          assert(/thất bại|không thành công|hủy/i.test(await t.page.locator('main').innerText()), 'Failed VNPAY status not displayed');
          assert(t.monitors.pageErrors.length === 0, 'Uncaught pageerror on VNPAY failed result');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F11-5',
      feature: 'F11',
      name: '/payment-result with no query params renders graceful fallback without crashing',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/payment-result');
          await t.page.getByRole('heading', { name: /Thanh toán chưa hoàn tất/i }).waitFor({ state: 'visible', timeout: 5000 });
          await t.page.locator('main').getByText('Không tìm thấy mã đơn hàng hoặc thông tin giao dịch để kiểm tra.').waitFor({ state: 'visible', timeout: 4000 });
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F12 Order Tracking & Profile Boundaries (5)
    // =========================================================================
    {
      id: 'T2-F12-1',
      feature: 'F12',
      name: 'Submitting empty orderCode or phone on /order-tracking validates before API call',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/order-tracking');
          await t.page.getByRole('button', { name: /tra cứu/i }).click();
          await t.page.waitForTimeout(200);
          assert(!t.api.requests.some((r) => r.path === '/orders/lookup'), 'Lookup API fired with empty inputs');
          assert(/vui lòng nhập/i.test(await t.page.locator('main').innerText()), 'Missing validation prompt');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F12-2',
      feature: 'F12',
      name: 'Invalid lookup (TG-INVALID + 0900000000) renders server not-found error clearly',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', skipMonitorCheck: true, intercept: { mockLookupMissing: true } });
        try {
          await t.goto('/order-tracking');
          const inputs = t.page.locator('main form input');
          await inputs.nth(0).fill('TG-INVALID');
          await inputs.nth(1).fill('0900000000');
          await t.page.getByRole('button', { name: /tra cứu/i }).click();
          await t.page.waitForTimeout(300);
          assert(/không tìm thấy/i.test(await t.page.locator('main').innerText()), 'Not-found message not displayed');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F12-3',
      feature: 'F12',
      name: 'Cancelled order renders cancelled badge cleanly instead of active 5-step progress',
      async run(ctx) {
        const cancelled = createSampleOrder({ orderCode: 'TG-E2E-CANC', orderStatus: 'cancelled' });
        const t = await openTestPage(ctx, { theme: 'dark', intercept: { mockOrders: [cancelled] } });
        try {
          await t.goto('/order-tracking?orderCode=TG-E2E-CANC&phone=0999999999');
          await t.page.locator('main').getByText('Đã hủy đơn').first().waitFor({ state: 'visible', timeout: 5000 });
          assert((await t.page.locator('main').getByText(/^Bước \d$/).count()) === 0, '5-step timeline rendered on cancelled order');
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F12-4',
      feature: 'F12',
      name: 'Unauthenticated /profile redirects to /auth/login cleanly without 401 crash',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'guest' });
        try {
          await t.goto('/profile');
          await t.page.waitForTimeout(500);
          assert(t.page.url().includes('/auth/login'), `Expected redirect to /auth/login, got ${t.page.url()}`);
          assert(t.monitors.pageErrors.length === 0, 'Uncaught pageerror on unauthenticated /profile');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F12-5',
      feature: 'F12',
      name: '/profile update server 400 error displays inline/toast feedback cleanly without alert()',
      async run(ctx) {
        const t = await openTestPage(ctx, {
          theme: 'dark',
          persona: 'customer',
          skipMonitorCheck: true,
          intercept: { profileUpdateResponse: { status: 400, body: { success: false, message: 'Tên không hợp lệ' } } },
        });
        try {
          await t.goto('/profile');
          await t.page.waitForTimeout(350);
          await t.page.getByRole('button', { name: /lưu|cập nhật/i }).first().click();
          await t.page.waitForTimeout(250);
          assert(t.monitors.dialogs.length === 0, 'Profile error used native alert()');
          assert(/Tên không hợp lệ|lỗi|không thể/i.test(await t.page.locator('body').innerText()), 'Profile error message not surfaced to user');
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F13 Auth Boundaries (5)
    // =========================================================================
    {
      id: 'T2-F13-1',
      feature: 'F13',
      name: '/auth/login with wrong password (401) renders error banner without clearing email',
      async run(ctx) {
        const t = await openTestPage(ctx, {
          theme: 'dark',
          skipMonitorCheck: true,
          intercept: { loginResponse: { status: 401, body: { success: false, message: 'Email hoặc mật khẩu không chính xác' } } },
        });
        try {
          await t.goto('/auth/login');
          const emailIn = t.page.locator('input[type="email"]');
          await emailIn.fill('wrong@techgear.vn');
          await t.page.locator('input[type="password"]').fill('wrongpass');
          await t.page.getByRole('button', { name: /đăng nhập/i }).first().click();
          await t.page.waitForTimeout(300);
          assert((await t.page.locator('main').innerText()).includes('Email hoặc mật khẩu không chính xác'), '401 error message missing');
          assert((await emailIn.inputValue()) === 'wrong@techgear.vn', 'Email input cleared on 401');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F13-2',
      feature: 'F13',
      name: '/auth/register with mismatched passwords blocks submission with clear error',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark' });
        try {
          await t.goto('/auth/register');
          const inputs = t.page.locator('main form input');
          await inputs.nth(0).fill('Tester');
          await inputs.nth(1).fill('t@techgear.vn');
          await inputs.nth(2).fill('0912345678');
          await inputs.nth(3).fill('Secret123');
          await inputs.nth(4).fill('Different123');
          await t.page.getByRole('button', { name: /đăng ký|tạo tài khoản/i }).first().click();
          await t.page.waitForTimeout(200);
          assert(!t.api.requests.some((r) => r.method === 'POST' && r.path === '/auth/register'), 'Register API fired despite mismatched passwords');
          assert(/không khớp/i.test(await t.page.locator('main').innerText()), 'Missing password mismatch error');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F13-3',
      feature: 'F13',
      name: '/auth/register with duplicate email (400) renders server error cleanly',
      async run(ctx) {
        const t = await openTestPage(ctx, {
          theme: 'dark',
          skipMonitorCheck: true,
          intercept: { registerResponse: { status: 400, body: { success: false, message: 'Email này đã được đăng ký trên hệ thống' } } },
        });
        try {
          await t.goto('/auth/register');
          const inputs = t.page.locator('main form input');
          await inputs.nth(0).fill('Tester');
          await inputs.nth(1).fill('dup@techgear.vn');
          await inputs.nth(2).fill('0912345678');
          await inputs.nth(3).fill('Secret123');
          await inputs.nth(4).fill('Secret123');
          await t.page.getByRole('button', { name: /đăng ký|tạo tài khoản/i }).first().click();
          await t.page.waitForTimeout(300);
          assert((await t.page.locator('main').innerText()).includes('Email này đã được đăng ký'), 'Duplicate email error missing');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F13-4',
      feature: 'F13',
      name: '/auth/forgot-password handles Step 1 error and Step 2 wrong OTP cleanly',
      async run(ctx) {
        // Step 1 error
        const tStep1 = await openTestPage(ctx, {
          theme: 'dark',
          skipMonitorCheck: true,
          intercept: {
            forgotPasswordResponse: {
              status: 404,
              body: { success: false, message: 'Không tìm thấy tài khoản với email này' },
            },
          },
        });
        try {
          await tStep1.goto('/auth/forgot-password');
          await tStep1.page.locator('#forgot-email').fill('missing@techgear.vn');
          await tStep1.page.getByRole('button', { name: /gửi mã|otp/i }).first().click();
          const step1Alert = tStep1.page.locator('main [role="alert"]').first();
          await step1Alert.waitFor({ state: 'visible', timeout: 5000 });
          assert((await step1Alert.innerText()).includes('Không tìm thấy tài khoản với email này'), 'Step 1 error banner missing');
          assert(await tStep1.page.getByRole('heading', { name: /Quên mật khẩu/i }).isVisible(), 'Step 1 error unexpectedly advanced to Step 2');
        } finally {
          await tStep1.close();
        }

        // Step 2 wrong OTP
        const t = await openTestPage(ctx, {
          theme: 'dark',
          skipMonitorCheck: true,
          intercept: { resetPasswordResponse: { status: 400, body: { success: false, message: 'Mã OTP không chính xác' } } },
        });
        try {
          await t.goto('/auth/forgot-password');
          await t.page.locator('#forgot-email').fill('test.buyer@techgear.vn');
          await t.page.getByRole('button', { name: /gửi mã|otp/i }).first().click();
          await t.page.getByRole('heading', { name: /Đặt lại mật khẩu/i }).waitFor({ state: 'visible', timeout: 5000 });
          const inputs = t.page.locator('main form input');
          await inputs.nth(0).fill('000000');
          await inputs.nth(1).fill('NewPass123');
          await inputs.nth(2).fill('NewPass123');
          await t.page.locator('main form button[type="submit"]').click();
          const step2Alert = t.page.locator('main [role="alert"]').first();
          await step2Alert.waitFor({ state: 'visible', timeout: 5000 });
          assert((await step2Alert.innerText()).includes('Mã OTP không chính xác'), 'Wrong OTP error missing');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F13-5',
      feature: 'F13',
      name: 'Locked user (403 containing "bị khóa") triggers logout cleanup of techgear_auth_storage',
      async run(ctx) {
        const t = await openTestPage(ctx, {
          theme: 'dark',
          persona: 'customer',
          skipMonitorCheck: true,
          intercept: { authMeOverride: { status: 403, body: { success: false, message: 'Tài khoản của bạn đã bị khóa' } } },
        });
        try {
          await t.goto('/profile');
          await t.page.waitForTimeout(450);
          const stored = await t.page.evaluate(() => sessionStorage.getItem('techgear_auth_storage'));
          const parsed = stored ? JSON.parse(stored) : null;
          assert(!parsed?.state?.token, '403 "bị khóa" did not clear auth token from sessionStorage');
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F14 Admin Shell & RBAC Boundaries (5)
    // =========================================================================
    {
      id: 'T2-F14-1',
      feature: 'F14',
      name: 'Customer visiting /admin sees AccessDenied with recovery links',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'customer' });
        try {
          await t.goto('/admin');
          await t.page.waitForTimeout(450);
          const txt = await t.page.locator('body').innerText();
          const url = t.page.url();
          assert(
            /không có quyền|chưa xác thực|đăng nhập/i.test(txt) || url.includes('/auth/login'),
            `Customer did not see AccessDenied or login redirect on /admin (url=${url})`
          );
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F14-2',
      feature: 'F14',
      name: 'Warehouse staff visiting /admin/users or /admin/orders sees AccessDenied',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'warehouse' });
        try {
          for (const route of ['/admin/users', '/admin/orders']) {
            await t.goto(route);
            await t.page.waitForTimeout(300);
            assert(/không có quyền/i.test(await t.page.locator('body').innerText()), `Warehouse staff not blocked on ${route}`);
          }
        } finally {
          await t.close();
        }

        const tStaff = await openTestPage(ctx, { theme: 'dark', persona: 'staff_general' });
        try {
          await tStaff.goto('/admin/users');
          await tStaff.page.getByText(/Không có quyền truy cập/i).first().waitFor({ state: 'visible', timeout: 5000 });
          assertMonitorsClean(tStaff.monitors);
        } finally {
          await tStaff.close();
        }
      },
    },
    {
      id: 'T2-F14-3',
      feature: 'F14',
      name: 'Orders staff visiting /admin/inventory or /admin/products sees AccessDenied',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'orders' });
        try {
          for (const route of ['/admin/inventory', '/admin/products']) {
            await t.goto(route);
            await t.page.waitForTimeout(300);
            assert(/không có quyền/i.test(await t.page.locator('body').innerText()), `Orders staff not blocked on ${route}`);
          }
        } finally {
          await t.close();
        }

        const tStaff = await openTestPage(ctx, { theme: 'dark', persona: 'staff_general' });
        try {
          await tStaff.goto('/admin/banners');
          await tStaff.page.getByText(/Không có quyền truy cập/i).first().waitFor({ state: 'visible', timeout: 5000 });
          assertMonitorsClean(tStaff.monitors);
        } finally {
          await tStaff.close();
        }
      },
    },
    {
      id: 'T2-F14-4',
      feature: 'F14',
      name: 'Admin mobile drawer (375x812) opens with ThemeToggle, untruncated nav, and closes on link click',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin', viewport: 'mobile' });
        try {
          await t.goto('/admin');
          const menuBtn = t.page.locator('button[aria-label="Mở menu quản trị"]');
          await menuBtn.waitFor({ state: 'visible', timeout: 5000 });
          await menuBtn.click();

          const drawer = t.page.locator('#admin-mobile-drawer');
          await drawer.waitFor({ state: 'visible', timeout: 4000 });

          const drawerToggle = drawer.getByRole('button', { name: /chế độ|giao diện|sáng|tối/i }).first();
          await drawerToggle.waitFor({ state: 'visible', timeout: 4000 });

          const navStats = await drawer.locator('nav a span').evaluateAll((spans) => {
            return spans.map((s) => ({
              text: (s.textContent || '').trim(),
              truncated: s.scrollWidth > s.clientWidth + 2,
              scrollWidth: s.scrollWidth,
              clientWidth: s.clientWidth,
            }));
          });
          assert(navStats.length >= 4, `Expected >= 4 nav spans in #admin-mobile-drawer, found ${navStats.length}`);
          const clipped = navStats.filter((x) => x.truncated);
          assert(clipped.length === 0, `Truncated admin mobile nav labels: ${JSON.stringify(clipped)}`);

          await drawer.locator('nav a[href="/admin/orders"]').click();
          await t.page.waitForURL(/\/admin\/orders/, { timeout: 6000 });
          await drawer.waitFor({ state: 'hidden', timeout: 4000 });
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F14-5',
      feature: 'F14',
      name: 'Recharts containers on /admin render non-zero SVG with 0 horizontal overflow on mobile & desktop',
      async run(ctx) {
        for (const vp of ['desktop', 'mobile']) {
          const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin', viewport: vp });
          try {
            await t.goto('/admin');
            await t.page.waitForTimeout(500);
            const m = await measurePageMetrics(t.page, 'dark');
            assert(!m.horizontalOverflow, `/admin overflow on ${vp}`);
            const svgBox = await t.page.locator('main svg.recharts-surface').first().boundingBox();
            assert(svgBox && svgBox.width > 50 && svgBox.height > 50, `Recharts SVG invalid dimensions on ${vp}: ${JSON.stringify(svgBox)}`);
          } finally {
            await t.close();
          }
        }
      },
    },

    // =========================================================================
    // F15 Admin Orders & Inventory Boundaries (5)
    // =========================================================================
    {
      id: 'T2-F15-1',
      feature: 'F15',
      name: '/admin/orders empty search result renders clear empty-table state',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'orders' });
        try {
          await t.goto('/admin/orders');
          await t.page.waitForTimeout(300);
          const searchIn = t.page.locator('main input[type="text"], main input[type="search"]').first();
          await searchIn.fill('__NO_ORDER_999__');
          await searchIn.press('Enter');
          await t.page.waitForTimeout(350);
          assert(/không tìm thấy|chưa có|trống/i.test(await t.page.locator('main').innerText()), 'Empty order search state missing');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F15-2',
      feature: 'F15',
      name: '/admin/orders detail modal opens and closes cleanly',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'orders' });
        try {
          await t.goto('/admin/orders');
          const viewBtn = t.page.locator('main table button[title="Xem chi tiết đơn hàng"]').first();
          await viewBtn.waitFor({ state: 'visible', timeout: 5000 });
          await viewBtn.click();
          const dlg = t.page.getByRole('dialog');
          await dlg.waitFor({ state: 'visible', timeout: 4000 });
          assert((await dlg.innerText()).includes('TG-E2E-1001'), 'Order detail modal missing order info');
          await dlg.getByRole('button', { name: 'Đóng', exact: true }).click();
          await dlg.waitFor({ state: 'hidden', timeout: 4000 });
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F15-3',
      feature: 'F15',
      name: '/admin/inventory ?lowStock=true displays only low-stock items (< 5)',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'warehouse' });
        try {
          await t.goto('/admin/inventory?lowStock=true');
          await t.page.waitForTimeout(350);
          const stockTableTxt = await t.page.locator('main table').first().innerText();
          assert(stockTableTxt.includes('Wooting 60HE+ Magnetic') && !stockTableTxt.includes('ASUS ROG Swift OLED PG27AQDM'), 'lowStock=true filter did not restrict to < 5 stock items');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F15-4',
      feature: 'F15',
      name: '/admin/inventory stock adjust modal handles invalid/error stock adjustment without native alert',
      async run(ctx) {
        const invProducts = [
          createSampleProduct({ _id: 'inv-0', name: 'Chuột Hết Hàng E2E', stock: 0 }),
          createSampleProduct({ _id: 'inv-1', name: 'Wooting 60HE+ Magnetic', stock: 3 }),
        ];
        const t = await openTestPage(ctx, {
          theme: 'dark',
          persona: 'warehouse',
          skipMonitorCheck: true,
          intercept: {
            mockInventoryProducts: invProducts,
            stockAdjustError: { status: 400, message: 'Số lượng tồn kho không thể âm' },
          },
        });
        try {
          await t.goto('/admin/inventory');
          const zeroRow = t.page.locator('main table tbody tr').filter({ hasText: 'Chuột Hết Hàng E2E' }).first();
          await zeroRow.waitFor({ state: 'visible', timeout: 5000 });
          await zeroRow.getByRole('button', { name: /nhập \/ sửa kho/i }).click();

          const dlg = t.page.getByRole('dialog');
          await dlg.waitFor({ state: 'visible', timeout: 4000 });

          // 1. M6.0 stock === 0 negative adjustment guard ("không thể giảm thêm", no "-0", no PATCH /stock)
          await dlg.locator('#stock-reason').selectOption('manual_adjustment');
          const amountInput = dlg.locator('#stock-amount');
          assert((await amountInput.getAttribute('min')) === '0', `Expected min="0" for stock=0, got ${await amountInput.getAttribute('min')}`);
          await amountInput.fill('-1');
          await dlg.locator('button[type="submit"]').click();

          const inlineAlert = dlg.locator('[role="alert"]');
          await inlineAlert.waitFor({ state: 'visible', timeout: 3000 });
          const alertText = await inlineAlert.innerText();
          assert(alertText.includes('không thể giảm thêm'), `Expected "không thể giảm thêm" in stock=0 alert, got "${alertText}"`);
          assert(!/\-0/.test(alertText), `Stock validation alert formatted "-0": "${alertText}"`);
          assert(!t.api.requests.some((r) => r.method === 'PATCH' && r.path.includes('/stock')), 'Client-invalid stock=0 adjustment unexpectedly sent PATCH /stock');

          // 2. Server-side stockAdjustError (400) toast path
          await dlg.locator('#stock-reason').selectOption('restock');
          await amountInput.fill('5');
          await dlg.locator('button[type="submit"]').click();

          const errorToast = t.page.locator('[role="alert"]').filter({ hasText: 'Số lượng tồn kho không thể âm' }).first();
          await errorToast.waitFor({ state: 'visible', timeout: 4000 });
          assert(
            t.api.requests.some((r) => r.method === 'PATCH' && r.path === '/products/inv-0/stock'),
            'Valid restock submission did not reach PATCH /products/inv-0/stock mock'
          );
          assert(t.monitors.dialogs.length === 0, 'Stock adjust error used native alert()');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F15-5',
      feature: 'F15',
      name: 'Mobile (375x812) /admin/orders renders order list/controls in initial viewport without 3-card pushdown',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'orders', viewport: 'mobile' });
        try {
          await t.goto('/admin/orders');
          await t.page.waitForTimeout(400);
          const bannerLinks = await t.page.locator('main a[href="/admin"]').count();
          assert(bannerLinks === 0, '3-card nav banner pushes mobile orders table off-screen');
          const searchBox = await t.page.locator('main input').first().boundingBox();
          assert(searchBox && searchBox.y < 750, `Search/orders controls pushed down to y=${searchBox?.y}`);
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F16 Admin Products Boundaries (5)
    // =========================================================================
    {
      id: 'T2-F16-1',
      feature: 'F16',
      name: '/admin/products search for non-existent product shows clear empty state',
      async run(ctx) {
        const seedProds = [
          createSampleProduct({ _id: 'adm-p1', name: 'ASUS ROG Swift OLED PG27AQDM', isHot: true, hotOrder: 1 }),
        ];
        const t = await openTestPage(ctx, {
          theme: 'dark',
          persona: 'superadmin',
          intercept: {
            customHandler: async ({ route, method, pathname, urlObj, json }) => {
              if (method === 'GET' && pathname === '/products') {
                const q = (urlObj.searchParams.get('search') || '').trim().toLowerCase();
                const list = q ? seedProds.filter((p) => p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q)) : seedProds;
                await json(route, 200, {
                  success: true,
                  data: { products: list, pagination: { total: list.length, page: 1, limit: 100, totalPages: 1 } },
                });
                return true;
              }
              return false;
            },
          },
        });
        try {
          await t.goto('/admin/products');
          await t.page.locator('main table tbody').getByText('ASUS ROG Swift OLED PG27AQDM').first().waitFor({ state: 'visible', timeout: 5000 });
          const searchInput = t.page.locator('main input[placeholder*="Tìm theo tên"]').first();
          await searchInput.fill('__NON_EXISTENT_999__');
          await t.page.getByRole('button', { name: 'Lọc', exact: true }).click();
          await t.page.locator('main').getByText('Không tìm thấy sản phẩm phù hợp').waitFor({ state: 'visible', timeout: 5000 });
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F16-2',
      feature: 'F16',
      name: 'Add/Edit Product modal validates required fields before POST /products',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin' });
        try {
          await t.goto('/admin/products');
          await t.page.waitForTimeout(300);
          await t.page.getByRole('button', { name: /thêm sản phẩm/i }).click();
          await t.page.waitForTimeout(200);
          await t.page.getByRole('button', { name: /lưu|tạo mới|thêm mới/i }).last().click();
          await t.page.waitForTimeout(200);
          assert(!t.api.requests.some((r) => r.method === 'POST' && r.path === '/products'), 'POST /products sent with empty required fields');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F16-3',
      feature: 'F16',
      name: 'SingleImageUpload URL mode previews valid URL without layout overflow',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin', viewport: 'mobile' });
        try {
          await t.goto('/admin/products');
          await t.page.getByRole('button', { name: /thêm sản phẩm/i }).click();
          const dlg = t.page.getByRole('dialog');
          await dlg.waitFor({ state: 'visible', timeout: 4000 });

          const urlTab = dlg.getByRole('button', { name: 'Nhập URL', exact: true }).first();
          await urlTab.waitFor({ state: 'visible', timeout: 4000 });
          await urlTab.click();

          const urlInput = dlg.getByPlaceholder(/https:\/\/images\.unsplash\.com/i).first();
          await urlInput.waitFor({ state: 'visible', timeout: 4000 });
          await urlInput.fill('https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=400&q=80');

          const previewImg = dlg.locator('img[alt="Xem trước ảnh"]');
          await previewImg.waitFor({ state: 'visible', timeout: 5000 });
          const box = await previewImg.boundingBox();
          assert(box && box.width > 0 && box.x + box.width <= 375, `Image preview box invalid or overflows 375px viewport: ${JSON.stringify(box)}`);

          const m = await measurePageMetrics(t.page, 'dark');
          assert(!m.horizontalOverflow, 'Product modal/ImageUpload overflowed on mobile');
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F16-4',
      feature: 'F16',
      name: 'Cancelling ConfirmDialog on product delete preserves product row without DELETE API call',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin' });
        try {
          await t.goto('/admin/products');
          await t.page.waitForTimeout(350);
          await t.page.locator('main table button[title*="Xóa" i]').first().click();
          await t.page.waitForTimeout(200);
          assert(t.monitors.dialogs.length === 0, 'Product delete used window.confirm instead of ConfirmDialog');
          const dialog = t.page.locator('[role="alertdialog"], [role="dialog"]').first();
          assert(await dialog.isVisible(), 'ConfirmDialog did not appear');
          await dialog.getByRole('button', { name: /hủy|không/i }).first().click();
          assert(!t.api.requests.some((r) => r.method === 'DELETE'), 'DELETE fired despite cancelling');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F16-5',
      feature: 'F16',
      name: 'Numeric hotOrder input handles negative/boundary values cleanly without pageerror',
      async run(ctx) {
        const hotProd = createSampleProduct({
          _id: 'hot-prod-1',
          name: 'Chuột E2E HOT',
          slug: 'chuot-e2e-hot',
          isHot: true,
          hotOrder: 2,
          stock: 10,
        });
        const t = await openTestPage(ctx, {
          theme: 'dark',
          persona: 'superadmin',
          intercept: {
            customHandler: async ({ route, method, pathname, json }) => {
              if (method === 'GET' && pathname === '/products') {
                await json(route, 200, {
                  success: true,
                  data: { products: [hotProd], pagination: { total: 1, page: 1, limit: 100, totalPages: 1 } },
                });
                return true;
              }
              return false;
            },
          },
        });
        try {
          await t.goto('/admin/products');
          const hotOrderInput = t.page.locator('main table input[type="number"]').first();
          await hotOrderInput.waitFor({ state: 'visible', timeout: 5000 });
          assert((await hotOrderInput.inputValue()) === '2', `Expected initial hotOrder "2", got "${await hotOrderInput.inputValue()}"`);

          await hotOrderInput.fill('-5');
          await hotOrderInput.blur();
          await t.page.waitForTimeout(200);
          assert(!t.api.requests.some((r) => r.method === 'PATCH' && r.path.includes('/hot')), 'Negative hotOrder=-5 unexpectedly fired PATCH /hot');
          assert((await hotOrderInput.inputValue()) === '2', `Negative hotOrder=-5 did not revert to "2", got "${await hotOrderInput.inputValue()}"`);

          await hotOrderInput.fill('1');
          await hotOrderInput.press('Enter');
          await t.page.waitForTimeout(250);
          const patchReq = t.api.requests.find((r) => r.method === 'PATCH' && r.path === '/products/hot-prod-1/hot');
          assert(patchReq && patchReq.body?.hotOrder === 1, `Expected PATCH /products/hot-prod-1/hot with hotOrder=1, got ${JSON.stringify(patchReq?.body)}`);
          assert((await hotOrderInput.inputValue()) === '1', `Valid hotOrder=1 did not persist in input, got "${await hotOrderInput.inputValue()}"`);
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },

    // =========================================================================
    // F17 Admin Banners & Users Boundaries (5)
    // =========================================================================
    {
      id: 'T2-F17-1',
      feature: 'F17',
      name: '/admin/banners Studio modal allows editing form fields without preview consuming >40% viewport height',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin', viewport: 'desktop' });
        try {
          await t.goto('/admin/banners');
          await t.page.getByRole('button', { name: /tạo banner|thêm banner/i }).first().click();
          const dlg = t.page.getByRole('dialog');
          await dlg.waitFor({ state: 'visible', timeout: 4000 });
          const previewBox = await dlg.locator('.bg-slate-950').first().boundingBox();
          assert(previewBox && previewBox.height > 100 && previewBox.height <= 900 * 0.4, `Banner Studio desktop preview height invalid or > 40% viewport: ${JSON.stringify(previewBox)}`);
          const firstInput = dlg.locator('form input, form textarea').first();
          const firstInputBox = await firstInput.boundingBox();
          assert(firstInputBox && firstInputBox.y < 600, `Banner Studio form pushed down to y=${firstInputBox?.y} by oversized preview`);
          await firstInput.fill('Banner Test Input');
          assert((await firstInput.inputValue()) === 'Banner Test Input', 'Banner Studio form input not editable');
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }

        // Mobile viewport: preview collapsed by default
        const tMob = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin', viewport: 'mobile' });
        try {
          await tMob.goto('/admin/banners');
          await tMob.page.getByRole('button', { name: /tạo banner|thêm banner/i }).first().click();
          const dlg = tMob.page.getByRole('dialog');
          await dlg.waitFor({ state: 'visible', timeout: 4000 });
          await dlg.getByRole('button', { name: /Mở xem trước/i }).waitFor({ state: 'visible', timeout: 4000 });
          assert(!(await dlg.locator('.bg-slate-950').first().isVisible()), 'Mobile Banner Studio preview was not collapsed by default');
          assertMonitorsClean(tMob.monitors);
        } finally {
          await tMob.close();
        }
      },
    },
    {
      id: 'T2-F17-2',
      feature: 'F17',
      name: 'Banner form validates empty title/CTA before POST /banners',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin' });
        try {
          await t.goto('/admin/banners');
          await t.page.waitForTimeout(350);
          await t.page.getByRole('button', { name: /tạo banner|thêm banner/i }).first().click();
          await t.page.waitForTimeout(200);
          await t.page.locator('form button[type="submit"]').last().click();
          await t.page.waitForTimeout(200);
          assert(!t.api.requests.some((r) => r.method === 'POST' && r.path === '/banners'), 'POST /banners fired with empty fields');
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F17-3',
      feature: 'F17',
      name: '/admin/users search & role filter work cleanly; empty match shows empty state',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin' });
        try {
          await t.goto('/admin/users');
          const tbody = t.page.locator('main table tbody');
          await tbody.getByText('admin@techgear.vn').waitFor({ state: 'visible', timeout: 5000 });
          await tbody.getByText('test.buyer@techgear.vn').waitFor({ state: 'visible', timeout: 5000 });

          const roleSel = t.page.locator('main select').first();
          await roleSel.selectOption('customer');
          await tbody.getByText('test.buyer@techgear.vn').waitFor({ state: 'visible', timeout: 5000 });
          assert((await tbody.getByText('admin@techgear.vn').count()) === 0, 'Admin row still visible after role=customer filter');
          assert(t.api.requests.some((r) => r.path === '/admin/users' && r.search.includes('role=customer')), 'Role filter did not trigger GET /admin/users?role=customer');

          await roleSel.selectOption('');
          await tbody.getByText('admin@techgear.vn').waitFor({ state: 'visible', timeout: 5000 });

          const searchIn = t.page.locator('main input[placeholder*="Tìm theo họ tên"]').first();
          await searchIn.fill('__NO_USER_999__');
          await t.page.getByRole('button', { name: 'Lọc', exact: true }).click();
          await t.page.locator('main').getByText('Không tìm thấy người dùng phù hợp').waitFor({ state: 'visible', timeout: 5000 });
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F17-4',
      feature: 'F17',
      name: '/admin/users Create Staff modal validates required inputs and role presets',
      async run(ctx) {
        const t = await openTestPage(ctx, { theme: 'dark', persona: 'superadmin' });
        try {
          await t.goto('/admin/users');
          await t.page.getByRole('button', { name: /thêm nhân viên|tạo nhân viên/i }).first().click();
          const dlg = t.page.getByRole('dialog');
          await dlg.waitFor({ state: 'visible', timeout: 4000 });

          // Empty required submit blocked
          await dlg.locator('button[type="submit"]').click();
          await t.page.waitForTimeout(150);
          const invalidCount = await dlg.locator('input:invalid').count();
          assert(invalidCount >= 3, `Expected >= 3 invalid required inputs on empty submit, got ${invalidCount}`);
          assert(!t.api.requests.some((r) => r.method === 'POST' && r.path === '/admin/users/staff'), 'POST /admin/users/staff fired with empty required inputs');

          // Switch presets and assert permissions summary updates dynamically
          const presetSelect = dlg.locator('select').first();
          assert((await dlg.innerText()).includes('[inventory]'), 'Default preset missing [inventory] permissions summary');
          await presetSelect.selectOption('Nhân viên Đơn hàng');
          await dlg.getByText('[orders]').waitFor({ state: 'visible', timeout: 3000 });
          await presetSelect.selectOption('Super Admin');
          await dlg.getByText('[all]').waitFor({ state: 'visible', timeout: 3000 });
          assertMonitorsClean(t.monitors);
        } finally {
          await t.close();
        }
      },
    },
    {
      id: 'T2-F17-5',
      feature: 'F17',
      name: '/admin/users handles lock/edit error via Toast/inline banner (no window.alert)',
      async run(ctx) {
        const t = await openTestPage(ctx, {
          theme: 'dark',
          persona: 'superadmin',
          skipMonitorCheck: true,
          intercept: { userPatchError: { status: 400, message: 'Không thể tự khóa tài khoản của chính mình' } },
        });
        try {
          await t.goto('/admin/users');
          await t.page.waitForTimeout(350);
          const lockBtn = t.page.locator('main table button[title*="Khóa" i], main table button[title*="Mở khóa" i]').first();
          assert((await lockBtn.count()) > 0 && (await lockBtn.isVisible()), '/admin/users missing Lock/Unlock button');
          await lockBtn.click();
          await t.page.waitForTimeout(200);
          const confirmDlg = t.page.locator('[role="alertdialog"], [role="dialog"]').first();
          assert(await confirmDlg.isVisible().catch(() => false), 'ConfirmDialog did not open on Lock button click');
          await confirmDlg.getByRole('button', { name: /khóa|xác nhận|đồng ý/i }).last().click();
          await t.page.waitForTimeout(250);
          assert(t.monitors.dialogs.length === 0, '/admin/users used native window.alert');
          assert(/Không thể tự khóa|lỗi/i.test(await t.page.locator('body').innerText()), 'Error toast/banner missing after user lock failure');
        } finally {
          await t.close();
        }
      },
    },
  ];
}
