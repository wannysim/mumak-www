import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  APERTURES,
  FOCAL_LENGTHS,
  getBackgroundBlur,
  getDistance,
  getMagnification,
  getSharpRange,
  SENSOR_WIDTH,
  SHARP_LIMIT,
} from '../lib/depth-of-field';
import { DepthOfField } from '../ui/depth-of-field';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, number | string>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}));

const toShot = (focal: number, keepsSize: boolean, aperture = 2.8) => ({
  focal,
  aperture,
  distance: getDistance(focal, keepsSize),
});
const getDepth = (shot: ReturnType<typeof toShot>) => {
  const { near, far } = getSharpRange(shot);
  return far - near;
};

describe('depth of field', () => {
  it('should match the sharp range the note gives for a person 3m away at f/2.8', () => {
    const wide = getSharpRange(toShot(24, false));
    expect(wide.near / 1000).toBeCloseTo(2.1, 1);
    expect(wide.far / 1000).toBeCloseTo(5.3, 1);
    expect(getDepth(toShot(200, false)) / 10).toBeCloseTo(3.5, 1);
  });

  it.each([
    { focal: 24, aperture: 2.8, distance: 960, depth: 27, blur: 0.6 },
    { focal: 200, aperture: 2.8, distance: 8000, depth: 26, blur: 5.1 },
    { focal: 24, aperture: 8, distance: 960, depth: 88, blur: 0.2 },
    { focal: 200, aperture: 8, distance: 8000, depth: 75, blur: 1.8 },
  ])(
    'should match the note for the upper body at $focal mm f/$aperture',
    ({ focal, aperture, distance, depth, blur }) => {
      const shot = toShot(focal, true, aperture);
      expect(shot.distance).toBe(distance);
      expect(Math.round(getDepth(shot) / 10)).toBe(depth);
      expect((getBackgroundBlur(shot) * 100).toFixed(1)).toBe(blur.toFixed(1));
    }
  );

  it.each(APERTURES)('should change only the blur when the person keeps the same size at f/%s', aperture => {
    const shots = FOCAL_LENGTHS.map(focal => toShot(focal, true, aperture));
    const depths = shots.map(getDepth);

    for (const shot of shots) expect(getMagnification(shot)).toBeCloseTo(1 / 39, 10);
    expect(Math.max(...depths) / Math.min(...depths)).toBeLessThan(1.2);
    expect(getBackgroundBlur(shots.at(-1)!) / getBackgroundBlur(shots[0]!)).toBeCloseTo(200 / 24, 5);
  });

  it('should be endless exactly when a distant point stays within the sharp limit', () => {
    const shots = [false, true].flatMap(keepsSize =>
      FOCAL_LENGTHS.flatMap(focal => APERTURES.map(aperture => toShot(focal, keepsSize, aperture)))
    );
    const endless = shots.filter(shot => getSharpRange(shot).far === Infinity);

    expect(endless).toEqual([toShot(24, false, 8)]);
    expect(shots.filter(shot => getBackgroundBlur(shot) * SENSOR_WIDTH <= SHARP_LIMIT)).toEqual(endless);
  });
});

describe('DepthOfField', () => {
  const setSlider = (name: string, value: number) =>
    fireEvent.change(screen.getByRole('slider', { name }), { target: { value } });

  it('should compare the longest lens with 24mm before and after matching the size', async () => {
    render(<DepthOfField>caption</DepthOfField>);
    expect(screen.getByRole('figure')).toHaveTextContent('caption');
    expect(screen.getByText('3.2m')).toBeInTheDocument();
    expect(screen.queryByText(/^reference/)).not.toBeInTheDocument();

    setSlider('focal', 5);
    expect(screen.getByRole('slider', { name: 'focal' })).toHaveAttribute('aria-valuetext', '200mm');
    expect(screen.getByText('3.5cm')).toBeInTheDocument();
    expect(screen.getByText('reference 24 3.2m')).toBeInTheDocument();
    expect(screen.getByText('samePlace')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('switch', { name: 'keepSize' }));
    expect(screen.getByRole('img', { name: 'ruler 8' })).toBeInTheDocument();
    expect(screen.getByText('26cm')).toBeInTheDocument();
    expect(screen.getByText('reference 24 27cm')).toBeInTheDocument();
    expect(screen.getByText('ofWidth 5.1%')).toBeInTheDocument();
    expect(screen.getByText('reference 24 0.6%')).toBeInTheDocument();
    expect(screen.getByText('sameSize')).toBeInTheDocument();
  });

  it('should draw the blur and the sharp range to scale', () => {
    render(<DepthOfField />);
    setSlider('focal', 3);
    const shot = toShot(85, false);

    // 사진은 폭 320에 점의 반지름 1을 더해 그리고, 거리 자는 1m가 29다.
    const light = screen.getByRole('img', { name: 'photo' }).querySelector('circle')!;
    expect(Number(light.getAttribute('r'))).toBeCloseTo(1 + (getBackgroundBlur(shot) * 320) / 2, 5);
    const band = screen.getByRole('img', { name: 'ruler 3' }).querySelector('rect')!;
    expect(Number(band.getAttribute('width'))).toBeCloseTo((getDepth(shot) / 1000) * 29, 5);
  });

  it('should mark a range that runs off the ruler and say when it never ends', () => {
    render(<DepthOfField />);
    const ruler = screen.getByRole('img', { name: 'ruler 3' });
    expect(ruler.textContent).not.toMatch(/[→∞]/);

    setSlider('aperture', 4);
    expect(ruler).toHaveTextContent('→');
    expect(screen.getByText('21.1m')).toBeInTheDocument();

    setSlider('aperture', 5);
    expect(ruler).toHaveTextContent('∞');
    expect(screen.getByText('endless 1.3m')).toBeInTheDocument();
  });
});
