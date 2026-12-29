import { applyExposure, toDisplay } from './exposure';

const STEPS = { jpeg: 2 ** 8, raw: 2 ** 14 } as const;
type Format = keyof typeof STEPS;

/** 장면에서 가장 밝은 곳이 흰색보다 어두운 정도. 이만큼 끌어올리면 흰색에 닿고, 잘리는 곳은 없다. */
const MAX_LIFT = 5;
/** 하늘을 가로로 나눠 계산하는 칸 수. */
const SKY_WIDTH = 640;

/** 반올림하기 전의 단계 번호. JPEG는 감마를 입힌 값을, RAW는 빛의 양을 그대로 나눈다. */
function toStep(format: Format, light: number): number {
  return (format === 'jpeg' ? toDisplay(light) : light) * (STEPS[format] - 1);
}

/** 흰색보다 stops만큼 어두운 곳부터 검정까지 들어 있는 단계 수. */
function countSteps(format: Format, stops: number): number {
  return Math.floor(toStep(format, 2 ** -stops)) + 1;
}

/** 단계로 반올림해 저장하고, 끌어올린 다음 화면이 내는 8bit 값(0~255)으로 바꾼다. */
function saveAndLift(format: Format, light: number, stops: number): number {
  const saved = Math.round(toStep(format, light)) / (STEPS[format] - 1);
  const lifted = format === 'jpeg' ? applyExposure(saved, stops) : toDisplay(saved * 2 ** stops);
  return Math.round(Math.min(1, lifted) * 255);
}

/**
 * 왼쪽 끝이 검정이고 오른쪽으로 갈수록 밝아지는 하늘. 값이 같은 이웃 칸은 한 띠로 묶는다.
 * 1.5제곱은 폰에서도 JPEG의 띠가 보일 만큼 넓게 나오도록 고른 기울기다.
 */
function getSkyBands(format: Format, stops: number): { x: number; shade: number }[] {
  const shades = Array.from({ length: SKY_WIDTH }, (_, i) =>
    saveAndLift(format, ((i + 0.5) / SKY_WIDTH) ** 1.5 / 2 ** MAX_LIFT, stops)
  );
  return shades.flatMap((shade, x) => (shade === shades[x - 1] ? [] : { x, shade }));
}

export { countSteps, getSkyBands, MAX_LIFT, SKY_WIDTH, STEPS, type Format };
