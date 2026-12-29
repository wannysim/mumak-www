import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  BUILDING_GAP,
  getHeightRatio,
  getScale,
  getViewSlope,
  MAX_GROWTH,
  METHODS,
  START,
  takeShot,
} from '../lib/subject-distance';
import { SubjectDistance } from '../ui/subject-distance';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, number | string>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}));

const GROWTHS = [1, 2, 5.5, MAX_GROWTH];

/** 그려진 사진에서 잰 건물 높이 ÷ 인물 키. 건물은 실제로 2배 높다. */
function getDrawnRatio() {
  const [, building, person] = [...screen.getByRole('img', { name: 'photo' }).querySelectorAll('g')].map(({ style }) =>
    Number(style.transform.match(/scale\((.+)\)/)?.[1])
  );
  return (2 * building!) / person!;
}

describe('takeShot', () => {
  it('should reach the distances of the note: 11m and 21m when zooming, 1m and 11m when walking', () => {
    expect(takeShot('zoom', MAX_GROWTH)).toEqual({ distance: 11, focalLength: 132 });
    expect(takeShot('walk', MAX_GROWTH)).toEqual({ distance: 1, focalLength: 12 });
    expect(11 + BUILDING_GAP).toBe(21);
    expect(1 + BUILDING_GAP).toBe(11);
  });

  it.each(GROWTHS)('should make the person %s times bigger with either method', growth => {
    const before = getScale(START.distance, START.focalLength);
    for (const method of METHODS) {
      const { distance, focalLength } = takeShot(method, growth);
      expect(getScale(distance, focalLength)).toBeCloseTo(before * growth);
    }
  });
});

describe('getScale', () => {
  it('should keep the size when both the distance and the focal length double', () => {
    expect(getScale(4, 70)).toBe(getScale(2, 35));
  });
});

describe('getHeightRatio', () => {
  it('should not change when only the focal length changes', () => {
    const ratios = GROWTHS.map(growth => getHeightRatio(takeShot('zoom', growth)));
    for (const ratio of ratios) expect(ratio).toBeCloseTo((2 * 11) / 21);
  });

  it('should depend only on the distance when the person stays the same size', () => {
    // 거리 1m당 12mm를 쓰면 인물 크기가 같다. 건물은 실제로 인물의 2배 높이다.
    for (const distance of [1, 2, 5, 11]) {
      expect(getHeightRatio({ distance, focalLength: 12 * distance })).toBeCloseTo((2 * distance) / (distance + 10));
    }
  });
});

describe('getViewSlope', () => {
  it('should cover the 36mm sensor width at any distance', () => {
    expect(2 * getViewSlope(50) * getScale(7, 50) * 7).toBeCloseTo(36);
    expect((2 * Math.atan(getViewSlope(50)) * 180) / Math.PI).toBeCloseTo(39.6, 1);
  });
});

describe('SubjectDistance', () => {
  it('should shrink the building only when walking closer', async () => {
    render(<SubjectDistance>caption</SubjectDistance>);
    expect(screen.getByRole('figure')).toHaveTextContent('caption');
    expect(screen.getByText('ratio 1.05')).toBeInTheDocument();
    expect(getDrawnRatio()).toBeCloseTo(1.05);

    await userEvent.click(screen.getByRole('button', { name: 'walk' }));

    expect(screen.getByRole('button', { name: 'walk' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'zoom' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('ratio 0.18')).toBeInTheDocument();
    expect(getDrawnRatio()).toBeCloseTo(0.18);
    expect(screen.getByText('person 1.0')).toBeInTheDocument();
    expect(screen.getByText('building 11.0')).toBeInTheDocument();
    expect(screen.getByText('why.walk 0.18')).toBeInTheDocument();
  });

  it('should not claim a difference at the starting point, where both photos are the same', async () => {
    render(<SubjectDistance />);
    fireEvent.change(screen.getByRole('slider', { name: 'size' }), { target: { value: '1' } });

    for (const method of METHODS) {
      await userEvent.click(screen.getByRole('button', { name: method }));
      expect(screen.getByText('ratio 1.05')).toBeInTheDocument();
      expect(screen.getByText('why.start 1.05')).toBeInTheDocument();
    }
  });

  it('should keep the ratio while zooming with the slider', () => {
    render(<SubjectDistance />);
    const slider = screen.getByRole('slider', { name: 'size' });

    fireEvent.change(slider, { target: { value: '2' } });

    expect(slider).toHaveAttribute('aria-valuetext', 'shot 24 11.0');
    expect(screen.getByText('ratio 1.05')).toBeInTheDocument();
  });
});
