/** 나란히 견주는 촬영 fps. */
const FRAME_RATES = [24, 30, 60, 120] as const;
/** 띠 하나가 담는 시간의 분모. 1/6초면 네 fps 모두 프레임 수가 딱 떨어진다. */
const STRIP_PART = 6;

/** 한 프레임 시간 중 셔터가 열려 있는 비율(0~1). */
function getOpenRatio(angle: number): number {
  return angle / 360;
}

/** 한 프레임에서 셔터가 열려 있는 시간(초). */
function getShutterSpeed(angle: number, fps: number): number {
  return getOpenRatio(angle) / fps;
}

/**
 * 일정한 속도로 띠를 한 번 가로지르는 점이 프레임마다 번지는 구간. 띠 전체를 1로 본다.
 * 간격은 속도 ÷ fps, 길이는 속도 × 노출 시간이다.
 */
function getBlurs(angle: number, fps: number): { start: number; length: number }[] {
  const speed = STRIP_PART;
  return Array.from({ length: fps / STRIP_PART }, (_, frame) => ({
    start: (speed * frame) / fps,
    length: speed * getShutterSpeed(angle, fps),
  }));
}

/** 설명 문장이 바뀌는 구간. 180°는 블러와 빈 곳이 같고, 360°는 빈 곳이 없다. */
function getLook(angle: number): 'short' | 'half' | 'long' | 'full' {
  if (angle < 180) return 'short';
  if (angle === 180) return 'half';
  return angle < 360 ? 'long' : 'full';
}

export { FRAME_RATES, getLook, getOpenRatio, getShutterSpeed, getBlurs, STRIP_PART };
