import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { PROGRAMS, trace } from '../lib/event-loop';
import { EventLoopSteps } from '../ui/event-loop-steps';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, string>) =>
    values ? `${key} ${Object.values(values).join(' ')}`.trim() : key,
}));

function renderFigure() {
  const { container } = render(
    <EventLoopSteps example="one-task">
      <pre>
        <code>
          {[1, 2, 3, 4, 5].map(line => (
            <span key={line} className="code-line">
              {line}
            </span>
          ))}
        </code>
      </pre>
    </EventLoopSteps>
  );
  return { user: userEvent.setup(), activeLines: () => container.querySelectorAll('.code-line[data-active]') };
}

describe('EventLoopSteps', () => {
  it('should mark only the running line and show where its callback waits', async () => {
    const { user, activeLines } = renderFigure();
    expect(activeLines()).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'next' }));
    expect(activeLines()).toHaveLength(1);
    expect(activeLines()[0]).toHaveTextContent('1');
    expect(within(screen.getByRole('list', { name: 'tasks' })).getByText('timer → A')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'next' }));
    expect(activeLines()).toHaveLength(1);
    expect(activeLines()[0]).toHaveTextContent('5');
  });

  it('should go back a step and stay put at the start', async () => {
    const { user } = renderFigure();
    await user.click(screen.getByRole('button', { name: 'next' }));
    await user.click(screen.getByRole('button', { name: 'previous' }));
    await user.click(screen.getByRole('button', { name: 'previous' }));

    expect(screen.getByText('why.start')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'previous' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('should print the whole output at the end and start over', async () => {
    const { user } = renderFigure();
    const last = trace(PROGRAMS['one-task']).length - 1;
    for (let i = 0; i < last; i++) await user.click(screen.getByRole('button', { name: 'next' }));
    expect(screen.getByRole('status')).toHaveTextContent('A B C');

    await user.click(screen.getByRole('button', { name: 'restart' }));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});
