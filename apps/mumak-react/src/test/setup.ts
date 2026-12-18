// 공통 mock(@mumak/vitest-config/setup/jsdom-mocks: IntersectionObserver/ResizeObserver) 뒤에 실행된다.
// jest-dom은 앱의 vitest 인스턴스에 붙어야 해서 공유 패키지가 아니라 여기서 등록한다.
import '@testing-library/jest-dom/vitest';
