import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { launchBrowser } from './lib/browser.mjs';
import { acquireStartupTokens } from './lib/auth.mjs';
import { fetchSampleProducts } from './lib/helpers.mjs';
import { captureFullScreenshotMatrix } from './lib/screenshots.mjs';
import { getTier1Tests } from './tiers/tier1-features.mjs';
import { getTier2Tests } from './tiers/tier2-boundaries.mjs';
import { getTier3Tests } from './tiers/tier3-combinations.mjs';
import { getTier4Tests } from './tiers/tier4-scenarios.mjs';
import { getTier5Tests } from './tiers/tier5-adversarial.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const opts = {
    tier: 'all',
    screenshots: false,
    out: null,
    modes: ['light', 'dark'],
    viewports: ['desktop', 'mobile'],
    startServers: false,
    strictPl: false,
    baseUrl: process.env.E2E_BASE_URL || 'http://localhost:3000',
    apiUrl: process.env.E2E_API_URL || 'http://localhost:5000/api',
    filter: null,
  };

  for (const arg of argv) {
    if (arg.startsWith('--tier=')) opts.tier = arg.slice('--tier='.length).toLowerCase();
    else if (arg === '--screenshots') opts.screenshots = true;
    else if (arg.startsWith('--out=')) opts.out = arg.slice('--out='.length);
    else if (arg.startsWith('--modes=')) {
      opts.modes = arg
        .slice('--modes='.length)
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
    } else if (arg.startsWith('--viewports=')) {
      opts.viewports = arg
        .slice('--viewports='.length)
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
    } else if (arg === '--start-servers') opts.startServers = true;
    else if (arg === '--strict-pl') opts.strictPl = true;
    else if (arg.startsWith('--base-url=')) opts.baseUrl = arg.slice('--base-url='.length);
    else if (arg.startsWith('--api-url=')) opts.apiUrl = arg.slice('--api-url='.length);
    else if (arg.startsWith('--filter=')) opts.filter = arg.slice('--filter='.length).toLowerCase();
  }

  if (!opts.out) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    opts.out = path.join(os.tmpdir(), `techgear-e2e-${stamp}`);
  } else {
    opts.out = path.resolve(opts.out);
  }

  return opts;
}

async function isReachable(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(2500) });
    return res.status < 500;
  } catch {
    return false;
  }
}

async function waitForUrl(url, label, timeoutMs = 45000, child = null) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (child && child.exitCode !== null) {
      throw new Error(`${label} exited early with code ${child.exitCode}`);
    }
    if (await isReachable(url)) return true;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Timed out waiting for ${label} at ${url}`);
}

function killProcessTree(child) {
  if (!child || !child.pid) return;
  try {
    if (process.platform === 'win32') {
      execSync(`taskkill /PID ${child.pid} /T /F`, { stdio: 'ignore' });
    } else {
      process.kill(-child.pid, 'SIGTERM');
    }
  } catch {
    try {
      child.kill('SIGKILL');
    } catch {}
  }
}

async function startLocalServers(baseUrl, apiUrl, outDir) {
  const logsDir = path.join(outDir, 'server_logs');
  fs.mkdirSync(logsDir, { recursive: true });
  const spawned = [];
  const buildIdPath = path.join(REPO_ROOT, 'frontend', '.next', 'BUILD_ID');

  const apiHealthUrl = `${apiUrl.replace(/\/$/, '')}/health`;
  const backendAlreadyUp = await isReachable(apiHealthUrl);
  if (!backendAlreadyUp) {
    const distEntry = path.join(REPO_ROOT, 'backend', 'dist', 'index.js');
    if (!fs.existsSync(distEntry)) {
      throw new Error(`Backend build artifact missing at ${distEntry}`);
    }
    const backendLog = fs.createWriteStream(path.join(logsDir, 'backend.log'), { flags: 'a' });
    const backendChild = spawn(process.execPath, [distEntry], {
      cwd: path.join(REPO_ROOT, 'backend'),
      env: { ...process.env, NODE_ENV: 'production' },
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: process.platform !== 'win32',
    });
    backendChild.stdout?.pipe(backendLog);
    backendChild.stderr?.pipe(backendLog);
    spawned.push({ name: 'backend', child: backendChild, log: backendLog });
    await waitForUrl(apiHealthUrl, 'Backend API', 45000, backendChild);
  }

  let frontendState = null;
  const spawnFrontend = async () => {
    for (let attempt = 1; attempt <= 3; attempt++) {
      const startWait = Date.now();
      let stableSince = null;
      let lastBuildId = null;
      while (true) {
        if (Date.now() - startWait > 90000) {
          throw new Error(`Frontend production build missing/unstable (${buildIdPath}). Run npm --prefix frontend run build first.`);
        }
        if (fs.existsSync(buildIdPath)) {
          const id = fs.readFileSync(buildIdPath, 'utf8').trim();
          if (id && id === lastBuildId) {
            if (Date.now() - stableSince >= 1500) break;
          } else if (id) {
            lastBuildId = id;
            stableSince = Date.now();
          }
        } else {
          lastBuildId = null;
          stableSince = null;
        }
        await new Promise((r) => setTimeout(r, 400));
      }

      const activeBuildId = fs.readFileSync(buildIdPath, 'utf8').trim();
      const frontendLog = fs.createWriteStream(path.join(logsDir, 'frontend.log'), { flags: 'a' });
      const frontendChild =
        process.platform === 'win32'
          ? spawn('cmd.exe', ['/c', 'npm --prefix frontend run start'], {
              cwd: REPO_ROOT,
              env: { ...process.env, NODE_ENV: 'production' },
              stdio: ['ignore', 'pipe', 'pipe'],
            })
          : spawn('npm', ['--prefix', 'frontend', 'run', 'start'], {
              cwd: REPO_ROOT,
              env: { ...process.env, NODE_ENV: 'production' },
              stdio: ['ignore', 'pipe', 'pipe'],
              detached: true,
            });
      frontendChild.stdout?.pipe(frontendLog);
      frontendChild.stderr?.pipe(frontendLog);
      const entry = { name: 'frontend', child: frontendChild, log: frontendLog, buildId: activeBuildId };
      spawned.push(entry);
      try {
        await waitForUrl(baseUrl, 'Frontend Next.js server', 60000, frontendChild);
        await new Promise((r) => setTimeout(r, 800));
        frontendState = entry;
        return;
      } catch (err) {
        killProcessTree(frontendChild);
        try {
          frontendLog.end();
        } catch {}
        if (attempt === 3) throw err;
        console.log(`[E2E] Frontend server attempt ${attempt} interrupted (likely concurrent build); retrying...`);
      }
    }
  };

  const frontendAlreadyUp = await isReachable(baseUrl);
  if (!frontendAlreadyUp) {
    await spawnFrontend();
  }

  const ensureFrontendFresh = async () => {
    if (!frontendState) return false;
    const currentBuildId = fs.existsSync(buildIdPath) ? fs.readFileSync(buildIdPath, 'utf8').trim() : null;
    if (currentBuildId && currentBuildId === frontendState.buildId) {
      return false;
    }
    console.log('[E2E] Detected concurrent frontend build; waiting for build & restarting Next.js server...');
    killProcessTree(frontendState.child);
    try {
      frontendState.log.end();
    } catch {}
    const waitDeadStart = Date.now();
    while (Date.now() - waitDeadStart < 10000 && (await isReachable(baseUrl))) {
      await new Promise((r) => setTimeout(r, 300));
    }
    await spawnFrontend();
    return true;
  };

  const cleanup = () => {
    for (const s of spawned) {
      killProcessTree(s.child);
      try {
        s.log.end();
      } catch {}
    }
  };

  return { cleanup, ensureFrontendFresh };
}

function buildMarkdownSummary(report) {
  const lines = [];
  lines.push(`# TechGear Pro E2E Verification Summary`);
  lines.push(`- Timestamp: ${report.finishedAt}`);
  lines.push(`- Base URL: ${report.baseUrl}`);
  lines.push(`- API URL: ${report.apiUrl}`);
  lines.push(`- Playwright: ${report.playwrightResolvedFrom}`);
  lines.push(`- Browser: ${report.executablePath}`);
  lines.push(`- Total: **${report.totals.passed} PASSED / ${report.totals.failed} FAILED / ${report.totals.total} TOTAL** (${report.durationMs}ms)`);
  lines.push('');
  lines.push(`## Per-Tier Summary`);
  lines.push(`| Tier | Passed | Failed | Total |`);
  lines.push(`|---|---:|---:|---:|`);
  for (const [tierKey, stat] of Object.entries(report.tiers)) {
    lines.push(`| ${tierKey} | ${stat.passed} | ${stat.failed} | ${stat.total} |`);
  }
  lines.push('');
  const failedList = report.results.filter((r) => r.status === 'FAILED');
  if (failedList.length > 0) {
    lines.push(`## Failed Checks (${failedList.length})`);
    for (const f of failedList) {
      lines.push(`- **${f.id}** (${f.tier} / ${f.feature}) — ${f.name}: \`${f.error}\``);
    }
  } else {
    lines.push(`## All Checks Passed!`);
  }
  return lines.join('\n') + '\n';
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  fs.mkdirSync(opts.out, { recursive: true });

  const startedAt = Date.now();
  let cleanupServers = null;
  let ensureFrontendFresh = async () => false;

  const handleSignal = () => {
    if (cleanupServers) cleanupServers();
    process.exit(1);
  };
  process.on('SIGINT', handleSignal);
  process.on('SIGTERM', handleSignal);

  let browserCtx = null;

  try {
    if (opts.startServers) {
      console.log('[E2E] Checking/starting backend and frontend production servers...');
      const srv = await startLocalServers(opts.baseUrl, opts.apiUrl, opts.out);
      cleanupServers = srv.cleanup;
      ensureFrontendFresh = srv.ensureFrontendFresh;
    } else {
      const apiOk = await isReachable(`${opts.apiUrl.replace(/\/$/, '')}/health`);
      const feOk = await isReachable(opts.baseUrl);
      if (!apiOk || !feOk) {
        throw new Error(
          `Servers unreachable (backend=${apiOk}, frontend=${feOk}). Start servers first or pass --start-servers.`
        );
      }
    }

    console.log('[E2E] Launching browser & acquiring startup auth tokens...');
    browserCtx = await launchBrowser({ headless: true });
    const startupTokens = await acquireStartupTokens(opts.apiUrl);
    const sampleProducts = await fetchSampleProducts(opts.apiUrl);

    console.log(`[E2E] Playwright: ${browserCtx.resolvedFrom}`);
    console.log(`[E2E] Executable: ${browserCtx.executablePath}`);
    console.log(`[E2E] Tokens real: superadmin=${startupTokens.superadmin.real}, customer=${startupTokens.customer.real}`);
    console.log(`[E2E] Sample product: ${sampleProducts[0]?.slug}`);

    const ctx = {
      browser: browserCtx.browser,
      playwright: browserCtx.playwright,
      baseUrl: opts.baseUrl,
      apiUrl: opts.apiUrl,
      outDir: opts.out,
      modes: opts.modes,
      viewports: opts.viewports,
      strictPl: opts.strictPl,
      captureScreenshots: opts.screenshots || opts.tier === '4' || opts.tier === 'all',
      startupTokens,
      sampleProducts,
    };

    const tierSets = [];
    if (opts.tier === '1' || opts.tier === 'all') tierSets.push({ tier: 'Tier 1', tests: getTier1Tests() });
    if (opts.tier === '2' || opts.tier === 'all') tierSets.push({ tier: 'Tier 2', tests: getTier2Tests() });
    if (opts.tier === '3' || opts.tier === 'all') tierSets.push({ tier: 'Tier 3', tests: getTier3Tests() });
    if (opts.tier === '4' || opts.tier === 'all') tierSets.push({ tier: 'Tier 4', tests: getTier4Tests() });
    if (opts.tier === '5' || opts.tier === 'all') tierSets.push({ tier: 'Tier 5', tests: getTier5Tests() });

    const allResults = [];
    const tierStats = {};
    let testsSinceBrowserLaunch = 0;

    const ensureBrowserAlive = async (forceRecycle = false) => {
      const connected = Boolean(browserCtx?.browser && browserCtx.browser.isConnected());
      if (connected && !forceRecycle) return false;
      if (browserCtx?.browser) {
        await browserCtx.browser.close().catch(() => {});
      }
      browserCtx = await launchBrowser({ headless: true });
      ctx.browser = browserCtx.browser;
      testsSinceBrowserLaunch = 0;
      return true;
    };

    for (const group of tierSets) {
      let tests = group.tests;
      if (opts.filter) {
        tests = tests.filter((t) => t.id.toLowerCase().includes(opts.filter) || t.name.toLowerCase().includes(opts.filter));
      }
      tierStats[group.tier] = { passed: 0, failed: 0, total: tests.length };
      console.log(`\n=== Running ${group.tier} (${tests.length} checks) ===`);

      for (const tc of tests) {
        await ensureFrontendFresh();
        if (testsSinceBrowserLaunch >= 45 || tc.id === 'T4-09' || tc.id === 'T4-10') {
          await ensureBrowserAlive(true);
        } else {
          await ensureBrowserAlive(false);
        }
        testsSinceBrowserLaunch++;

        const t0 = Date.now();
        try {
          await tc.run(ctx);
          const ms = Date.now() - t0;
          tierStats[group.tier].passed++;
          allResults.push({
            id: tc.id,
            tier: group.tier,
            feature: tc.feature,
            name: tc.name,
            status: 'PASSED',
            durationMs: ms,
            error: null,
          });
          console.log(`  [PASS] ${tc.id} (${ms}ms) - ${tc.name}`);
        } catch (err) {
          const restartedFe = await ensureFrontendFresh();
          const browserDied = !ctx.browser?.isConnected() || String(err?.message || '').includes('browser has been closed');
          const restartedBrowser = browserDied ? await ensureBrowserAlive(true) : false;
          if (restartedFe || restartedBrowser) {
            const tRetry = Date.now();
            try {
              await tc.run(ctx);
              const ms = Date.now() - tRetry;
              tierStats[group.tier].passed++;
              allResults.push({
                id: tc.id,
                tier: group.tier,
                feature: tc.feature,
                name: tc.name,
                status: 'PASSED',
                durationMs: ms,
                error: null,
              });
              console.log(`  [PASS] ${tc.id} (${ms}ms, retried after recovery) - ${tc.name}`);
              continue;
            } catch (retryErr) {
              err = retryErr;
            }
          }
          const ms = Date.now() - t0;
          const msg = (err?.message || String(err)).split('\n').slice(0, 3).join(' | ');
          tierStats[group.tier].failed++;
          allResults.push({
            id: tc.id,
            tier: group.tier,
            feature: tc.feature,
            name: tc.name,
            status: 'FAILED',
            durationMs: ms,
            error: msg,
          });
          console.log(`  [FAIL] ${tc.id} (${ms}ms) - ${tc.name}\n         -> ${msg}`);
        }
      }
    }

    // If --screenshots was requested alongside tier 1/2/3 without tier 4, capture screenshots explicitly
    if (opts.screenshots && opts.tier !== '4' && opts.tier !== 'all') {
      console.log('\n=== Capturing Full Screenshot Matrix (--screenshots) ===');
      await captureFullScreenshotMatrix(ctx);
    }

    const totalPassed = allResults.filter((r) => r.status === 'PASSED').length;
    const totalFailed = allResults.filter((r) => r.status === 'FAILED').length;

    const report = {
      startedAt: new Date(startedAt).toISOString(),
      finishedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
      baseUrl: opts.baseUrl,
      apiUrl: opts.apiUrl,
      outDir: opts.out,
      playwrightResolvedFrom: browserCtx.resolvedFrom,
      executablePath: browserCtx.executablePath,
      modes: opts.modes,
      viewports: opts.viewports,
      tiers: tierStats,
      totals: {
        passed: totalPassed,
        failed: totalFailed,
        total: allResults.length,
      },
      results: allResults,
    };

    const reportPath = path.join(opts.out, 'report.json');
    const summaryPath = path.join(opts.out, 'summary.md');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8');
    fs.writeFileSync(summaryPath, buildMarkdownSummary(report), 'utf8');

    console.log('\n========================================');
    for (const [tierKey, st] of Object.entries(tierStats)) {
      console.log(`${tierKey}: ${st.passed} PASSED / ${st.failed} FAILED / ${st.total} TOTAL`);
    }
    console.log(`OVERALL: ${totalPassed} PASSED / ${totalFailed} FAILED / ${allResults.length} TOTAL`);
    console.log(`Report JSON: ${reportPath}`);
    console.log(`Summary MD : ${summaryPath}`);
    console.log('========================================\n');

    process.exitCode = totalFailed === 0 ? 0 : 1;
  } finally {
    if (browserCtx?.browser) {
      await browserCtx.browser.close().catch(() => {});
    }
    if (cleanupServers) {
      cleanupServers();
    }
  }
}

main().catch((err) => {
  console.error('[E2E FATAL]', err);
  process.exit(1);
});
