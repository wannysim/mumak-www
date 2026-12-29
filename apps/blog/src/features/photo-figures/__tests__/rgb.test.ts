import { evaluateCurve, toCurve } from '../lib/curve';
import { findRgbPreset, getGrayGradient, moveChannels, RGB_PRESETS, type ChannelCurves } from '../lib/rgb';

const { curves: neutral } = RGB_PRESETS.linear;

function getMidGray(curves: ChannelCurves) {
  const [red, green, blue] = [curves.red, curves.green, curves.blue].map(curve => evaluateCurve(curve, 0.5));
  return { red: red!, green: green!, blue: blue! };
}

describe('moveChannels', () => {
  it('should turn mid gray yellow when red and green rise together', () => {
    const gray = getMidGray(moveChannels(neutral, ['red', 'green'], 2, { x: 0.5, y: 0.6 }));

    expect(gray).toEqual({ red: 0.6, green: 0.6, blue: 0.5 });
  });

  it('should keep the difference between channels that move together', () => {
    const curves = { ...neutral, green: toCurve([0, 0.25, 0.4, 0.75, 1]) };
    const gray = getMidGray(moveChannels(curves, ['red', 'green'], 2, { x: 0.5, y: 0.7 }));

    expect(gray.red - gray.green).toBeCloseTo(0.1, 6);
  });

  it('should stop every channel once the leading one reaches the edge', () => {
    const start = { ...neutral, green: toCurve([0, 0.25, 0.4, 0.75, 1]) };
    const beyondTop = { x: 0.5, y: 1.3 };
    const once = moveChannels(start, ['red', 'green'], 2, beyondTop);
    const twice = moveChannels(once, ['red', 'green'], 2, beyondTop);

    expect(getMidGray(once)).toEqual({ red: 1, green: 0.9, blue: 0.5 });
    expect(twice).toEqual(once);
  });
});

describe('getGrayGradient', () => {
  it('should stay gray until a channel moves', () => {
    expect(getGrayGradient(neutral, 2)).toBe(
      'linear-gradient(to right, rgb(0 0 0), rgb(128 128 128), rgb(255 255 255))'
    );
  });

  it('should tint black blue and white yellow with the blue endpoints', () => {
    expect(getGrayGradient(RGB_PRESETS['cross-process'].curves, 1)).toBe(
      'linear-gradient(to right, rgb(0 0 38), rgb(255 255 217))'
    );
  });
});

describe('findRgbPreset', () => {
  it('should identify a preset and ignore edited curves', () => {
    expect(findRgbPreset(RGB_PRESETS['add-yellow'].curves)).toBe('add-yellow');
    expect(findRgbPreset(moveChannels(neutral, ['blue'], 1, { x: 0.25, y: 0.9 }))).toBeUndefined();
  });
});
