import path from 'node:path';

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['admin.mumak.localhost'],
  ...(process.env.VERCEL !== '1' && { output: 'standalone' }),
  outputFileTracingRoot: path.join(import.meta.dirname, '../../'),
  transpilePackages: ['@mumak/ui'],
  poweredByHeader: false,
  // next dev가 AGENTS.md에 안내 블록을 자동으로 써넣지 않게 한다. 규칙은 저장소의 AGENTS.md가 정본이다.
  agentRules: false,
  experimental: {
    useTypeScriptCli: true,
    agentUpgrade: false,
  },
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'mumak-www-admin.vercel.app' }],
        destination: 'https://admin.wannysim.com/:path*',
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Cache-Control', value: 'no-store' },
          {
            key: 'Content-Security-Policy',
            value: `default-src 'self'; base-uri 'self'; connect-src 'self' https://*.r2.cloudflarestorage.com${process.env.NODE_ENV === 'development' ? ' ws:' : ''}; form-action 'self'; frame-ancestors 'none'; img-src 'self' https://img.wannysim.com; object-src 'none'; script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}; style-src 'self' 'unsafe-inline'`,
          },
          { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), microphone=()' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
    ];
  },
};

export default nextConfig;
