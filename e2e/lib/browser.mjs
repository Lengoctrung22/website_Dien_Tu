import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');

export const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 375, height: 812 },
};

function isDir(p) {
  try {
    return Boolean(p && fs.existsSync(p) && fs.statSync(p).isDirectory());
  } catch {
    return false;
  }
}

function isFile(p) {
  try {
    return Boolean(p && fs.existsSync(p) && fs.statSync(p).isFile());
  } catch {
    return false;
  }
}

function getGlobalNodeModules() {
  try {
    const out = execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return out || null;
  } catch {
    return null;
  }
}

function findNpxPlaywrightCandidates() {
  const candidates = [];
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const npxDirs = [
    path.join(localAppData, 'npm-cache', '_npx'),
    path.join(os.homedir(), '.npm', '_npx'),
  ];

  for (const npxDir of npxDirs) {
    if (!isDir(npxDir)) continue;
    let entries = [];
    try {
      entries = fs.readdirSync(npxDir, { withFileTypes: true });
    } catch {
      continue;
    }
    const sorted = entries
      .filter((e) => e.isDirectory())
      .map((e) => {
        const full = path.join(npxDir, e.name);
        let mtimeMs = 0;
        try {
          mtimeMs = fs.statSync(full).mtimeMs;
        } catch {}
        return { full, mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);

    for (const item of sorted) {
      for (const pkg of ['playwright', 'playwright-core']) {
        const pkgDir = path.join(item.full, 'node_modules', pkg);
        if (isDir(pkgDir)) candidates.push(pkgDir);
      }
    }
  }
  return candidates;
}

export async function loadPlaywright() {
  const candidates = [];

  if (process.env.E2E_PLAYWRIGHT_PATH) {
    candidates.push(process.env.E2E_PLAYWRIGHT_PATH);
  }

  for (const pkg of ['playwright', 'playwright-core']) {
    candidates.push(path.join(REPO_ROOT, 'e2e', 'node_modules', pkg));
    candidates.push(path.join(REPO_ROOT, 'frontend', 'node_modules', pkg));
    candidates.push(path.join(REPO_ROOT, 'node_modules', pkg));
  }

  const globalRoot = getGlobalNodeModules();
  if (globalRoot) {
    candidates.push(path.join(globalRoot, 'playwright'));
    candidates.push(path.join(globalRoot, 'playwright-core'));
  }

  candidates.push(...findNpxPlaywrightCandidates());

  const require = createRequire(import.meta.url);
  const tried = [];

  for (const candidate of candidates) {
    if (!candidate) continue;
    tried.push(candidate);
    if (!fs.existsSync(candidate)) continue;
    try {
      const mod = require(candidate);
      if (mod && mod.chromium) {
        return { playwright: mod, resolvedFrom: candidate };
      }
    } catch {
      try {
        const pkgJsonPath = path.join(candidate, 'package.json');
        const entry = isFile(pkgJsonPath)
          ? JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8')).main || 'index.js'
          : 'index.js';
        const mod = await import(pathToFileURL(path.join(candidate, entry)).href);
        if (mod && mod.chromium) {
          return { playwright: mod, resolvedFrom: candidate };
        }
      } catch {
        // continue trying next candidate
      }
    }
  }

  // Final bare specifier fallback
  for (const bare of ['playwright', 'playwright-core']) {
    try {
      const mod = require(bare);
      if (mod && mod.chromium) {
        return { playwright: mod, resolvedFrom: bare };
      }
    } catch {}
  }

  throw new Error(
    `Could not locate Playwright or playwright-core. Tried:\n- ${tried.join('\n- ')}\n` +
      `Set E2E_PLAYWRIGHT_PATH or install playwright in e2e/.`
  );
}

export function resolveBrowserExecutable(playwright) {
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) {
    const envPath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
    if (isFile(envPath)) return envPath;
  }

  try {
    if (typeof playwright?.chromium?.executablePath === 'function') {
      const defPath = playwright.chromium.executablePath();
      if (isFile(defPath)) return defPath;
    }
  } catch {}

  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const msPlaywrightDirs = [
    path.join(localAppData, 'ms-playwright'),
    path.join(os.homedir(), '.cache', 'ms-playwright'),
  ];

  for (const dir of msPlaywrightDirs) {
    if (!isDir(dir)) continue;
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    const chromiumDirs = entries
      .filter((e) => e.isDirectory() && e.name.startsWith('chromium-'))
      .sort((a, b) => {
        const na = parseInt(a.name.replace(/\D+/g, ''), 10) || 0;
        const nb = parseInt(b.name.replace(/\D+/g, ''), 10) || 0;
        return nb - na;
      });

    for (const cdir of chromiumDirs) {
      const subpaths = [
        path.join(dir, cdir.name, 'chrome-win', 'chrome.exe'),
        path.join(dir, cdir.name, 'chrome-win64', 'chrome.exe'),
        path.join(dir, cdir.name, 'chrome-linux', 'chrome'),
      ];
      for (const sp of subpaths) {
        if (isFile(sp)) return sp;
      }
    }
  }

  const systemBrowsers = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ];

  for (const sb of systemBrowsers) {
    if (isFile(sb)) return sb;
  }

  return undefined;
}

export async function launchBrowser(options = {}) {
  const { playwright, resolvedFrom } = await loadPlaywright();
  const executablePath = options.executablePath || resolveBrowserExecutable(playwright);

  const launchOpts = {
    headless: options.headless !== undefined ? options.headless : true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  };
  if (executablePath) {
    launchOpts.executablePath = executablePath;
  }

  const browser = await playwright.chromium.launch(launchOpts);
  return {
    browser,
    playwright,
    resolvedFrom,
    executablePath: executablePath || 'playwright-default',
  };
}
