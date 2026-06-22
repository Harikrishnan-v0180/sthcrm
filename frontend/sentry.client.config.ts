// Sentry on the browser. No-op when NEXT_PUBLIC_SENTRY_DSN is empty so
// dev builds (and forks without an account) don't try to dial Sentry.

import * as Sentry from '@sentry/nextjs';

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? 'prod',
    release: process.env.NEXT_PUBLIC_SENTRY_RELEASE,
    tracesSampleRate: Number(process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE ?? '0.1'),
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    // Don't capture the JWT or any other auth tokens that may end up in URLs.
    sendDefaultPii: false,
  });
}
