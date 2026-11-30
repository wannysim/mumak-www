import { createVitestConfig } from '@mumak/vitest-config/create-vitest-config';

export default createVitestConfig({
  appDir: import.meta.dirname,
  srcDir: './',
  setupFile: './vitest.setup.ts',
  coverage: {
    include: [
      'components/**/*.{ts,tsx}',
      'src/entities/image/**/*.{ts,tsx}',
      'src/features/image-upload/api/**/*.{ts,tsx}',
    ],
    thresholds: { branches: 85, functions: 90, lines: 90, statements: 90 },
  },
});
