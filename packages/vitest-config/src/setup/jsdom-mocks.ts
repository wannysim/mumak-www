// jsdom 기반 Vite 앱 단위 테스트의 공통 mock. createViteAppVitestConfig가 setupFiles 첫 항목으로 등록한다.
//
// 이 파일은 vitest나 vitest에 붙는 라이브러리(@testing-library/jest-dom/vitest 등)를 import하면 안 된다.
// 패키지 위치에서 해석되면 앱과 다른 vitest 사본(peer 조합이 다른 .pnpm 디렉터리)에 matcher가 붙어
// `toThrow`·snapshot이 깨진다. 그런 import는 앱의 src/test/setup.ts에 둔다.
// jsdom에 없는 IntersectionObserver/ResizeObserver
globalThis.IntersectionObserver = class IntersectionObserver {
  root: Element | null = null;
  rootMargin: string = '0px';
  scrollMargin: string = '0px';
  thresholds: ReadonlyArray<number> = [0];

  constructor() {}
  disconnect() {}
  observe() {}
  unobserve() {}
  takeRecords() {
    return [];
  }
} as typeof IntersectionObserver;

globalThis.ResizeObserver = class ResizeObserver {
  constructor() {}
  disconnect() {}
  observe() {}
  unobserve() {}
};
