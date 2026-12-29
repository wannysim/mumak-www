import { fireEvent, render, screen } from '@testing-library/react';

import { FRAME_RATES, getBlurs, getShutterSpeed } from '../lib/shutter-angle';
import { ShutterAngle } from '../ui/shutter-angle';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, number>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}));

describe('getShutterSpeed', () => {
  // 노트의 환산표와 같은 값이다.
  it.each([
    { fps: 24, quarter: 96, half: 48, full: 24 },
    { fps: 25, quarter: 100, half: 50, full: 25 },
    { fps: 30, quarter: 120, half: 60, full: 30 },
    { fps: 60, quarter: 240, half: 120, full: 60 },
    { fps: 120, quarter: 480, half: 240, full: 120 },
  ])('should match the table in the note at $fps fps', ({ fps, quarter, half, full }) => {
    expect(getShutterSpeed(90, fps)).toBeCloseTo(1 / quarter, 10);
    expect(getShutterSpeed(180, fps)).toBeCloseTo(1 / half, 10);
    expect(getShutterSpeed(360, fps)).toBeCloseTo(1 / full, 10);
  });
});

describe('getBlurs', () => {
  it.each(FRAME_RATES)('should fill angle ÷ 360 of the frame interval at %i fps', fps => {
    for (const angle of [45, 90, 180, 270, 360]) {
      const [first, second] = getBlurs(angle, fps);
      expect(first!.length / (second!.start - first!.start)).toBeCloseTo(angle / 360, 10);
    }
  });

  it('should shorten the blur itself as fps goes up', () => {
    const lengths = FRAME_RATES.map(fps => getBlurs(180, fps)[0]!.length);
    expect(lengths[0]! / lengths[3]!).toBeCloseTo(120 / 24, 10);
    expect(lengths).toEqual(lengths.toSorted((a, b) => b - a));
  });

  it.each(FRAME_RATES)('should leave no gap between frames up to the end of the strip at 360° and %i fps', fps => {
    const blurs = getBlurs(360, fps);
    blurs.forEach(({ start, length }, i) => {
      expect(start + length).toBeCloseTo(blurs[i + 1]?.start ?? 1, 10);
    });
  });
});

describe('ShutterAngle', () => {
  const getRows = () => screen.getAllByRole('listitem').map(row => row.textContent);

  it('should update every fps, the ratio and the sentence when the angle changes', () => {
    render(<ShutterAngle>caption</ShutterAngle>);
    const slider = screen.getByRole('slider', { name: 'angle' });
    expect(slider).toHaveAttribute('aria-valuetext', '180°');
    expect(getRows()).toEqual(['24fpsspeed 48', '30fpsspeed 60', '60fpsspeed 120', '120fpsspeed 240']);
    expect(screen.getByText('180 ÷ 360 = 50%')).toBeInTheDocument();
    expect(screen.getByText('look.half')).toBeInTheDocument();

    fireEvent.change(slider, { target: { value: '360' } });
    expect(getRows()).toEqual(['24fpsspeed 24', '30fpsspeed 30', '60fpsspeed 60', '120fpsspeed 120']);
    expect(screen.getByRole('img', { name: 'disc 360' })).toBeInTheDocument();
    expect(screen.getByText('look.full')).toBeInTheDocument();
    expect(screen.getByRole('figure')).toHaveTextContent('caption');
  });

  it('should draw the opening and the blurs to scale', () => {
    const { container } = render(<ShutterAngle />);
    fireEvent.change(screen.getByRole('slider'), { target: { value: '225' } });

    // 225°는 반지름 47인 원에서 왼쪽 아래 45° 지점이고, 180°를 넘어 큰 호로 돈다.
    expect(screen.getByRole('img').querySelector('path')).toHaveAttribute('d', 'M0 0V-47A47 47 0 1 1 -33.23 33.23z');
    const blurs = [...container.querySelector('li')!.querySelectorAll('.fill-primary')];
    expect(blurs.map(blur => blur.getAttribute('x'))).toEqual(['0%', '25%', '50%', '75%']);
    for (const blur of blurs) expect(parseFloat(blur.getAttribute('width')!)).toBeCloseTo(25 * (225 / 360), 10);
  });

  it.each([
    { angle: 165, look: 'look.short' },
    { angle: 195, look: 'look.long' },
    { angle: 345, look: 'look.long' },
  ])('should describe $angle° as $look', ({ angle, look }) => {
    render(<ShutterAngle />);
    fireEvent.change(screen.getByRole('slider'), { target: { value: String(angle) } });
    expect(screen.getByText(look)).toBeInTheDocument();
  });
});
