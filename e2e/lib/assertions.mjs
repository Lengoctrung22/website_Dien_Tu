export function isKnownPlSeedAsset(url) {
  if (!url) return false;
  try {
    const decoded = decodeURIComponent(url);
    return decoded.includes('/_next/image') && decoded.includes('/uploads/screenshot_2026-09-16_');
  } catch {
    return url.includes('/_next/image') && url.includes('screenshot_2026-09-16_');
  }
}

export function attachPageMonitors(page, options = {}) {
  const strictPl = Boolean(options.strictPl);
  const autoDismissDialogs = options.autoDismissDialogs !== false;

  const monitors = {
    pageErrors: [],
    consoleErrors: [],
    httpErrors: [],
    knownSeedWarnings: [],
    dialogs: [],
  };

  page.on('pageerror', (err) => {
    monitors.pageErrors.push(err?.message || String(err));
  });

  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    const locUrl = msg.location()?.url || '';
    if (!strictPl && (isKnownPlSeedAsset(locUrl) || isKnownPlSeedAsset(text))) {
      monitors.knownSeedWarnings.push({ source: 'console', text, url: locUrl });
      return;
    }
    // Ignore third-party Google GSI / external CDN network blocks in headless offline/sandbox runs
    if (locUrl.includes('accounts.google.com') || text.includes('accounts.google.com')) {
      return;
    }
    monitors.consoleErrors.push({ text, url: locUrl });
  });

  page.on('response', (res) => {
    const status = res.status();
    if (status < 400) return;
    const url = res.url();
    if (!strictPl && status === 400 && isKnownPlSeedAsset(url)) {
      monitors.knownSeedWarnings.push({ source: 'network', status, url });
      return;
    }
    // Only track same-origin / app / API errors (ignore external third-party CDNs unless local)
    const isLocal = url.startsWith('http://localhost:') || url.startsWith('http://127.0.0.1:');
    if (!isLocal) return;
    monitors.httpErrors.push({ status, url });
  });

  page.on('dialog', async (dialog) => {
    monitors.dialogs.push({
      type: dialog.type(),
      message: dialog.message(),
    });
    if (autoDismissDialogs) {
      try {
        await dialog.dismiss();
      } catch {}
    }
  });

  return monitors;
}

export async function measurePageMetrics(page, expectedMode = null) {
  return await page.evaluate((modeArg) => {
    function parseRgba(str) {
      if (!str || str === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
      const m = str.match(/rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/i);
      if (!m) return { r: 0, g: 0, b: 0, a: 0 };
      return {
        r: Number(m[1]),
        g: Number(m[2]),
        b: Number(m[3]),
        a: m[4] !== undefined ? Number(m[4]) : 1,
      };
    }

    function compositeOver(fg, bg) {
      const a = fg.a;
      return {
        r: Math.round(fg.r * a + bg.r * (1 - a)),
        g: Math.round(fg.g * a + bg.g * (1 - a)),
        b: Math.round(fg.b * a + bg.b * (1 - a)),
        a: 1,
      };
    }

    function luminance({ r, g, b }) {
      const toLin = (c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
    }

    function getEffectiveBg(el) {
      const elRect = el.getBoundingClientRect();
      const chain = [];
      let cur = el;
      while (cur && cur.nodeType === 1) {
        chain.push(cur);
        cur = cur.parentElement;
      }
      // Browser default canvas is white (#ffffff)
      let bg = { r: 255, g: 255, b: 255, a: 1 };
      for (let i = chain.length - 1; i >= 0; i--) {
        const node = chain[i];
        const st = getComputedStyle(node);
        const c = parseRgba(st.backgroundColor);
        if (c.a > 0) {
          bg = compositeOver(c, bg);
        }
        // Account for dark photo scrims / hero overlays only when an actual dark overlay/gradient child covers `el`
        const nodeCls = typeof node.className === 'string' ? node.className : '';
        if (/relative|card|group/i.test(nodeCls)) {
          const hasDarkScrim = Array.from(node.children).some((ch) => {
            if (ch === el || ch.contains(el)) return false;
            const chSt = getComputedStyle(ch);
            if (chSt.display === 'none' || chSt.visibility === 'hidden' || Number(chSt.opacity) === 0) return false;
            if (chSt.position !== 'absolute' && chSt.position !== 'fixed') return false;
            const chRect = ch.getBoundingClientRect();
            if (chRect.width <= 0 || chRect.height <= 0) return false;
            const xo = Math.max(0, Math.min(chRect.right, elRect.right) - Math.max(chRect.left, elRect.left));
            const yo = Math.max(0, Math.min(chRect.bottom, elRect.bottom) - Math.max(chRect.top, elRect.top));
            const elArea = Math.max(1, elRect.width * elRect.height);
            if ((xo * yo) / elArea < 0.4) return false;

            const chBgImg = chSt.backgroundImage || '';
            const hasDarkGradient =
              chBgImg.includes('gradient') &&
              /rgba?\(\s*(?:[0-4]?\d)\s*[,\s]\s*(?:[0-4]?\d)\s*[,\s]\s*(?:[0-5]?\d)/i.test(chBgImg);
            const chBg = parseRgba(chSt.backgroundColor);
            const hasDarkFill = chBg.a >= 0.35 && chBg.r <= 45 && chBg.g <= 45 && chBg.b <= 55;
            return hasDarkGradient || hasDarkFill;
          });
          if (hasDarkScrim) {
            bg = { r: 15, g: 23, b: 42, a: 1 };
          }
        }
      }
      return bg;
    }

    const docEl = document.documentElement;
    const scrollWidth = docEl.scrollWidth;
    const clientWidth = docEl.clientWidth;
    const horizontalOverflow = scrollWidth > clientWidth;
    const htmlHasDark = docEl.classList.contains('dark');

    const bodyStyle = getComputedStyle(document.body);
    const bodyBgRaw = bodyStyle.backgroundColor;
    const htmlBgRaw = getComputedStyle(docEl).backgroundColor;

    // Effective canvas color: body composited over html over browser white
    let canvasBg = { r: 255, g: 255, b: 255, a: 1 };
    const htmlBgParsed = parseRgba(htmlBgRaw);
    if (htmlBgParsed.a > 0) canvasBg = compositeOver(htmlBgParsed, canvasBg);
    const bodyBgParsed = parseRgba(bodyBgRaw);
    if (bodyBgParsed.a > 0) canvasBg = compositeOver(bodyBgParsed, canvasBg);

    const canvasLuminance = luminance(canvasBg);

    let blackTextOnDarkCount = 0;
    const blackTextSamples = [];
    let whiteOnWhiteHeadings = 0;
    const whiteOnWhiteSamples = [];

    const textEls = document.querySelectorAll('h1, h2, h3, h4, p, span, a, button, label, td, th, li, svg');
    for (const el of textEls) {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      const st = getComputedStyle(el);
      if (st.visibility === 'hidden' || Number(st.opacity) === 0) continue;

      const isSvg = el.tagName.toLowerCase() === 'svg';
      const hasDirectText =
        !isSvg &&
        Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent && n.textContent.trim().length > 0);

      if (!isSvg && !hasDirectText) continue;

      const fg = parseRgba(st.color);
      if (fg.a < 0.2) continue;
      const fgLum = luminance(fg);
      const effBg = getEffectiveBg(el);
      const bgLum = luminance(effBg);

      if (fgLum < 0.04 && bgLum < 0.12) {
        blackTextOnDarkCount++;
        if (blackTextSamples.length < 5) {
          blackTextSamples.push({
            tag: el.tagName.toLowerCase(),
            text: (el.textContent || '').trim().slice(0, 40),
            color: st.color,
            bg: `rgb(${effBg.r}, ${effBg.g}, ${effBg.b})`,
          });
        }
      }

      if (/^h[1-3]$/i.test(el.tagName) && fgLum > 0.78 && bgLum > 0.78) {
        whiteOnWhiteHeadings++;
        if (whiteOnWhiteSamples.length < 5) {
          whiteOnWhiteSamples.push({
            tag: el.tagName.toLowerCase(),
            text: (el.textContent || '').trim().slice(0, 40),
            color: st.color,
            bg: `rgb(${effBg.r}, ${effBg.g}, ${effBg.b})`,
          });
        }
      }
    }

    // Anti-"Too AI" & leaked dev artifact scan
    const bodyText = document.body?.innerText || '';
    const prohibitedPatterns = [
      { key: 'TELEMETRY', re: /\bTELEMETRY\b/i },
      { key: 'HARDWARE TAXONOMY', re: /\bHARDWARE TAXONOMY\b/i },
      { key: 'LIVE HARDWARE FEED', re: /\bLIVE HARDWARE FEED\b/i },
      { key: 'Hardware Inspection Bar', re: /Hardware Inspection Bar/i },
      { key: 'SYS: ONLINE', re: /SYS:\s*ONLINE/i },
      { key: 'TLS 1.3 SECURED', re: /TLS 1\.3 SECURED/i },
      { key: 'CRITICAL TELEMETRY', re: /CRITICAL TELEMETRY/i },
      { key: 'GOOGLE_OAUTH_SETUP', re: /GOOGLE_OAUTH_SETUP/i },
      { key: 'QUÝ QUÝ', re: /QUÝ QUÝ/i },
      { key: 'literal (`all`)', re: /\(`all`\)/ },
      { key: 'literal `inventory`', re: /`inventory`/ },
      { key: 'literal `orders`', re: /`orders`/ },
      { key: 'ERROR BOUNDARY', re: /ERROR BOUNDARY/i },
      { key: 'AUTHENTIC //', re: /AUTHENTIC\s*\/\//i },
      { key: 'LOGISTICS //', re: /LOGISTICS\s*\/\//i },
      { key: '// Shipping Address', re: /\/\/\s*Shipping Address/i },
      { key: '// Payment Channel', re: /\/\/\s*Payment Channel/i },
    ];

    const aiCopyMatches = [];
    for (const { key, re } of prohibitedPatterns) {
      if (re.test(bodyText)) aiCopyMatches.push(key);
    }

    const footerEl = document.querySelector('footer');
    let footerMomoPresent = false;
    let footerDeadLinks = 0;
    if (footerEl) {
      if (/\bmomo\b/i.test(footerEl.innerText || '')) {
        footerMomoPresent = true;
      }
      footerDeadLinks = footerEl.querySelectorAll('a[href="#"]').length;
    }

    // Non-code UI font-family misuse check (nav links, headings, form inputs/selects/labels)
    let monoMisuseCount = 0;
    const monoMisuseSamples = [];
    const uiTextEls = document.querySelectorAll('nav a, h1, h2, form input, form select, form label');
    for (const el of uiTextEls) {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      const st = getComputedStyle(el);
      if (st.visibility === 'hidden') continue;
      const ff = (st.fontFamily || '').toLowerCase();
      if (
        ff.includes('monospace') ||
        ff.includes('jetbrains mono') ||
        ff.includes('fira code') ||
        ff.includes('courier')
      ) {
        monoMisuseCount++;
        if (monoMisuseSamples.length < 5) {
          monoMisuseSamples.push({
            tag: el.tagName.toLowerCase(),
            text: (el.textContent || el.getAttribute('placeholder') || '').trim().slice(0, 30),
            fontFamily: st.fontFamily,
          });
        }
      }
    }

    // Check decorative bounce/ping animations
    let decorativePingBounceCount = 0;
    const allEls = document.querySelectorAll('*');
    for (const el of allEls) {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      const st = getComputedStyle(el);
      const anim = (st.animationName || '').toLowerCase();
      if (anim.includes('bounce') || anim.includes('ping')) {
        decorativePingBounceCount++;
      }
    }

    const canvasOk =
      modeArg === 'dark'
        ? canvasBg.r < 40 && canvasBg.g < 40 && canvasBg.b < 40
        : modeArg === 'light'
        ? canvasBg.r > 220 && canvasBg.g > 220 && canvasBg.b > 220
        : true;

    return {
      url: window.location.pathname + window.location.search,
      expectedMode: modeArg,
      htmlHasDark,
      scrollWidth,
      clientWidth,
      horizontalOverflow,
      bodyBgRaw,
      canvasBg: `rgb(${canvasBg.r}, ${canvasBg.g}, ${canvasBg.b})`,
      canvasLuminance,
      canvasOk,
      blackTextOnDarkCount,
      blackTextSamples,
      whiteOnWhiteHeadings,
      whiteOnWhiteSamples,
      aiCopyMatches,
      footerMomoPresent,
      footerDeadLinks,
      monoMisuseCount,
      monoMisuseSamples,
      decorativePingBounceCount,
    };
  }, expectedMode);
}

export async function measureElementContrast(locator) {
  await locator.waitFor({ state: 'visible', timeout: 8000 });
  return await locator.evaluate((el) => {
    function parseRgba(str) {
      if (!str || str === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
      const m = str.match(/rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/i);
      if (!m) return { r: 0, g: 0, b: 0, a: 0 };
      return {
        r: Number(m[1]),
        g: Number(m[2]),
        b: Number(m[3]),
        a: m[4] !== undefined ? Number(m[4]) : 1,
      };
    }

    function compositeOver(fg, bg) {
      const a = fg.a;
      return {
        r: Math.round(fg.r * a + bg.r * (1 - a)),
        g: Math.round(fg.g * a + bg.g * (1 - a)),
        b: Math.round(fg.b * a + bg.b * (1 - a)),
        a: 1,
      };
    }

    function luminance({ r, g, b }) {
      const toLin = (c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
    }

    const chain = [];
    let cur = el;
    while (cur && cur.nodeType === 1) {
      chain.push(cur);
      cur = cur.parentElement;
    }
    let effBg = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = chain.length - 1; i >= 0; i--) {
      const c = parseRgba(getComputedStyle(chain[i]).backgroundColor);
      if (c.a > 0) effBg = compositeOver(c, effBg);
    }

    const st = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    const rawFg = parseRgba(st.color);
    const effFg = rawFg.a < 1 ? compositeOver(rawFg, effBg) : rawFg;
    const fgLum = luminance(effFg);
    const bgLum = luminance(effBg);
    const ratio = (Math.max(fgLum, bgLum) + 0.05) / (Math.min(fgLum, bgLum) + 0.05);

    return {
      visible: rect.width > 0 && rect.height > 0 && st.visibility !== 'hidden' && Number(st.opacity) > 0,
      ratio: Number(ratio.toFixed(2)),
      fg: st.color,
      bg: `rgb(${effBg.r}, ${effBg.g}, ${effBg.b})`,
      text: (el.textContent || '').trim(),
    };
  });
}

export async function checkBoxesOverlap(locatorA, locatorB) {
  const boxA = await locatorA.boundingBox();
  const boxB = await locatorB.boundingBox();
  if (!boxA || !boxB) {
    return { overlaps: false, boxA, boxB, intersectionArea: 0 };
  }
  const xOverlap = Math.max(0, Math.min(boxA.x + boxA.width, boxB.x + boxB.width) - Math.max(boxA.x, boxB.x));
  const yOverlap = Math.max(0, Math.min(boxA.y + boxA.height, boxB.y + boxB.height) - Math.max(boxA.y, boxB.y));
  const intersectionArea = xOverlap * yOverlap;
  return {
    overlaps: intersectionArea > 4,
    boxA,
    boxB,
    intersectionArea,
  };
}

export async function checkFixedOverlayCoversControls(page) {
  return await page.evaluate(() => {
    const fixedContainers = Array.from(document.querySelectorAll('div, aside, section')).filter((el) => {
      const st = getComputedStyle(el);
      if (st.position !== 'fixed' || st.visibility === 'hidden' || Number(st.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && !el.closest('header');
    });

    const mainControls = Array.from(document.querySelectorAll('main input, main select, main button, main a')).filter((el) => {
      const st = getComputedStyle(el);
      if (st.visibility === 'hidden' || Number(st.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 10 && r.height > 10 && r.top >= 0 && r.bottom <= window.innerHeight;
    });

    const collisions = [];
    for (const fixedEl of fixedContainers) {
      // Only consider visible floating tooltip/dialog/banner children (exclude closed compact circular launcher button <= 64px)
      const visibleFloaters = [fixedEl, ...fixedEl.querySelectorAll('*')].filter((node) => {
        const st = getComputedStyle(node);
        if (st.visibility === 'hidden' || Number(st.opacity) === 0 || st.pointerEvents === 'none') return false;
        const r = node.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return false;
        if (
          node.getAttribute('aria-modal') === 'true' ||
          node.closest('[aria-modal="true"]') !== null ||
          (r.width >= window.innerWidth * 0.9 && r.height >= window.innerHeight * 0.9)
        ) {
          return false;
        }
        const isClosedLauncherBtn =
          node.tagName === 'BUTTON' &&
          node.getAttribute('aria-haspopup') === 'dialog' &&
          node.getAttribute('aria-expanded') === 'false' &&
          r.width <= 64 &&
          r.height <= 64;
        if (isClosedLauncherBtn) return false;
        const bg = st.backgroundColor;
        const hasBg = bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent';
        const isDialogOrInteractive = node.getAttribute('role') === 'dialog' || (node.tagName === 'BUTTON' && !isClosedLauncherBtn);
        return hasBg || isDialogOrInteractive;
      });

      for (const floater of visibleFloaters) {
        const fr = floater.getBoundingClientRect();
        for (const ctrl of mainControls) {
          if (fixedEl.contains(ctrl)) continue;
          const cr = ctrl.getBoundingClientRect();
          const xo = Math.max(0, Math.min(fr.right, cr.right) - Math.max(fr.left, cr.left));
          const yo = Math.max(0, Math.min(fr.bottom, cr.bottom) - Math.max(fr.top, cr.top));
          if (xo * yo > 25) {
            collisions.push({
              floaterText: (floater.textContent || '').trim().slice(0, 50),
              ctrlText: (ctrl.textContent || ctrl.getAttribute('placeholder') || ctrl.tagName).trim().slice(0, 40),
              area: Math.round(xo * yo),
            });
          }
        }
      }
    }

    return collisions;
  });
}

export function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

export function assertMonitorsClean(monitors, options = {}) {
  if (monitors.pageErrors.length > 0) {
    throw new Error(`Uncaught pageerror(s): ${monitors.pageErrors.join(' | ')}`);
  }
  if (!options.allowConsoleErrors && monitors.consoleErrors.length > 0) {
    throw new Error(`Console error(s): ${monitors.consoleErrors.map((e) => e.text).join(' | ')}`);
  }
  if (!options.allowHttpErrors && monitors.httpErrors.length > 0) {
    throw new Error(`HTTP >=400 error(s): ${monitors.httpErrors.map((e) => `${e.status} ${e.url}`).join(' | ')}`);
  }
}
