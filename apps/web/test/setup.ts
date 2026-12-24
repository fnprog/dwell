import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';

if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

if (typeof CSS === 'undefined') {
  // @ts-expect-error test shim for Silk's feature detection
  globalThis.CSS = { supports: () => false };
} else if (typeof CSS.supports !== 'function') {
  CSS.supports = () => false;
}
