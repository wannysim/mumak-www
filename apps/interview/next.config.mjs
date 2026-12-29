/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['interview.mumak.localhost', '*.interview.mumak.localhost'],
  transpilePackages: ['@mumak/ui'],
  // next dev가 AGENTS.md에 안내 블록을 자동으로 써넣지 않게 한다. 규칙은 저장소의 AGENTS.md가 정본이다.
  agentRules: false,
  experimental: { useTypeScriptCli: true, agentUpgrade: false },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Cache-Control', value: 'private, no-store' },
        ],
      },
    ];
  },
};
export default nextConfig;
