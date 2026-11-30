import { readFileSync } from 'node:fs';
import path from 'node:path';

import { createViteAppVitestConfig } from '@mumak/vitest-config/create-vite-app-vitest-config';

// vite.config.ts의 define과 같은 값. wasm URL 버전 고정을 테스트에서도 검증한다.
const mediapipeTasksVisionVersion = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, 'node_modules/@mediapipe/tasks-vision/package.json'), 'utf8')
).version;

export default createViteAppVitestConfig({
  appDir: import.meta.dirname,
  overrides: {
    define: {
      __MEDIAPIPE_TASKS_VISION_VERSION__: JSON.stringify(mediapipeTasksVisionVersion),
    },
  },
});
