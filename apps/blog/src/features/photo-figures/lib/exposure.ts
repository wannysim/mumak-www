/**
 * ToneScene을 1280x960으로 그려 잰 밝기(luma) 분포. 검정부터 흰색까지 256칸이고 합은 약 1000이다.
 * 장면의 색을 바꾸면 다시 재야 한다.
 */
// prettier-ignore
const SCENE_HISTOGRAM = [
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.1, 33.3, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 94.3, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.2, 0.1, 81.8, 0.1, 0.1, 0.1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.1, 0, 0.1, 0, 0, 3.2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3.9, 8.1, 8, 105.1, 8.1, 8, 7.6, 8.6, 5.9, 5.6, 5.2, 7.5, 8, 8.2, 8, 8, 8.1, 8.3, 7.3, 5.3, 5.5, 5.3, 8.1, 5, 4.7, 4.2, 4.7, 5.3, 5.6, 5, 4.4, 3.4, 2.8, 2.6, 3.6, 4.6, 114.9, 6.6, 6.9, 6.9, 6.9, 6.9, 5.6, 5.9, 7.6, 5.9, 5.6, 6.7, 7.3, 7.1, 7.1, 6.9, 6.4, 5.9, 6, 4.5, 5.5, 5.6, 6.2, 5.6, 5.5, 4.3, 4.8, 4.1, 4.2, 4, 4, 4.5, 5, 4.4, 3.2, 5.1, 6.5, 8.9, 8.5, 6.9, 8.3, 9.5, 5.8, 5.1, 4.4, 5.4, 5.4, 5.4, 5.1, 4.4, 3.2, 3.2, 4.4, 5.4, 5.1, 4.9, 4.9, 2.7, 0.8, 0.7, 0.6, 0.5, 0.5, 0.5, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.2, 0.3, 0.3, 0.2, 0.2, 0.2, 0.2, 0.2, 0.3, 0.3, 0.3, 0.3, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 7, 0.2, 0.1, 0.2, 0.1, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.5, 0.8, 0.7, 0.6, 0.6, 0.7, 0.6, 0.5, 0.3, 0.2, 0, 0, 0, 0, 0,
];
/** 화면에 그리는 칸 수. 양 끝 칸에 들어간 픽셀을 잘린 것으로 본다. */
const BIN_COUNT = 64;

function toLinear(value: number): number {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function toDisplay(value: number): number {
  return value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
}

/** 노출 1 stop은 빛의 양 2배다. 1을 넘는 값은 자르지 않고 돌려준다. */
function applyExposure(value: number, stops: number): number {
  return toDisplay(toLinear(value) * 2 ** stops);
}

/** 픽셀 양을 유지한 채 밝기만 옮겨 BIN_COUNT칸으로 모은다. 흰색을 넘은 양은 마지막 칸에 쌓인다. */
function exposeHistogram(bins: readonly number[], stops: number): number[] {
  const result = Array.from({ length: BIN_COUNT }, () => 0);

  bins.forEach((amount, i) => {
    const start = applyExposure(i / bins.length, stops) * BIN_COUNT;
    const end = applyExposure((i + 1) / bins.length, stops) * BIN_COUNT;

    for (let bin = Math.min(Math.floor(start), BIN_COUNT - 1); bin < BIN_COUNT && bin < end; bin++) {
      const upper = bin === BIN_COUNT - 1 ? end : Math.min(end, bin + 1);
      result[bin]! += (amount * (upper - Math.max(start, bin))) / (end - start);
    }
  });

  return result;
}

/** 그림이라 색이 몇 칸에 몰려 뾰족하다. 사진처럼 읽히도록 이웃 칸과 섞는다. 비율 계산에는 쓰지 않는다. */
function smoothHistogram(bins: readonly number[], radius = 6): number[] {
  return bins.map((_, i) => {
    const weights = bins.map((_value, j) => Math.exp(-((i - j) ** 2) / (2 * radius ** 2)));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    return bins.reduce((sum, amount, j) => sum + amount * weights[j]!, 0) / total;
  });
}

/** 양 끝 칸에 몰려 디테일을 구분할 수 없게 된 픽셀의 비율(0~1). */
function getClipping(stops: number): { shadows: number; highlights: number } {
  const exposed = exposeHistogram(SCENE_HISTOGRAM, stops);
  const total = SCENE_HISTOGRAM.reduce((sum, amount) => sum + amount, 0);
  return { shadows: exposed[0]! / total, highlights: exposed[BIN_COUNT - 1]! / total };
}

export { applyExposure, BIN_COUNT, exposeHistogram, getClipping, SCENE_HISTOGRAM, smoothHistogram, toDisplay };
