import type { KnipConfig } from 'knip';

// 대부분의 entry·ignore는 knip 플러그인(next, vite, vitest, playwright, expo, jest, storybook 등)이
// 프레임워크 설정에서 자동으로 찾는다. 여기에는 플러그인이 모르는 것만 근거와 함께 적는다.
// 바꾼 뒤에는 `pnpm knip`의 configuration hints를 확인한다(packages/shared의 빈 hooks·utils·api 자리 3건은 의도된 것).
const config: KnipConfig = {
  workspaces: {
    // Cursor 훅은 .cursor/hooks.json이 node로 직접 실행한다.
    '.': {
      entry: ['.cursor/hooks/*.mjs'],
    },
    // 수동 실행 도구(docs/design-system에 사용법 문서화).
    'apps/blog': {
      entry: ['scripts/*.{mjs,ts}'],
    },
    // postcss 설정은 Vite가 자동으로 읽고, public/은 정적 서빙, .d.mts는 .mjs의 타입 선언이다.
    'apps/karaoke': {
      entry: ['postcss.config.mjs', 'scripts/*.{mjs,ts}'],
      ignore: ['public/**', 'scripts/*.d.mts'],
    },
    'apps/lattice': {
      entry: ['postcss.config.mjs'],
    },
    'apps/mumak-react': {
      entry: ['postcss.config.mjs'],
    },
    'apps/interview': {
      // jiti loads the terminal entry at runtime.
      entry: ['scripts/*.mjs', 'scripts/interview-tui.ts'],
    },
    'apps/mumak-native': {
      // expo 플러그인은 app.json에 updates.enabled: false가 없으면 expo-updates를 기대한다.
      // 이 앱은 OTA 업데이트를 쓰지 않아 expo-updates를 설치하지 않는다.
      ignoreDependencies: ['expo-updates'],
    },
    'packages/ui': {
      // shadcn CLI는 컴포넌트 추가 시 수동 실행한다(shadcn 스킬, packages/ui/components.json).
      // postcss-load-config는 postcss.config.mjs의 JSDoc 타입 주석에서만 참조한다.
      ignoreDependencies: ['shadcn', 'postcss-load-config'],
    },
  },
};

export default config;
