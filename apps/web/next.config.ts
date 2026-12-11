import path from 'node:path';
import type { NextConfig } from 'next';

const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''),
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "media-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const config: NextConfig = {
  // Separate output dir lets a production build run while `next dev` owns .next.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  poweredByHeader: false,
  devIndicators: false,
  reactStrictMode: true,
  serverExternalPackages: ['@node-rs/argon2', '@prisma/client'],
  // Repo root: the demo seed and the saved lab run read ../../fixtures and ../../artifacts at runtime,
  // so a serverless bundle (Netlify) must carry them.
  outputFileTracingRoot: path.join(process.cwd(), '..', '..'),
  outputFileTracingIncludes: {
    '/api/v1/demo/reset': ['../../fixtures/demo/**/*', '../../artifacts/lab/saved-run-v1.json'],
    '/api/v1/lab/**': ['../../artifacts/lab/saved-run-v1.json'],
    // Presentation Mode reads the saved lab run; the walkthrough reads the synthetic hidden truth for scene 4.
    '/presentation': ['../../artifacts/lab/saved-run-v1.json'],
    '/api/v1/demo/walkthrough': ['../../fixtures/demo/hidden_truth.json'],
    // Tracing follows only the binding for the build machine; Netlify Functions run linux-x64.
    '/**': ['./node_modules/@node-rs/argon2-linux-x64-gnu/**'],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
          ...(process.env.NODE_ENV === 'production' ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }] : []),
        ],
      },
    ];
  },
};
export default config;
