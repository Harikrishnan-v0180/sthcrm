import type { NextConfig } from "next";
import { withSentryConfig } from '@sentry/nextjs';

const nextConfig: NextConfig = {
  // Emit a standalone server bundle so the Docker image can run `node server.js`
  // without copying node_modules. See: https://nextjs.org/docs/pages/api-reference/next-config-js/output
  output: 'standalone',
};

// Wrap with Sentry. When SENTRY_DSN is empty the SDK init() short-circuits, so
// this is safe to leave on in dev — it just no-ops.
export default withSentryConfig(nextConfig, {
  silent: !process.env.CI,
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  disableLogger: true,
});
