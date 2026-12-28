import { evaluateCurve, movePoint, sampleCurve, toCurve } from '../lib/curve';

const LINEAR = toCurve([0, 0.25, 0.5, 0.75, 1]);
const S_CURVE = toCurve([0, 0.15, 0.5, 0.85, 1]);

describe('evaluateCurve', () => {
  it('should leave every brightness unchanged on a straight line', () => {
    for (const input of [0, 0.1, 0.37, 0.5, 0.93, 1]) {
      expect(evaluateCurve(LINEAR, input)).toBeCloseTo(input, 6);
    }
  });

  it('should pass through every control point', () => {
    S_CURVE.forEach(point => expect(evaluateCurve(S_CURVE, point.x)).toBeCloseTo(point.y, 6));
  });

  it('should darken shadows and brighten highlights with the S-curve', () => {
    expect(evaluateCurve(S_CURVE, 0.2)).toBeLessThan(0.2);
    expect(evaluateCurve(S_CURVE, 0.8)).toBeGreaterThan(0.8);
  });

  it('should stay between neighbouring points when they zigzag', () => {
    const samples = sampleCurve(toCurve([0, 1, 0, 1, 0]), 200);

    expect(Math.min(...samples)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...samples)).toBeLessThanOrEqual(1);
  });

  it('should hold the endpoint output beyond endpoints pulled inwards', () => {
    const curve = [
      { x: 0.2, y: 0.1 },
      { x: 0.8, y: 0.9 },
    ];

    expect(evaluateCurve(curve, 0.05)).toBe(0.1);
    expect(evaluateCurve(curve, 0.95)).toBe(0.9);
    expect(evaluateCurve(curve, 0.5)).toBeCloseTo(0.5, 6);
  });
});

describe('movePoint', () => {
  it('should move middle points only up and down', () => {
    expect(movePoint(LINEAR, 2, { x: 0.9, y: 0.7 })[2]).toEqual({ x: 0.5, y: 0.7 });
  });

  it('should keep endpoints inside the plot and off their neighbours', () => {
    expect(movePoint(LINEAR, 0, { x: 0.6, y: -1 })[0]).toEqual({ x: 0.2, y: 0 });
    expect(movePoint(LINEAR, 4, { x: 0.1, y: 2 })[4]).toEqual({ x: 0.8, y: 1 });
  });
});
