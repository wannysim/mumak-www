import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, mergeConfig, type ViteUserConfig } from 'vitest/config';

type CoverageOptions = {
  include: string[];
  exclude?: string[];
  thresholds: { branches: number; functions: number; lines: number; statements: number };
};

type CreateVitestConfigOptions = {
  /** 앱 루트. 보통 vitest.config의 `import.meta.dirname`. */
  appDir: string;
  /** `@` alias가 가리킬 디렉터리(appDir 기준). Vite 앱은 './src', Next 앱은 './'. */
  srcDir?: string;
  /** 기본 테스트 환경. 파일 단위로는 `// @vitest-environment node` docblock으로 바꾼다. */
  environment?: 'jsdom' | 'node';
  /** 공통 mock 뒤에 실행할 앱 setup 파일(appDir 기준). jest-dom 등록은 여기서 한다. 없으면 null. */
  setupFile?: string | null;
  /** coverage 대상과 threshold. 기본값(Vite 앱 src/)을 병합하지 않고 대체한다. */
  coverage?: CoverageOptions;
  /**
   * 그 밖의 앱별 설정. vite `mergeConfig`로 합쳐지므로 배열(setupFiles, exclude 등)은 뒤에 이어붙고
   * 객체는 깊게 병합된다. 예: `{ define: {...} }`, `{ test: { testTimeout: 15_000 } }`
   */
  overrides?: ViteUserConfig;
};

const jsdomMocks = fileURLToPath(new URL('./setup/jsdom-mocks.ts', import.meta.url));

// Vite 앱 기준 baseline. main.tsx(앱 부트스트랩)는 E2E로 커버되므로 제외한다.
const viteAppCoverage: CoverageOptions = {
  include: ['src/**/*.{ts,tsx}'],
  exclude: ['src/**/*.d.ts', 'src/**/__tests__/**', 'src/main.tsx', 'src/test/**'],
  thresholds: { branches: 80, functions: 90, lines: 90, statements: 90 },
};

/**
 * React 앱(Vite·Next)의 공통 Vitest 설정. blog는 unit/static/storybook projects 구조라 쓰지 않는다.
 * 리포터는 CI(Codecov lcov 업로드, step summary의 coverage-summary.json 파싱)가 기대하는 형태다.
 */
export function createVitestConfig({
  appDir,
  srcDir = './src',
  environment = 'jsdom',
  setupFile = './src/test/setup.ts',
  coverage = viteAppCoverage,
  overrides = {},
}: CreateVitestConfigOptions) {
  const base = defineConfig({
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(appDir, srcDir),
      },
    },
    test: {
      environment,
      setupFiles: [jsdomMocks, ...(setupFile ? [path.resolve(appDir, setupFile)] : [])],
      globals: true,
      css: true,
      exclude: ['**/e2e/**', '**/node_modules/**', '**/.next/**'],
      // CI에서는 github-actions reporter를 추가해 실패 테스트가 PR 라인 annotation으로 노출되도록 한다.
      reporters: process.env.GITHUB_ACTIONS === 'true' ? ['default', 'github-actions'] : ['default'],
      coverage: {
        provider: 'v8',
        include: coverage.include,
        exclude: coverage.exclude ?? ['**/*.d.ts', '**/__tests__/**'],
        reporter: ['text', 'json', 'json-summary', 'lcov'],
        thresholds: coverage.thresholds,
      },
    },
  });
  return mergeConfig(base, overrides);
}
