# @mumak/vitest-config

React 앱(Vite·Next)의 공통 Vitest 설정. blog는 unit/static/storybook projects 구조라 쓰지 않는다.

```js
// Vite 앱: apps/<app>/vitest.config.js
import { createVitestConfig } from '@mumak/vitest-config/create-vitest-config';

export default createVitestConfig({
  appDir: import.meta.dirname,
  // 앱 전용 설정만 적는다. 배열은 이어붙고 객체는 깊게 병합된다.
  overrides: { test: { testTimeout: 15_000 } },
});
```

```ts
// Next 앱: apps/<app>/vitest.config.ts
export default createVitestConfig({
  appDir: import.meta.dirname,
  srcDir: './', // `@` alias가 앱 루트를 가리킨다
  setupFile: './vitest.setup.ts',
  coverage: {
    include: ['components/**/*.{ts,tsx}'],
    thresholds: { branches: 90, functions: 90, lines: 90, statements: 90 },
  },
});
```

| 옵션          | 기본값                  | 설명                                                 |
| ------------- | ----------------------- | ---------------------------------------------------- |
| `srcDir`      | `'./src'`               | `@` alias 대상                                       |
| `environment` | `'jsdom'`               | 파일 단위로는 `// @vitest-environment node` docblock |
| `setupFile`   | `'./src/test/setup.ts'` | 공통 mock 뒤에 실행. 없으면 `null`                   |
| `coverage`    | Vite 앱 `src/` baseline | include·exclude·thresholds를 병합하지 않고 대체한다  |
| `overrides`   | `{}`                    | 그 밖의 설정. vite `mergeConfig`로 합친다            |

- setupFiles는 공통 mock(IntersectionObserver/ResizeObserver, CSS 애니메이션 비활성화) → 앱 setup 순으로 등록된다. 공통 mock은 DOM이 없는 node 환경 파일에서는 아무것도 하지 않는다.
- `@testing-library/jest-dom/vitest`처럼 vitest에 붙는 라이브러리는 앱 setup에서 import한다. 공유 패키지에서 import하면 앱과 다른 vitest 사본에 붙어 `toThrow`·snapshot이 깨진다(karaoke에서 재현).
