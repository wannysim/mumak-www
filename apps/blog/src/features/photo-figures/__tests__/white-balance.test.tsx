import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { correctLight, getCast, getChromaticity, KELVIN, LIGHTS } from '../lib/white-balance';
import { WhiteBalance } from '../ui/white-balance';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

const ENTERED = Array.from(
  { length: (KELVIN.max - KELVIN.min) / KELVIN.step + 1 },
  (_, i) => KELVIN.min + i * KELVIN.step
);

describe('getChromaticity', () => {
  // 플랑크 법칙을 CIE 1931 등색함수로 적분해 구한 값
  it.each([
    [3000, 0.436, 0.405],
    [5500, 0.332, 0.341],
    [8000, 0.295, 0.305],
    [12000, 0.272, 0.278],
  ])('should follow the black-body locus at %sK', (kelvin, x, y) => {
    expect(Math.abs(getChromaticity(kelvin).x - x)).toBeLessThan(0.002);
    expect(Math.abs(getChromaticity(kelvin).y - y)).toBeLessThan(0.002);
  });
});

describe('correctLight', () => {
  // 같은 적분으로 구한 빛의 색을 선형 sRGB에서 나눈 값
  it.each([
    { light: 3000, entered: 5500, expected: [1, 0.568, 0.205] },
    { light: 8000, entered: 5500, expected: [0.578, 0.711, 1] },
    { light: 8000, entered: 3000, expected: [0.118, 0.256, 1] },
  ])('should color $light K light entered as $entered K', ({ light, entered, expected }) => {
    correctLight(light, entered).forEach((channel, i) => {
      expect(Math.abs(channel - expected[i]!)).toBeLessThan(0.01);
    });
  });

  it.each(Object.values(LIGHTS))('should turn gray neutral only when %sK light is entered as it is', light => {
    expect(ENTERED).toContain(light);
    expect(correctLight(light, light)).toEqual([1, 1, 1]);

    for (const entered of ENTERED) {
      const expected = entered === light ? 'neutral' : entered > light ? 'warm' : 'cool';
      expect(getCast(correctLight(light, entered))).toBe(expected);
    }
  });

  it.each(Object.values(LIGHTS))('should get steadily warmer as the value goes up under %sK light', light => {
    const warmth = ENTERED.map(entered => {
      const [red, , blue] = correctLight(light, entered);
      return red - blue;
    });
    expect(warmth).toEqual(warmth.toSorted((a, b) => a - b));
    expect(new Set(warmth).size).toBe(ENTERED.length);
  });
});

describe('WhiteBalance', () => {
  /** 보정 전과 보정 후 사진에 입힌 [빨강, 초록, 파랑]. */
  const getColors = (container: HTMLElement) =>
    [...container.querySelectorAll('feColorMatrix')].map(matrix => {
      const values = matrix.getAttribute('values')!.trim().split(/\s+/).map(Number);
      return [values[0]!, values[6]!, values[12]!];
    });

  it('should change only the corrected photo when another value is entered', () => {
    const { container } = render(<WhiteBalance>caption</WhiteBalance>);
    const slider = screen.getByRole('slider', { name: /entered/ });
    const before = correctLight(LIGHTS.shade, 5500);
    expect(getColors(container)).toEqual([before, [1, 1, 1]]);
    expect(screen.getByText('verdict.neutral')).toBeInTheDocument();
    expect(screen.getByRole('figure')).toHaveTextContent('caption');

    fireEvent.change(slider, { target: { value: '10000' } });

    expect(slider).toHaveAttribute('aria-valuetext', '10000K');
    expect(screen.getByText('verdict.warm')).toBeInTheDocument();
    expect(getColors(container)).toEqual([before, correctLight(LIGHTS.shade, 10000)]);
  });

  it('should multiply the light in linear color', () => {
    const { container } = render(<WhiteBalance />);
    for (const filter of container.querySelectorAll('filter')) {
      expect(filter).toHaveAttribute('color-interpolation-filters', 'linearRGB');
    }
  });

  it('should give the opposite cast for the same value when the light changes', async () => {
    render(<WhiteBalance />);
    fireEvent.change(screen.getByRole('slider'), { target: { value: '5500' } });
    expect(screen.getByText('verdict.cool')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /lamp/ }));

    expect(screen.getByRole('button', { name: /lamp/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('slider')).toHaveValue('5500');
    expect(screen.getByText('verdict.warm')).toBeInTheDocument();
  });
});
