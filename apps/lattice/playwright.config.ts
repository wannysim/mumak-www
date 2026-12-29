import type { PlaywrightTestConfig } from '@playwright/test';

import { createPlaywrightConfig } from '@mumak/playwright-config/create-playwright-config';

// tsc -b가 선언을 만들 때 타입을 이름으로 가리킬 수 있도록 명시한다(TypeScript 7.1 TS2883).
const config: PlaywrightTestConfig = createPlaywrightConfig({
  port: 3004,
  command: 'pnpm preview:e2e',
});

export default config;
