import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Histogram } from '../ui/histogram';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, number | string>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}));

describe('Histogram', () => {
  it('should start from the exposure and clipping state given by the note', () => {
    const { container } = render(
      <Histogram exposure="2" clipping>
        caption
      </Histogram>
    );

    expect(screen.getByRole('slider', { name: 'exposure' })).toHaveValue('2');
    expect(screen.getByRole('button', { name: 'showClipping' })).toHaveAttribute('aria-pressed', 'true');
    expect(container.querySelectorAll('feColorMatrix')).toHaveLength(2);
    expect(screen.getByRole('figure')).toHaveTextContent('caption');
  });

  it('should report clipped pixels when the exposure changes', () => {
    render(<Histogram />);
    const slider = screen.getByRole('slider', { name: 'exposure' });
    expect(screen.getByText('clipped 0 0')).toBeInTheDocument();

    fireEvent.change(slider, { target: { value: '3' } });

    expect(slider).toHaveAttribute('aria-valuetext', 'stops +3');
    expect(screen.queryByText('clipped 0 0')).not.toBeInTheDocument();
  });

  it('should toggle the clipping overlay', async () => {
    const user = userEvent.setup();
    const { container } = render(<Histogram />);
    expect(container.querySelector('feColorMatrix')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'showClipping' }));

    expect(container.querySelectorAll('feColorMatrix')).toHaveLength(2);
  });
});
