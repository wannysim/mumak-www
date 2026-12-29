const METHODS = ['zoom', 'walk'] as const;

type Method = (typeof METHODS)[number];

interface Shot {
  /** 카메라에서 인물까지(m). */
  distance: number;
  /** 풀프레임 초점거리(mm). */
  focalLength: number;
}

/** 두 방법의 출발점. 여기서 인물을 MAX_GROWTH배로 키우면 줌은 132mm, 걷기는 1m가 된다. */
const START: Shot = { distance: 11, focalLength: 12 };
const MAX_GROWTH = 11;
const SENSOR_WIDTH = 36;
/** 건물은 인물보다 이만큼(m) 뒤에 있다. */
const BUILDING_GAP = 10;
const PERSON_HEIGHT = 1.5;
const BUILDING_HEIGHT = PERSON_HEIGHT * 2;

/** 핀홀 모형에서 distance(m)만큼 떨어진 1m가 센서에 맺히는 길이(mm). */
function getScale(distance: number, focalLength: number): number {
  return focalLength / distance;
}

/** 인물이 출발점보다 growth배 크게 담기는 사진. 줌은 초점거리만, 걷기는 거리만 바꾼다. */
function takeShot(method: Method, growth: number): Shot {
  return method === 'zoom'
    ? { ...START, focalLength: START.focalLength * growth }
    : { ...START, distance: START.distance / growth };
}

/** 사진에 담긴 건물 높이가 인물 키의 몇 배인지. */
function getHeightRatio({ distance, focalLength }: Shot): number {
  return (
    (BUILDING_HEIGHT * getScale(distance + BUILDING_GAP, focalLength)) /
    (PERSON_HEIGHT * getScale(distance, focalLength))
  );
}

/** 가로 화각의 절반을 기울기로 나타낸 값. 1m 앞에서 화면 끝까지의 거리(m)와 같다. */
function getViewSlope(focalLength: number): number {
  return SENSOR_WIDTH / 2 / focalLength;
}

export {
  BUILDING_GAP,
  BUILDING_HEIGHT,
  getHeightRatio,
  getScale,
  getViewSlope,
  MAX_GROWTH,
  METHODS,
  PERSON_HEIGHT,
  START,
  takeShot,
};
export type { Method };
