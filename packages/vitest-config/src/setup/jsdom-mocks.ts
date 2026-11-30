// jsdom 환경 단위 테스트의 공통 mock. createVitestConfig가 setupFiles 첫 항목으로 등록한다.
// `@vitest-environment node` 파일에서도 실행되므로 DOM이 없으면 아무것도 하지 않는다.
//
// 이 파일은 vitest나 vitest에 붙는 라이브러리(@testing-library/jest-dom/vitest 등)를 import하면 안 된다.
// 패키지 위치에서 해석되면 앱과 다른 vitest 사본(peer 조합이 다른 .pnpm 디렉터리)에 matcher가 붙어
// `toThrow`·snapshot이 깨진다. 그런 import는 앱의 src/test/setup.ts에 둔다.
if (typeof document !== 'undefined') {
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

  // jsdom 30+는 CSS의 animation-name을 계산해 돌려주지만(29까지는 항상 'none') 애니메이션을 실행하지 않아
  // animationend가 오지 않는다. radix Presence(Dialog·vaul Drawer)는 닫힐 때 animation-name이 있으면
  // animationend를 기다렸다가 언마운트하므로, 닫힌 드로어가 DOM에 영원히 남는다. 테스트에서는 애니메이션을 끈다.
  const disableAnimations = document.createElement('style');
  disableAnimations.textContent = '*, *::before, *::after { animation: none !important; transition: none !important; }';
  document.head.append(disableAnimations);
}
