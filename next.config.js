/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  turbopack: {},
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
