/** 풀프레임 센서의 폭(mm). */
const SENSOR_WIDTH = 36;
/** 허용 착란원(mm). 점이 센서 위에서 이만큼 번질 때까지는 또렷하다고 본다. */
const SHARP_LIMIT = 0.03;

const FOCAL_LENGTHS = [24, 35, 50, 85, 135, 200];
/** f/11부터는 인물 크기를 맞춰도 24mm의 심도가 눈에 띄게 깊어져 '거의 같다'는 설명이 맞지 않는다. */
const APERTURES = [1.4, 2, 2.8, 4, 5.6, 8];

/** 길이는 모두 mm다. */
interface Shot {
  focal: number;
  aperture: number;
  distance: number;
}

/** 거리를 초점거리의 40배로 두면 어느 렌즈로도 인물이 같은 크기로 담긴다. 24mm는 0.96m, 200mm는 8m다. */
function getDistance(focal: number, keepsSize: boolean): number {
  return keepsSize ? focal * 40 : 3000;
}

/** 인물이 센서에 맺히는 크기 ÷ 실제 크기. */
function getMagnification({ focal, distance }: Shot): number {
  return focal / (distance - focal);
}

/** 또렷하게 찍히는 가장 가까운 거리와 가장 먼 거리. 끝없이 또렷하면 far가 Infinity다. */
function getSharpRange({ focal, aperture, distance }: Shot): { near: number; far: number } {
  const hyperfocal = focal ** 2 / (aperture * SHARP_LIMIT) + focal;
  const reach = distance * (hyperfocal - focal);
  return {
    near: reach / (hyperfocal + distance - 2 * focal),
    far: distance < hyperfocal ? reach / (hyperfocal - distance) : Infinity,
  };
}

/** 아주 먼 배경의 점 하나가 번진 지름. 화면 폭을 1로 본다. */
function getBackgroundBlur(shot: Shot): number {
  return ((shot.focal / shot.aperture) * getMagnification(shot)) / SENSOR_WIDTH;
}

export {
  APERTURES,
  FOCAL_LENGTHS,
  getBackgroundBlur,
  getDistance,
  getMagnification,
  getSharpRange,
  SENSOR_WIDTH,
  SHARP_LIMIT,
};
export type { Shot };
