import { createVitestConfig } from '@mumak/vitest-config/create-vitest-config';

export default createVitestConfig({
  appDir: import.meta.dirname,
  srcDir: './',
  setupFile: './vitest.setup.ts',
  coverage: {
    // RSC 페이지/레이아웃(app/)은 E2E로 커버하고, Provider 래퍼는 제외한다.
    include: ['components/**/*.{ts,tsx}'],
    exclude: ['**/*.d.ts', '**/__tests__/**', 'components/providers.tsx'],
    // 현재 100%를 baseline으로 고정. 신규 컴포넌트 추가 시 함께 테스트 작성 강제.
    thresholds: { branches: 90, functions: 90, lines: 90, statements: 90 },
  },
});
