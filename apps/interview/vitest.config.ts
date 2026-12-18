import { createVitestConfig } from '@mumak/vitest-config/create-vitest-config';

export default createVitestConfig({
  appDir: import.meta.dirname,
  srcDir: './',
  // 서버 로직(인증·진행 상태 저장)만 단위 테스트하므로 DOM이 필요 없다.
  environment: 'node',
  setupFile: null,
  coverage: {
    include: ['lib/auth.ts', 'lib/progress.ts'],
    thresholds: { branches: 80, functions: 90, lines: 90, statements: 90 },
  },
});
