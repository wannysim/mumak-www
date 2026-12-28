import { CURVE_INPUTS, evaluateCurve, findPreset, sampleCurve, TONE_CURVE_PRESETS } from '../lib/curve';

describe('evaluateCurve', () => {
  it('should leave every brightness unchanged with the linear preset', () => {
    for (const input of [0, 0.1, 0.37, 0.5, 0.93, 1]) {
      expect(evaluateCurve(TONE_CURVE_PRESETS.linear, input)).toBeCloseTo(input, 6);
    }
  });

  it.each(Object.entries(TONE_CURVE_PRESETS))('should pass through every control point of %s', (_, outputs) => {
    CURVE_INPUTS.forEach((input, i) => expect(evaluateCurve(outputs, input)).toBeCloseTo(outputs[i]!, 6));
  });

  it('should darken shadows and brighten highlights with the S-curve', () => {
    expect(evaluateCurve(TONE_CURVE_PRESETS['s-curve'], 0.2)).toBeLessThan(0.2);
    expect(evaluateCurve(TONE_CURVE_PRESETS['s-curve'], 0.8)).toBeGreaterThan(0.8);
  });

  it('should stay between neighbouring points when they zigzag', () => {
    const outputs = [0, 1, 0, 1, 0];
    const samples = sampleCurve(outputs, 200);

    expect(Math.min(...samples)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...samples)).toBeLessThanOrEqual(1);
  });
});

describe('findPreset', () => {
  it('should identify a preset and ignore edited curves', () => {
    expect(findPreset(TONE_CURVE_PRESETS.fade)).toBe('fade');
    expect(findPreset([0.2, 0.34, 0.54, 0.77, 0.9])).toBeUndefined();
  });
});
