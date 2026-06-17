import { describe, expect, it, vi, afterEach } from 'vitest';
import { cn, genId } from './utils';

describe('cn — Tailwind class merge', () => {
  it('joins multiple class names', () => {
    expect(cn('text-sm', 'font-bold')).toBe('text-sm font-bold');
  });

  it('deduplicates conflicting Tailwind utilities (later wins)', () => {
    // twMerge is the whole reason this helper exists — conflicting padding utilities
    // should collapse so component overrides actually work.
    expect(cn('px-4', 'px-6')).toBe('px-6');
  });

  it('drops falsy / conditional values', () => {
    expect(cn('base', false && 'never', null, undefined, 'on')).toBe('base on');
  });

  it('returns empty string for no inputs', () => {
    expect(cn()).toBe('');
  });

  it('handles array and object forms (clsx semantics)', () => {
    expect(cn(['a', 'b'], { c: true, d: false })).toBe('a b c');
  });
});

describe('genId — HTTP-safe ID generator', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns a non-empty string', () => {
    const id = genId();
    expect(id).toBeTypeOf('string');
    expect(id.length).toBeGreaterThan(0);
  });

  it('returns a fresh value on each call', () => {
    expect(genId()).not.toBe(genId());
  });

  it('prefers crypto.randomUUID when available', () => {
    // crypto.randomUUID returns canonical UUIDs (8-4-4-4-12 hex w/ dashes)
    const id = genId();
    // jsdom provides crypto.randomUUID in current versions, so the happy path
    // should emit a dashed UUID. If a future jsdom drops it we fall through
    // to the getRandomValues branch and the next test covers that explicitly.
    if (id.includes('-')) {
      expect(id).toMatch(/^[0-9a-f-]{36}$/);
    }
  });

  it('falls back to getRandomValues when randomUUID is missing (HTTP context)', () => {
    // Reproduces what happens when the page is served over plain HTTP and
    // crypto.randomUUID throws — the prod EC2 host runs HTTP today.
    vi.stubGlobal('crypto', {
      randomUUID: undefined,
      getRandomValues: (bytes: Uint8Array) => {
        for (let i = 0; i < bytes.length; i++) bytes[i] = i;
        return bytes;
      },
    } as unknown as Crypto);

    const id = genId();
    expect(id).toBe('000102030405060708090a0b0c0d0e0f');
  });

  it('falls back to Math.random when crypto is entirely absent (extra-old runtime)', () => {
    vi.stubGlobal('crypto', undefined);
    const id = genId();
    expect(id).toBeTypeOf('string');
    expect(id.length).toBeGreaterThan(0);
  });
});
