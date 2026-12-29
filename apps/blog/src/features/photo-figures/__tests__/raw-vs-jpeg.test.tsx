import { fireEvent, render, screen } from '@testing-library/react';

import { countSteps, getSkyBands, MAX_LIFT, type Format } from '../lib/raw-vs-jpeg';
import { RawVsJpeg } from '../ui/raw-vs-jpeg';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, number | string>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}));

/** 이웃한 띠의 밝기 차이 가운데 가장 큰 값. 클수록 줄무늬가 뚜렷하다. */
function getLargestGap(format: Format, stops: number) {
  const shades = getSkyBands(format, stops).map(({ shade }) => shade);
  return Math.max(...shades.slice(1).map((shade, i) => shade - shades[i]!));
}

describe('countSteps', () => {
  // 노트 본문은 137을 약 140, 71을 약 70으로 적는다.
  it.each([
    { stops: 2, jpeg: 137, raw: 4096 },
    { stops: 3, jpeg: 100, raw: 2048 },
    { stops: 4, jpeg: 71, raw: 1024 },
    { stops: 5, jpeg: 50, raw: 512 },
  ])('should leave $jpeg steps in JPEG and $raw in RAW $stops stops below white', ({ stops, jpeg, raw }) => {
    expect(countSteps('jpeg', stops)).toBe(jpeg);
    expect(countSteps('raw', stops)).toBe(raw);
  });
});

describe('getSkyBands', () => {
  it('should look the same in both formats before lifting', () => {
    expect(getSkyBands('jpeg', 0).map(({ shade }) => shade)).toEqual(getSkyBands('raw', 0).map(({ shade }) => shade));
    expect(getLargestGap('jpeg', 0)).toBe(1);
  });

  it.each([0, 2.5, MAX_LIFT])('should draw every saved JPEG step as one band at +%s stops', stops => {
    expect(getSkyBands('jpeg', stops)).toHaveLength(countSteps('jpeg', MAX_LIFT));
  });

  it('should open wider gaps in JPEG than in RAW as the sky is lifted', () => {
    expect(getLargestGap('jpeg', 2.5)).toBeGreaterThan(5);
    expect(getLargestGap('raw', 2.5)).toBeLessThanOrEqual(2);
    expect(getLargestGap('jpeg', MAX_LIFT)).toBeGreaterThan(3 * getLargestGap('raw', MAX_LIFT));
  });

  it('should show that RAW is saved in steps too, in the darkest part of the fully lifted sky', () => {
    expect(getLargestGap('raw', MAX_LIFT)).toBe(7);
  });
});

describe('RawVsJpeg', () => {
  it('should lift both skies while the saved step counts stay the same', () => {
    render(<RawVsJpeg>caption</RawVsJpeg>);
    const slider = screen.getByRole('slider', { name: 'lift' });
    const countBands = () => screen.getAllByRole('img').map(sky => sky.querySelectorAll('rect').length);
    expect(countBands()).toEqual([50, 50]);
    expect(screen.getByText('same')).toBeInTheDocument();

    fireEvent.change(slider, { target: { value: '2' } });
    expect(screen.getByText('holds')).toBeInTheDocument();

    fireEvent.change(slider, { target: { value: '5' } });
    expect(slider).toHaveAttribute('aria-valuetext', 'stops 5');
    expect(screen.getByText('banded')).toBeInTheDocument();
    const [jpeg, raw] = countBands();
    expect(jpeg).toBe(50);
    expect(raw).toBeGreaterThan(200);
    expect(screen.getByText('steps 256 50')).toBeInTheDocument();
    expect(screen.getByText('steps 16384 512')).toBeInTheDocument();
    expect(screen.getByRole('figure')).toHaveTextContent('caption');
  });
});
