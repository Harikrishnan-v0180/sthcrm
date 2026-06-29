import type { NextConfig } from "next";
import { withSentryConfig } from '@sentry/nextjs';

const nextConfig: NextConfig = {
  // Emit a standalone server bundle so the Docker image can run `node server.js`
  // without copying node_modules. See: https://nextjs.org/docs/pages/api-reference/next-config-js/output
  output: 'standalone',
  // framer-motion 12.x ships as pure ESM. Turbopack creates separate
  // `node_modules_framer-motion_dist_es_*.js` chunks that become stale
  // across dev restarts, causing ChunkLoadError. transpilePackages forces
  // Turbopack to inline the package through the app bundle instead.
  transpilePackages: ['framer-motion'],
  // Proxy rewrites — used when NEXT_PUBLIC_API_URL is a relative path (e.g. /api/v1).
  // All backend and Speed-AI traffic flows through port 3000, keeping a single
  // browser origin (important for HTTPS LAN testing where mixed-content is blocked).
  async rewrites() {
    const backend = process.env.BACKEND_PROXY_ORIGIN ?? 'http://localhost:8080';
    const speedAi = process.env.SPEED_AI_PROXY_ORIGIN ?? 'http://localhost:8001';
    return [
      { source: '/api/v1/:path*',  destination: `${backend}/api/v1/:path*` },
      { source: '/assets/:path*',  destination: `${backend}/assets/:path*` },
      { source: '/speed-ai/:path*', destination: `${speedAi}/:path*` },
    ];
  },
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
