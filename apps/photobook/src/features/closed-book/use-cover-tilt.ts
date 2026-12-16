import { useEffect, useRef, useState } from 'react';

import { useFrameLoop } from '@/hooks/use-frame-loop';
import { multiplyQuat } from '@/model/book/quaternion';
import type { Orientation } from '@/model/book/rotation';
import { screenRotation } from '@/model/book/rotation';
import type { Vec2 } from '@/model/fold';

const REST = { x: 0, y: 0, strength: 0 };
// 표지 끝까지 옮겼을 때의 임시 기울기. 직접 끌어 돌리는 각도와는 별개다.
const TILT_DEG = 4.5;

export function useCoverTilt(orientation: Orientation, enabled: boolean) {
  const [target, setTarget] = useState(REST);
  const [current, setCurrent] = useState(REST);
  const lastTime = useRef<number | null>(null);

  function leave() {
    setTarget(REST);
  }

  function reset() {
    lastTime.current = null;
    setTarget(REST);
    setCurrent(REST);
  }

  if (!enabled && (current !== REST || target !== REST)) {
    setTarget(REST);
    setCurrent(REST);
  }

  useEffect(() => {
    const onBlur = () => setTarget(REST);
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, []);

  // 경과 시간 기준으로 따라가고 목표에 닿으면 프레임 요청을 멈춘다.
  useFrameLoop(enabled && current !== target, time => {
    const elapsed = time - (lastTime.current ?? time - 16);
    const weight = 1 - Math.exp(-elapsed / (target === REST ? 100 : 65));
    const dx = target.x - current.x;
    const dy = target.y - current.y;
    const ds = target.strength - current.strength;
    if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(ds)) < 0.003) {
      lastTime.current = null;
      setCurrent(target);
      return;
    }
    lastTime.current = time;
    setCurrent({ x: current.x + dx * weight, y: current.y + dy * weight, strength: current.strength + ds * weight });
  });

  function follow(point: Vec2) {
    if (enabled) setTarget({ ...point, strength: 1 });
  }

  const offset = enabled ? current : REST;
  const tilted =
    offset.x === 0 && offset.y === 0
      ? orientation
      : multiplyQuat(screenRotation({ x: offset.x * TILT_DEG, y: offset.y * TILT_DEG }), orientation);
  return { tilted, offset, follow, leave, reset };
}
