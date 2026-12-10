import fs from 'node:fs';
import path from 'node:path';
import { VIEWPORTS } from './browser.mjs';
import { applyContextSeed, getPersona } from './auth.mjs';
import { setupIntercepts, createSampleOrder, createSampleProduct } from './intercept.mjs';
import { attachPageMonitors, measurePageMetrics } from './assertions.mjs';

export function buildScreenshotRoutes(sampleProduct) {
  const prod = sampleProduct || createSampleProduct();
  const slug = prod.slug || 'asus-rog-swift-oled-pg27aqdm-e2e';
  const cartItem = [{ product: prod, quantity: 1 }];
  const mockOrder = createSampleOrder({
    orderCode: 'TG-E2E-1001',
    paymentMethod: 'ONLINE',
    paymentStatus: 'pending',
    orderStatus: 'shipping',
  });

  return [
    { key: 'home', path: '/', persona: 'guest' },
    { key: 'products', path: '/products', persona: 'guest' },
    { key: 'product-detail', path: `/products/${slug}`, persona: 'guest' },
    { key: 'cart', path: '/cart', persona: 'guest', cartItems: cartItem },
    { key: 'checkout', path: '/checkout', persona: 'customer', cartItems: cartItem },
    {
      key: 'payment-qr',
      path: '/payment-qr?orderCode=TG-E2E-1001',
      persona: 'guest',
      sessionStorageItems: { 'tg_order_phone_TG-E2E-1001': '0999999999' },
      mockOrders: [mockOrder],
    },
    {
      key: 'payment-result',
      path: '/payment-result?orderCode=TG-E2E-1001&notified=true',
      persona: 'guest',
      sessionStorageItems: { 'tg_order_phone_TG-E2E-1001': '0999999999' },
      mockOrders: [{ ...mockOrder, orderStatus: 'processing' }],
    },
    {
      key: 'order-tracking',
      path: '/order-tracking?orderCode=TG-E2E-1001&phone=0999999999',
      persona: 'guest',
      mockOrders: [mockOrder],
    },
    { key: 'profile', path: '/profile', persona: 'customer' },
    { key: 'auth-login', path: '/auth/login', persona: 'guest' },
    { key: 'auth-register', path: '/auth/register', persona: 'guest' },
    { key: 'auth-forgot-password', path: '/auth/forgot-password', persona: 'guest' },
    { key: 'admin-dashboard', path: '/admin', persona: 'superadmin' },
    { key: 'admin-orders', path: '/admin/orders', persona: 'superadmin' },
    { key: 'admin-inventory', path: '/admin/inventory', persona: 'superadmin' },
    { key: 'admin-products', path: '/admin/products', persona: 'superadmin' },
    { key: 'admin-banners', path: '/admin/banners', persona: 'superadmin' },
    { key: 'admin-users', path: '/admin/users', persona: 'superadmin' },
  ];
}

export async function captureFullScreenshotMatrix(ctx) {
  const {
    browser,
    baseUrl,
    startupTokens,
    outDir,
    modes = ['light', 'dark'],
    viewports = ['desktop', 'mobile'],
    sampleProduct,
    sampleProducts,
    strictPl = false,
  } = ctx;

  const resolvedSampleProduct = sampleProduct || sampleProducts?.[0];
  const effectiveProduct = resolvedSampleProduct || createSampleProduct();

  const screenshotsDir = path.join(outDir, 'screenshots');
  fs.mkdirSync(screenshotsDir, { recursive: true });

  const routes = buildScreenshotRoutes(effectiveProduct);
  const results = [];

  for (const routeDef of routes) {
    const persona = getPersona(routeDef.persona, startupTokens);

    for (const vpName of viewports) {
      const vp = VIEWPORTS[vpName] || VIEWPORTS.desktop;

      for (const mode of modes) {
        const context = await browser.newContext({ viewport: vp });
        const page = await context.newPage();

        await applyContextSeed(context, {
          persona,
          theme: mode,
          cartItems: routeDef.cartItems || null,
          sessionStorageItems: routeDef.sessionStorageItems || null,
          seedId: `shot-${routeDef.key}-${vpName}-${mode}`,
        });

        await setupIntercepts(context, {
          persona,
          mockOrders: routeDef.mockOrders || [],
          ...(resolvedSampleProduct ? {} : { mockProductBySlug: { [effectiveProduct.slug]: effectiveProduct } }),
        });

        const monitors = attachPageMonitors(page, { strictPl });
        const targetUrl = `${baseUrl.replace(/\/$/, '')}${routeDef.path}`;
        const fileName = `${routeDef.key}_${vpName}_${mode}.png`;
        const filePath = path.join(screenshotsDir, fileName);

        let loadError = null;
        let metrics = null;

        try {
          await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 25000 });
          await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
          await page.waitForTimeout(450);

          metrics = await measurePageMetrics(page, mode);
          await page.screenshot({ path: filePath, fullPage: true });
        } catch (err) {
          loadError = err?.message || String(err);
        } finally {
          await context.close();
        }

        results.push({
          routeKey: routeDef.key,
          path: routeDef.path,
          viewport: vpName,
          mode,
          file: fileName,
          loadError,
          pageErrors: monitors.pageErrors,
          consoleErrors: monitors.consoleErrors,
          httpErrors: monitors.httpErrors,
          knownSeedWarnings: monitors.knownSeedWarnings,
          metrics,
        });
      }
    }
  }

  const metricsJsonPath = path.join(screenshotsDir, 'ux_metrics.json');
  fs.writeFileSync(
    metricsJsonPath,
    JSON.stringify(
      {
        capturedAt: new Date().toISOString(),
        totalCaptures: results.length,
        modes,
        viewports,
        routes: results,
      },
      null,
      2
    ),
    'utf8'
  );

  return {
    screenshotsDir,
    metricsJsonPath,
    totalCaptures: results.length,
    results,
  };
}
