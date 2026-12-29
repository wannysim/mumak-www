/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['next.mumak.localhost'],
  transpilePackages: ['@mumak/ui'],
  // next dev가 AGENTS.md에 안내 블록을 자동으로 써넣지 않게 한다. 규칙은 저장소의 AGENTS.md가 정본이다.
  agentRules: false,
  experimental: {
    useTypeScriptCli: true,
    agentUpgrade: false,
  },
};

export default nextConfig;
