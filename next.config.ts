import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  output: 'standalone',
  distDir: process.env.NODE_ENV === 'development' ? '.next-dev' : '.next',
  serverExternalPackages: ['firebase-admin'],
  typescript: {
    ignoreBuildErrors: false,
  },
  eslint: {
    ignoreDuringBuilds: false,
  },
  transpilePackages: ['motion'],
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  experimental: {
    webpackMemoryOptimizations: true,
    cpus: 1,
  },
  async headers() {
    const isDemoPreviewFraming =
      process.env.STUDY_BUDDY_DEMO_MODE === 'true' ||
      process.env.ALLOW_DEMO_MODE_IN_PREVIEW === 'true';

    const securityHeaders = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      {
        key: 'Permissions-Policy',
        value: 'camera=(), microphone=(), geolocation=()',
      },
      // Enforce strict clickjacking protection in production; omit only when
      // Demo/Preview cross-origin iframe embedding (e.g., AI Studio Preview) is active.
      ...(isDemoPreviewFraming
        ? []
        : [{ key: 'X-Frame-Options', value: 'DENY' }]),
    ];

    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
    ];
  },
  webpack: (config, { dev }) => {
    // Respect AI Studio Build HMR toggle when DISABLE_HMR=true in dev.
    if (dev && process.env.DISABLE_HMR === 'true') {
      config.watchOptions = {
        ignored: /.*/,
      };
    }
    return config;
  },
};

export default nextConfig;
