import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, mergeConfig, type ViteUserConfig } from 'vitest/config';

type CreateViteAppVitestConfigOptions = {
  /** 앱 루트. 보통 vitest.config의 `import.meta.dirname`. `@` alias가 `<appDir>/src`를 가리킨다. */
  appDir: string;
  /**
   * 앱별 추가 설정. vite `mergeConfig`로 합쳐지므로 배열(setupFiles, exclude 등)은 뒤에 이어붙고
   * 객체는 깊게 병합된다. 예: `{ define: {...} }`, `{ test: { testTimeout: 15_000 } }`
   */
  overrides?: ViteUserConfig;
};

const jsdomMocks = fileURLToPath(new URL('./setup/jsdom-mocks.ts', import.meta.url));

/**
 * `apps/mumak-react` 계열 Vite 앱(jsdom + React Testing Library)의 공통 Vitest 설정.
 * coverage threshold와 리포터는 CI(Codecov 업로드, step summary의 json-summary 파싱)가 기대하는 형태다.
 */
export function createViteAppVitestConfig({ appDir, overrides = {} }: CreateViteAppVitestConfigOptions) {
  const base = defineConfig({
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(appDir, './src'),
      },
    },
    test: {
      environment: 'jsdom',
      // 공통 mock 뒤에 앱의 src/test/setup.ts(jest-dom 등록 + 앱 전용 mock)를 실행한다.
      setupFiles: [jsdomMocks, path.resolve(appDir, './src/test/setup.ts')],
      globals: true,
      css: true,
      exclude: ['**/e2e/**', '**/node_modules/**'],
      // CI에서는 github-actions reporter를 추가해 실패 테스트가 PR 라인 annotation으로 노출되도록 한다.
      reporters: process.env.GITHUB_ACTIONS === 'true' ? ['default', 'github-actions'] : ['default'],
      // 회귀 방지용 baseline. main.tsx(앱 부트스트랩)는 E2E로 커버되므로 제외.
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/**/*.d.ts', 'src/**/__tests__/**', 'src/main.tsx', 'src/test/**'],
        // CI step summary가 coverage-summary.json을 jq로 파싱하므로 json-summary 리포트 추가.
        reporter: ['text', 'json', 'json-summary', 'lcov'],
        thresholds: {
          branches: 80,
          functions: 90,
          lines: 90,
          statements: 90,
        },
      },
    },
  });
  return mergeConfig(base, overrides);
}
