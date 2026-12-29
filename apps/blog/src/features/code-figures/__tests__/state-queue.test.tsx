import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';

import { applyQueue, STEP, type Update } from '../lib/state-queue';
import { StateQueue } from '../ui/state-queue';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, number>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}));

const VALUE = `setCount(count + ${STEP})`;
const UPDATER = 'setCount(c => c + 1)';

/** 같은 순서의 set 호출을 실제 React에 시켜 본다. */
function RealCounter({ calls }: { calls: string[] }) {
  const [count, setCount] = React.useState(0);
  const handleClick = () => {
    for (const call of calls) {
      if (call === VALUE) setCount(count + STEP);
      else setCount(c => c + 1);
    }
  };
  return <button onClick={handleClick}>{`real ${count}`}</button>;
}

describe('applyQueue', () => {
  it.each([
    [[VALUE, VALUE, VALUE]],
    [[UPDATER, UPDATER, UPDATER]],
    [[VALUE, UPDATER]],
    [[UPDATER, VALUE]],
    [[UPDATER, VALUE, UPDATER, UPDATER]],
  ])('should end with the same state as React for %j', async calls => {
    render(<RealCounter calls={calls} />);
    await userEvent.click(screen.getByRole('button'));

    const queue = calls.map((call): Update => (call === VALUE ? { type: 'value', value: STEP } : { type: 'updater' }));
    expect(screen.getByRole('button')).toHaveTextContent(`real ${applyQueue(0, queue).at(-1)}`);
  });
});

describe('StateQueue', () => {
  const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));
  const getItems = () => within(screen.getByRole('list')).queryAllByRole('listitem');

  it('should keep the screen as it is until the next render', async () => {
    render(<StateQueue />);
    expect(getItems()).toHaveLength(2);
    expect(screen.getByRole('status')).toHaveTextContent('0');

    await click(UPDATER);
    expect(screen.getByRole('status')).toHaveTextContent('0');

    await click('render');
    expect(screen.getByRole('status')).toHaveTextContent('7');
    expect(getItems().map(item => item.textContent)).toEqual(['5→ 5', 'c => c + 1→ 6', 'c => c + 1→ 7']);
  });

  it('should start a new queue from the rendered count', async () => {
    render(<StateQueue />);
    await click('render');
    await click(VALUE);

    expect(getItems().map(item => item.textContent)).toEqual(['11']);
    expect(screen.getByRole('status')).toHaveTextContent('6');
  });

  it('should stop adding when the queue is full and go back to the start', async () => {
    render(<StateQueue />);
    for (let i = 0; i < 4; i++) await click(UPDATER);
    expect(getItems()).toHaveLength(4);

    await click('reset');
    expect(getItems()).toHaveLength(2);
    expect(screen.getByRole('status')).toHaveTextContent('0');
  });
});
