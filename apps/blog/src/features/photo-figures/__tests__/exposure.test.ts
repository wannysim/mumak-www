import { applyExposure, exposeHistogram, getClipping, SCENE_HISTOGRAM } from '../lib/exposure';

const sum = (bins: readonly number[]) => bins.reduce((total, amount) => total + amount, 0);

describe('applyExposure', () => {
  it('should keep brightness at 0 stops and be undone by the opposite exposure', () => {
    for (const value of [0, 0.02, 0.3, 0.9]) {
      expect(applyExposure(value, 0)).toBeCloseTo(value, 6);
      expect(applyExposure(applyExposure(value, 1.5), -1.5)).toBeCloseTo(value, 6);
    }
  });
});

describe('exposeHistogram', () => {
  it('should only regroup the distribution at 0 stops', () => {
    exposeHistogram(SCENE_HISTOGRAM, 0).forEach((amount, i) =>
      expect(amount).toBeCloseTo(sum(SCENE_HISTOGRAM.slice(i * 4, i * 4 + 4)), 6)
    );
  });

  it.each([-3, -0.75, 0.25, 3])('should not lose or invent pixels at %s stops', stops => {
    expect(sum(exposeHistogram(SCENE_HISTOGRAM, stops))).toBeCloseTo(sum(SCENE_HISTOGRAM), 6);
  });
});

describe('getClipping', () => {
  it('should clip nothing at 0 stops, highlights when brightened, and shadows when darkened', () => {
    expect(getClipping(0)).toEqual({ shadows: 0, highlights: 0 });
    expect(getClipping(2).highlights).toBeGreaterThan(0.1);
    expect(getClipping(2).shadows).toBe(0);
    // 이 노출에서 검정으로 뭉개지는 것은 나무뿐이고, 나무는 장면의 약 3%다.
    expect(getClipping(-3).shadows).toBeCloseTo(0.034, 2);
    expect(getClipping(-3).highlights).toBe(0);
  });
});
