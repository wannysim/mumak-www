'use client';

import * as React from 'react';

interface RenderLoop {
  pauseAnimation: () => void;
  resumeAnimation: () => void;
}

// 노드 클릭 시 카메라 이동(800ms)과 드래그 후 관성 회전은 루프가 돌아야 진행되므로 그보다 길어야 한다.
export const RENDER_IDLE_MS = 2_000;

// 3d-force-graph는 화면이 멈춰 있어도 매 프레임 전체 장면을 다시 그린다. 마지막 활동 뒤
// RENDER_IDLE_MS가 지나면 루프를 멈추고, 반환한 keepAwake가 불리면 다시 돌린다.
// 장면을 바꾸는 모든 경로(시뮬레이션 tick, 입력, 리렌더)가 keepAwake를 불러야 한다.
export function useIdleRenderLoop(loopRef: React.RefObject<RenderLoop | null>): () => void {
  const lastActiveAtRef = React.useRef(0);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const keepAwake = React.useCallback(() => {
    lastActiveAtRef.current = performance.now();
    if (timerRef.current !== null) return;

    const pauseWhenIdle = () => {
      const remaining = lastActiveAtRef.current + RENDER_IDLE_MS - performance.now();
      if (remaining > 0) {
        timerRef.current = setTimeout(pauseWhenIdle, remaining);
        return;
      }
      timerRef.current = null;
      loopRef.current?.pauseAnimation();
    };

    // 타이머를 먼저 건다. resumeAnimation은 첫 프레임을 동기로 실행하고 그 안의 시뮬레이션 tick이
    // keepAwake를 다시 부르므로, 순서가 바뀌면 무한 재귀가 된다.
    timerRef.current = setTimeout(pauseWhenIdle, RENDER_IDLE_MS);
    loopRef.current?.resumeAnimation();
  }, [loopRef]);

  // 숨은 탭에서는 rAF가 멈춰 시뮬레이션 도중에도 idle로 판정된다. 돌아오면 이어서 돌린다.
  React.useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') keepAwake();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (timerRef.current !== null) clearTimeout(timerRef.current);
      timerRef.current = null;
    };
  }, [keepAwake]);

  return keepAwake;
}
