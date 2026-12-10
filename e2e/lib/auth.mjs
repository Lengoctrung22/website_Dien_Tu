const STORAGE_KEY = 'techgear_auth_storage';
const THEME_KEY = 'techgear_theme';
const CART_KEY = 'techgear_cart_storage';
const CHAT_KEY = 'techgear_chat_history';

async function tryLogin(apiUrl, email, password) {
  try {
    const res = await fetch(`${apiUrl.replace(/\/$/, '')}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (json?.success && json?.data?.token && json?.data?.user) {
      return {
        user: json.data.user,
        token: json.data.token,
        real: true,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function acquireStartupTokens(apiUrl) {
  const adminSession = await tryLogin(apiUrl, 'admin@techgear.vn', 'admin123');
  const customerSession = await tryLogin(apiUrl, 'test.buyer@techgear.vn', '123456');

  return {
    superadmin: adminSession || {
      user: {
        id: 'e2e-superadmin-id',
        fullName: 'Super Admin E2E',
        email: 'admin@techgear.vn',
        phone: '0901000001',
        role: 'admin',
        permissions: ['all'],
      },
      token: 'e2e-synthetic-superadmin-jwt',
      real: false,
    },
    customer: customerSession || {
      user: {
        id: 'e2e-customer-id',
        fullName: 'Auto Tester',
        email: 'test.buyer@techgear.vn',
        phone: '0999999999',
        role: 'customer',
        permissions: [],
      },
      token: 'e2e-synthetic-customer-jwt',
      real: false,
    },
  };
}

export function getPersona(roleKey, startupTokens) {
  if (!roleKey || roleKey === 'guest') {
    return { key: 'guest', user: null, token: null, real: true };
  }
  if (roleKey === 'superadmin' || roleKey === 'admin') {
    return { key: 'superadmin', ...startupTokens.superadmin };
  }
  if (roleKey === 'customer') {
    return { key: 'customer', ...startupTokens.customer };
  }
  if (roleKey === 'warehouse') {
    return {
      key: 'warehouse',
      user: {
        id: 'e2e-warehouse-id',
        fullName: 'Nhân viên Kho E2E',
        email: 'warehouse@techgear.vn',
        phone: '0902000002',
        role: 'warehouse',
        permissions: ['inventory'],
      },
      token: 'e2e-synthetic-warehouse-jwt',
      real: false,
    };
  }
  if (roleKey === 'orders') {
    return {
      key: 'orders',
      user: {
        id: 'e2e-orders-id',
        fullName: 'Nhân viên Đơn Hàng E2E',
        email: 'orders@techgear.vn',
        phone: '0903000003',
        role: 'orders',
        permissions: ['orders'],
      },
      token: 'e2e-synthetic-orders-jwt',
      real: false,
    };
  }
  if (roleKey === 'staff_general') {
    return {
      key: 'staff_general',
      user: {
        id: 'e2e-staff-general-id',
        fullName: 'Nhân viên Tổng hợp E2E',
        email: 'staff.general@techgear.vn',
        phone: '0904000004',
        role: 'staff',
        permissions: ['inventory', 'orders'],
      },
      token: 'e2e-synthetic-staff-general-jwt',
      real: false,
    };
  }
  throw new Error(`Unknown E2E persona: ${roleKey}`);
}

/**
 * Seeds initial browser state once per context/tab (guarded by window.name)
 * so subsequent user actions like logout(), ThemeToggle, or clearCart()
 * persist cleanly across page.reload() within the same test.
 */
export async function applyContextSeed(context, {
  persona = null,
  theme = 'dark',
  cartItems = null,
  rawCartValue = null,
  rawChatValue = null,
  rawThemeValue = null,
  sessionStorageItems = null,
  seedId = `${Date.now()}-${Math.random()}`,
} = {}) {
  await context.addInitScript(
    ({
      seedIdArg,
      personaArg,
      themeArg,
      cartItemsArg,
      rawCartValueArg,
      rawChatValueArg,
      rawThemeValueArg,
      sessionItemsArg,
      keys,
    }) => {
      try {
        if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') {
          return;
        }
        const marker = `__e2e_seed_${seedIdArg}`;
        if (window.name && window.name.includes(marker)) {
          return;
        }

        if (rawThemeValueArg !== null && rawThemeValueArg !== undefined) {
          localStorage.setItem(keys.THEME_KEY, rawThemeValueArg);
        } else if (themeArg === 'light' || themeArg === 'dark') {
          localStorage.setItem(keys.THEME_KEY, themeArg);
        }

        if (rawCartValueArg !== null && rawCartValueArg !== undefined) {
          localStorage.setItem(keys.CART_KEY, rawCartValueArg);
        } else if (Array.isArray(cartItemsArg)) {
          localStorage.setItem(
            keys.CART_KEY,
            JSON.stringify({ state: { items: cartItemsArg }, version: 0 })
          );
        }

        if (rawChatValueArg !== null && rawChatValueArg !== undefined) {
          localStorage.setItem(keys.CHAT_KEY, rawChatValueArg);
        }

        if (personaArg && personaArg.user && personaArg.token) {
          sessionStorage.setItem(
            keys.STORAGE_KEY,
            JSON.stringify({
              state: { user: personaArg.user, token: personaArg.token },
              version: 0,
            })
          );
          document.cookie = 'techgear_session_active=1; path=/; SameSite=Lax';
        } else {
          sessionStorage.removeItem(keys.STORAGE_KEY);
          document.cookie = 'techgear_session_active=; path=/; Max-Age=0; SameSite=Lax';
        }

        if (sessionItemsArg && typeof sessionItemsArg === 'object') {
          for (const [k, v] of Object.entries(sessionItemsArg)) {
            sessionStorage.setItem(k, String(v));
          }
        }

        window.name = `${window.name || ''} ${marker}`.trim();
      } catch {
        // ignore storage errors
      }
    },
    {
      seedIdArg: seedId,
      personaArg: persona,
      themeArg: theme,
      cartItemsArg: cartItems,
      rawCartValueArg: rawCartValue,
      rawChatValueArg: rawChatValue,
      rawThemeValueArg: rawThemeValue,
      sessionItemsArg: sessionStorageItems,
      keys: { STORAGE_KEY, THEME_KEY, CART_KEY, CHAT_KEY },
    }
  );
}
