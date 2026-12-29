import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CurveEndpoints, ToneCurve } from '../ui/tone-curve';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, number>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}));

function getOutputs() {
  return screen.getAllByRole('slider').map(point => Number(point.getAttribute('aria-valuenow')));
}

function getFilterStart(container: HTMLElement) {
  return Number(container.querySelector('feFuncR')?.getAttribute('tableValues')?.split(' ')[0]);
}

describe('ToneCurve', () => {
  it('should start from the preset given by the note', () => {
    const { container } = render(<ToneCurve preset="fade">caption</ToneCurve>);

    expect(getOutputs()).toEqual([20, 34, 54, 77, 100]);
    expect(getFilterStart(container)).toBe(0.2);
    expect(screen.getByRole('button', { name: 'preset.fade' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('figure')).toHaveTextContent('caption');
  });

  it('should move a point with the keyboard and update the picture', async () => {
    const user = userEvent.setup();
    const { container } = render(<ToneCurve />);
    const blackPoint = screen.getByRole('slider', { name: 'point 0' });

    await user.tab();
    await user.tab();
    await user.tab();
    await user.tab();
    expect(blackPoint).toHaveFocus();

    await user.keyboard('{PageUp}{ArrowUp}');
    expect(blackPoint).toHaveAttribute('aria-valuenow', '12');
    expect(getFilterStart(container)).toBe(0.12);
    expect(screen.queryByRole('button', { pressed: true })).not.toBeInTheDocument();

    await user.keyboard('{Home}{ArrowDown}');
    expect(blackPoint).toHaveAttribute('aria-valuenow', '0');
  });

  it('should return to a preset after editing', async () => {
    const user = userEvent.setup();
    render(<ToneCurve preset="s-curve" />);

    screen.getByRole('slider', { name: 'point 50' }).focus();
    await user.keyboard('{End}');
    expect(getOutputs()).toEqual([0, 15, 100, 85, 100]);

    await user.click(screen.getByRole('button', { name: 'preset.linear' }));
    expect(getOutputs()).toEqual([0, 25, 50, 75, 100]);
  });
});

describe('CurveEndpoints', () => {
  it('should cut off dark input when the black point moves sideways', async () => {
    const user = userEvent.setup();
    const { container } = render(<CurveEndpoints />);
    const blackPoint = screen.getByRole('slider', { name: 'blackPoint' });

    blackPoint.focus();
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}');

    expect(blackPoint).toHaveAttribute('aria-valuetext', 'pointValue 10 0');
    const table = container.querySelector('feFuncR')!.getAttribute('tableValues')!.split(' ').map(Number);
    expect(table.slice(0, 11).every(value => value === 0)).toBe(true);
    expect(table[11]).toBeGreaterThan(0);
  });

  it('should start from the endpoint preset given by the note', () => {
    render(<CurveEndpoints preset="clip-white" />);

    expect(screen.getByRole('slider', { name: 'whitePoint' })).toHaveAttribute('aria-valuetext', 'pointValue 85 100');
    expect(screen.getByRole('button', { pressed: true })).toHaveTextContent('preset.clip-white');
  });
});
