import { VIEWPORTS } from './browser.mjs';
import { applyContextSeed, getPersona } from './auth.mjs';
import { setupIntercepts, createSampleProduct } from './intercept.mjs';
import { assert, assertMonitorsClean, attachPageMonitors } from './assertions.mjs';

export async function fetchSampleProducts(apiUrl) {
  try {
    const res = await fetch(`${apiUrl.replace(/\/$/, '')}/products?limit=24`);
    if (!res.ok) return [createSampleProduct()];
    const json = await res.json();
    const list = json?.data?.products || [];
    const valid = list.filter((p) => p && p.slug && p.slug !== 'pl' && p.stock > 0 && p.name);
    if (valid.length > 0) return valid;
  } catch {}
  return [createSampleProduct()];
}

export async function openTestPage(ctx, opts = {}) {
  const persona = getPersona(opts.persona || 'guest', ctx.startupTokens);
  const vp = VIEWPORTS[opts.viewport || 'desktop'] || VIEWPORTS.desktop;
  const context = await ctx.browser.newContext({ viewport: vp });

  await applyContextSeed(context, {
    persona,
    theme: opts.theme !== undefined ? opts.theme : 'dark',
    cartItems: opts.cartItems ?? null,
    rawCartValue: opts.rawCartValue ?? null,
    rawChatValue: opts.rawChatValue ?? null,
    rawThemeValue: opts.rawThemeValue ?? null,
    sessionStorageItems: opts.sessionStorageItems ?? null,
  });

  const api = await setupIntercepts(context, {
    persona,
    ...(opts.intercept || {}),
  });

  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const monitors = attachPageMonitors(page, {
    strictPl: ctx.strictPl,
    autoDismissDialogs: opts.autoDismissDialogs !== false,
  });

  const goto = async (routePath, waitOpts = {}) => {
    const url = `${ctx.baseUrl.replace(/\/$/, '')}${routePath}`;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForLoadState('networkidle', { timeout: waitOpts.networkTimeout || 5000 }).catch(() => {});
    await page.waitForTimeout(waitOpts.settleMs ?? 250);
  };

  const close = async () => {
    try {
      assert(
        (api?.unmockedMutationAttempts?.length || 0) === 0,
        `Unmocked mutation attempt(s): ${(api?.unmockedMutationAttempts || []).map((a) => `${a.method} ${a.path}`).join(', ')}`
      );
      if (!opts.skipMonitorCheck) {
        assertMonitorsClean(monitors);
      }
    } finally {
      await context.close();
    }
  };

  return { context, page, api, monitors, persona, goto, close };
}

export async function findThemeToggle(page) {
  const byAria = page.getByRole('button', { name: /theme|giao diện|chế độ|sáng|tối/i });
  if ((await byAria.count()) > 0) {
    for (let i = 0; i < (await byAria.count()); i++) {
      const candidate = byAria.nth(i);
      if (await candidate.isVisible()) return candidate;
    }
  }
  const byTitle = page.locator('button[title*="giao diện" i], button[title*="sáng" i], button[title*="tối" i], button[aria-label*="theme" i]');
  if ((await byTitle.count()) > 0) {
    for (let i = 0; i < (await byTitle.count()); i++) {
      const candidate = byTitle.nth(i);
      if (await candidate.isVisible()) return candidate;
    }
  }
  return null;
}

export async function getColorInfoAfterHover(page, locator) {
  await locator.scrollIntoViewIfNeeded().catch(() => {});
  await locator.hover();
  await page.waitForTimeout(150);
  return await locator.evaluate((el) => {
    const st = getComputedStyle(el);
    const m = st.color.match(/rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)/i);
    if (!m) return { color: st.color, r: 255, g: 255, b: 255 };
    return { color: st.color, r: Number(m[1]), g: Number(m[2]), b: Number(m[3]) };
  });
}

export async function isColorNearBlack(locator) {
  return await locator.evaluate((el) => {
    const st = getComputedStyle(el);
    const m = st.color.match(/rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)/i);
    if (!m) return false;
    return Number(m[1]) < 20 && Number(m[2]) < 20 && Number(m[3]) < 20;
  });
}

export async function getTapTargetBox(locator) {
  const box = await locator.boundingBox();
  return box;
}
