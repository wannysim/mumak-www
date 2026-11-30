# @mumak/vitest-config

jsdom + React Testing Library를 쓰는 Vite 앱(`mumak-react`, `lattice`, `karaoke`)의 공통 Vitest 설정.

```js
// apps/<app>/vitest.config.js
import { createViteAppVitestConfig } from '@mumak/vitest-config/create-vite-app-vitest-config';

export default createViteAppVitestConfig({
  appDir: import.meta.dirname,
  // 앱 전용 설정만 적는다. 배열은 이어붙고 객체는 깊게 병합된다.
  overrides: { test: { testTimeout: 15_000 } },
});
```

- setupFiles는 공통 mock(IntersectionObserver/ResizeObserver) → 앱의 `src/test/setup.ts` 순으로 자동 등록된다.
- `@testing-library/jest-dom/vitest`처럼 vitest에 붙는 라이브러리는 앱 `src/test/setup.ts`에서 import한다. 공유 패키지에서 import하면 앱과 다른 vitest 사본에 붙어 `toThrow`·snapshot이 깨진다(karaoke에서 재현).
- `apps/blog`는 unit/static/storybook projects 구조라 이 팩토리를 쓰지 않는다.
