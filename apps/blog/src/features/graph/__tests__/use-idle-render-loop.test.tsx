import { act, renderHook } from '@testing-library/react';

import { RENDER_IDLE_MS, useIdleRenderLoop } from '../lib/use-idle-render-loop';

function setup() {
  const loop = { pauseAnimation: vi.fn(), resumeAnimation: vi.fn() };
  const loopRef = { current: loop };
  const view = renderHook(() => useIdleRenderLoop(loopRef));
  return { loop, keepAwake: view.result.current, unmount: view.unmount };
}

describe('useIdleRenderLoop', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('pauses the loop once nothing happens for the idle window', () => {
    const { loop, keepAwake } = setup();

    keepAwake();
    vi.advanceTimersByTime(RENDER_IDLE_MS - 1);
    expect(loop.pauseAnimation).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(loop.pauseAnimation).toHaveBeenCalledTimes(1);
  });

  it('measures the idle window from the latest activity', () => {
    const { loop, keepAwake } = setup();

    keepAwake();
    vi.advanceTimersByTime(RENDER_IDLE_MS - 100);
    keepAwake();
    vi.advanceTimersByTime(RENDER_IDLE_MS - 1);
    expect(loop.pauseAnimation).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(loop.pauseAnimation).toHaveBeenCalledTimes(1);
  });

  it('resumes a paused loop on the next activity and pauses again afterwards', () => {
    const { loop, keepAwake } = setup();

    keepAwake();
    vi.advanceTimersByTime(RENDER_IDLE_MS);
    loop.resumeAnimation.mockClear();

    keepAwake();
    expect(loop.resumeAnimation).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(RENDER_IDLE_MS);
    expect(loop.pauseAnimation).toHaveBeenCalledTimes(2);
  });

  it('does not recurse when resuming synchronously reports activity', () => {
    const { loop, keepAwake } = setup();
    // 실제 라이브러리는 resumeAnimation 안에서 첫 프레임을 동기로 돌리고 onEngineTick을 부른다.
    loop.resumeAnimation.mockImplementation(() => keepAwake());

    keepAwake();

    expect(loop.resumeAnimation).toHaveBeenCalledTimes(1);
  });

  it('resumes when the tab becomes visible again', () => {
    const { loop, keepAwake } = setup();
    keepAwake();
    vi.advanceTimersByTime(RENDER_IDLE_MS);
    loop.resumeAnimation.mockClear();

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(loop.resumeAnimation).toHaveBeenCalledTimes(1);
  });

  it('stops scheduling after unmount', () => {
    const { loop, keepAwake, unmount } = setup();
    keepAwake();
    unmount();

    vi.advanceTimersByTime(RENDER_IDLE_MS * 2);
    expect(loop.pauseAnimation).not.toHaveBeenCalled();
  });
});
