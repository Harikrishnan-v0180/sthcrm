import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Generates an opaque ID for local UI state (chat messages, list keys, etc.).
 *
 * `crypto.randomUUID()` is only exposed in secure contexts (HTTPS / localhost).
 * The prod site is currently served over plain HTTP, so calling it directly
 * throws `TypeError: crypto.randomUUID is not a function`. This wrapper falls
 * back to `getRandomValues` (always available) and finally to Math.random for
 * extra-old runtimes.
 */
export function genId(): string {
  const c = typeof crypto !== 'undefined' ? crypto : undefined;
  if (c?.randomUUID) return c.randomUUID();
  if (c?.getRandomValues) {
    const bytes = new Uint8Array(16);
    c.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}
