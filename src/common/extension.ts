import type Browser from "webextension-polyfill";

type ExtensionGlobal = typeof globalThis & {
  browser?: typeof Browser;
  chrome?: typeof Browser;
};

function getGlobal(): ExtensionGlobal {
  return globalThis as ExtensionGlobal;
}

export function isExtensionContext(): boolean {
  const g = getGlobal();
  return Boolean(g.browser?.runtime?.id || g.chrome?.runtime?.id);
}

/**
 * Returns the browser extension API namespace (Firefox `browser` or Chrome MV3
 * promise-supporting `chrome`) when running inside an extension, or `null` when
 * running in Node/Jest or the local sandbox dev server.
 */
export function getExtensionApi(): typeof Browser | null {
  if (!isExtensionContext()) return null;
  const g = getGlobal();
  return g.browser ?? g.chrome ?? null;
}
