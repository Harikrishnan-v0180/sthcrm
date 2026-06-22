import '@testing-library/jest-dom/vitest';

// jsdom provides localStorage, but vitest may inject a version that lacks
// certain methods.  Replace it unconditionally with a working polyfill.
const lsStore: Record<string, string> = {};
const lsHandler: ProxyHandler<Storage> = {
  get(_target, prop) {
    if (prop === 'getItem') return (k: string) => lsStore[k] ?? null;
    if (prop === 'setItem') return (k: string, v: string) => { lsStore[k] = String(v); };
    if (prop === 'removeItem') return (k: string) => { delete lsStore[k]; };
    if (prop === 'clear') return () => { for (const k of Object.keys(lsStore)) delete lsStore[k]; };
    if (prop === 'length') return Object.keys(lsStore).length;
    if (prop === 'key') return (i: number) => Object.keys(lsStore)[i] ?? null;
    return undefined;
  },
};
globalThis.localStorage = new Proxy<Storage>({} as Storage, lsHandler);
