import { createViteAppVitestConfig } from '@mumak/vitest-config/create-vite-app-vitest-config';

export default createViteAppVitestConfig({
  appDir: import.meta.dirname,
  overrides: {
    test: {
      // setup.ts의 asyncUtilTimeout(5000ms)과 기본 testTimeout(5000ms)이 같으면, 병렬 부하에서 waitFor가
      // 실패 메시지를 내기 전에 테스트 타임아웃이 먼저 터진다. 대기 한도보다 넉넉하게 둔다.
      testTimeout: 15_000,
    },
  },
});
