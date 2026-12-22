// eslint-disable-next-line @typescript-eslint/no-require-imports
const { REMOTE_PATTERNS } = require('./lib/image-hosts');

const isDev = process.env.NODE_ENV !== 'production';

// Enforced headers.
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=()',
  },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains',
  },
];

// Report-only first: Next inline scripts and MUI/emotion inline styles need
// 'unsafe-inline', and the Steam/Twitch sign-in redirects need form-action.
// Watch the browser console on the real flows, then switch the header name to
// 'Content-Security-Policy' to enforce.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self' https://steamcommunity.com https://id.twitch.tv",
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  turbopack: {},
  images: { remotePatterns: REMOTE_PATTERNS },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          ...securityHeaders,
          { key: 'Content-Security-Policy-Report-Only', value: csp },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: '/twitch', destination: '/', permanent: true },
      { source: '/twitch/bundles', destination: '/scan', permanent: true },
      { source: '/import', destination: '/scan', permanent: true },
      {
        source: '/twitch/multi-store',
        destination: '/multi-store',
        permanent: true,
      },
    ];
  },
  webpack: config => {
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      net: false,
      tls: false,
    };
    return config;
  },
};

module.exports = nextConfig;
