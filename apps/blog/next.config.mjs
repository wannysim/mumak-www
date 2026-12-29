import bundleAnalyzer from '@next/bundle-analyzer';
import createNextIntlPlugin from 'next-intl/plugin';
import path from 'path';

const withNextIntl = createNextIntlPlugin('./src/shared/config/i18n/request.ts');

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === 'true',
});

const isVercelBuild = process.env.VERCEL === '1';

/** @type {import('next').NextConfig} */
const nextConfig = {
  // portless는 git 브랜치 prefix가 붙은 `{branch}.blog.mumak.localhost`로 서빙한다.
  // 누락되면 dev-only endpoint가 cross-origin 차단돼 hydration 이후 클라이언트
  // 인터랙션(spotify, 테마/언어 버튼 등)이 통째로 깨진다.
  allowedDevOrigins: ['blog.mumak.localhost', '*.blog.mumak.localhost'],
  // Vercel은 Next.js 16.3 build adapter가 배포 산출물을 생성한다. standalone은
  // 로컬/CI E2E 서버에만 필요하며 adapter와 함께 쓰면 trace 생성이 충돌한다.
  ...(!isVercelBuild && { output: 'standalone' }),
  outputFileTracingRoot: path.join(import.meta.dirname, '../../'),
  outputFileTracingIncludes: {
    // OG 이미지 라우트가 런타임(on-demand)에 Satori용 woff 폰트를 fs로 읽으므로
    // standalone 산출물에 포함되도록 트레이싱한다. (standalone은 public/을 자동
    // 포함하지 않는다.)
    '/*': ['./content/**/*', './messages/**/*', './public/assets/fonts/**/*'],
  },
  transpilePackages: ['@mumak/ui', 'marked'],
  turbopack: {
    resolveAlias: {
      // three-render-objects가 useWebGPU=false(기본값)여도 WebGPURenderer를 정적 import해서
      // 미사용 three/webgpu(~600KB)가 그래프 lazy 번들에 실린다. 생성 시 던지는 스텁으로 대체한다.
      // three / three-render-objects / react-force-graph-3d를 올릴 때 import 경로·useWebGPU
      // 기본값이 그대로인지, 그래프 캔버스가 정상 렌더되는지 다시 확인할 것.
      'three/webgpu': './src/features/graph/lib/three-webgpu-stub.ts',
    },
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'img.wannysim.com',
        pathname: '/blog/**',
        search: '',
      },
      {
        protocol: 'https',
        hostname: 'i.scdn.co',
      },
    ],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 31536000,
  },
  compress: true,
  poweredByHeader: false,
  // next dev가 AGENTS.md에 안내 블록을 자동으로 써넣지 않게 한다. 규칙은 저장소의 AGENTS.md가 정본이다.
  agentRules: false,
  experimental: {
    useTypeScriptCli: true,
    agentUpgrade: false,
    optimizePackageImports: ['next-mdx-remote-client', '@mumak/ui', 'lucide-react', 'next-themes', 'next-intl'],
  },
  async rewrites() {
    // `/{locale}/blog/{category}/{slug}.md` → 포스트 마크다운 원문 핸들러.
    // beforeFiles: [slug] 페이지가 `first.md`를 먼저 매칭해 버리기 전에 가로챈다.
    return {
      beforeFiles: [
        {
          source: '/:locale/blog/:category/:slug.md',
          destination: '/:locale/blog/:category/:slug/raw',
        },
      ],
    };
  },
  async redirects() {
    const categories = ['essay', 'articles', 'notes'];
    return [
      // 루트 /favicon.ico를 직접 요청하는 크롤러·구형 클라이언트를 코드 생성 PNG
      // 아이콘(/icon)으로 보낸다. app/icon.tsx가 <link rel="icon">을 별도로 제공한다.
      {
        source: '/favicon.ico',
        destination: '/icon',
        permanent: false,
      },
      ...categories.flatMap(category => [
        {
          source: `/:locale/${category}`,
          destination: `/:locale/blog/${category}`,
          permanent: true,
        },
        {
          source: `/:locale/${category}/:slug`,
          destination: `/:locale/blog/${category}/:slug`,
          permanent: true,
        },
      ]),
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
    ];
  },
};

export default withBundleAnalyzer(withNextIntl(nextConfig));
