'use client';

import { useEffect } from 'react';

/**
 * Last-resort error boundary — catches errors that crashed the root layout
 * itself (so even our Toaster + Providers are gone at this point). MUST
 * render its own <html> and <body> per Next.js 16.
 *
 * Intentionally minimal: no shadcn, no fonts, no providers. Brand colours
 * inlined so the page is self-contained.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Global error boundary caught:', error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
          background: '#fafafa',
          color: '#0f172a',
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem',
        }}
      >
        <div style={{ textAlign: 'center', maxWidth: '480px' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '4rem',
              height: '4rem',
              borderRadius: '9999px',
              background: '#fee2e2',
              color: '#b91c1c',
              fontSize: '1.75rem',
              fontWeight: 700,
              marginBottom: '1.5rem',
            }}
          >
            !
          </div>
          <h1
            style={{
              fontSize: '1.75rem',
              fontWeight: 600,
              margin: 0,
              letterSpacing: '-0.02em',
            }}
          >
            STH-CRM hit a fatal error
          </h1>
          <p style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#475569' }}>
            We&apos;ve logged it. Try again — if it keeps happening, please contact
            your admin.
          </p>
          {error.digest && (
            <p
              style={{
                marginTop: '0.75rem',
                fontFamily: 'monospace',
                fontSize: '0.75rem',
                color: '#64748b',
              }}
            >
              ref: {error.digest}
            </p>
          )}
          <button
            onClick={reset}
            style={{
              marginTop: '1.5rem',
              padding: '0.5rem 1.25rem',
              borderRadius: '0.5rem',
              border: 'none',
              background: '#dc2626',
              color: 'white',
              fontSize: '0.875rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
