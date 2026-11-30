import { createVitestConfig } from '@mumak/vitest-config/create-vitest-config';

export default createVitestConfig({
  appDir: import.meta.dirname,
  environment: 'node',
  setupFile: null,
  coverage: {
    include: ['src/**/*.ts'],
    thresholds: { branches: 95, functions: 100, lines: 100, statements: 100 },
  },
});
