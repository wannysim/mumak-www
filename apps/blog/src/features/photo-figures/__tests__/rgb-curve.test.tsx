import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { RgbCurve } from '../ui/rgb-curve';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, number>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}));

function getMidOutputs(container: HTMLElement) {
  return ['feFuncR', 'feFuncG', 'feFuncB'].map(name =>
    Number(container.querySelector(name)?.getAttribute('tableValues')?.split(' ')[50])
  );
}

describe('RgbCurve', () => {
  it('should move only the selected channels', async () => {
    const user = userEvent.setup();
    const { container } = render(<RgbCurve />);
    expect(screen.getByRole('button', { name: 'channel.red' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'channel.green' })).toHaveAttribute('aria-pressed', 'true');

    screen.getByRole('slider', { name: 'point 50' }).focus();
    await user.keyboard('{PageUp}');
    expect(getMidOutputs(container)).toEqual([0.6, 0.6, 0.5]);

    await user.click(screen.getByRole('button', { name: 'channel.red' }));
    screen.getByRole('slider', { name: 'point 50' }).focus();
    await user.keyboard('{PageDown}{PageDown}');
    expect(getMidOutputs(container)).toEqual([0.6, 0.4, 0.5]);
  });

  it('should always keep one channel selected', async () => {
    const user = userEvent.setup();
    render(<RgbCurve preset="cut-blue" />);
    const blue = screen.getByRole('button', { name: 'channel.blue' });

    await user.click(blue);

    expect(blue).toHaveAttribute('aria-pressed', 'true');
  });
});
