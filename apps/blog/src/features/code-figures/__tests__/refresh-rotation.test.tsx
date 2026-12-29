import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { replay, SENDERS, type Sender } from '../lib/refresh-rotation';
import { RefreshRotation } from '../ui/refresh-rotation';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, number>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}));

describe('replay', () => {
  it.each<[Sender[]]>([[['attacker', 'tabA']], [['tabA', 'attacker']], [['tabA', 'tabB']]])(
    'should cut the login on the second R1, whoever sent it: %j',
    arrivals => {
      const { lastRequest, issued, isCut } = replay(arrivals, false);
      expect(lastRequest).toEqual({ sender: arrivals[1], token: 1 });
      expect(issued).toBe(2);
      expect(isCut).toBe(true);
    }
  );

  it('should hand the new cookie to the waiting tab when tabs take turns', () => {
    expect(replay(['tabA'], true).held).toEqual({ tabA: 2, tabB: 2, attacker: 1 });
    expect(replay(['tabA', 'tabB'], true)).toMatchObject({ issued: 3, isCut: false });
  });

  it('should still cut the login when the stolen token shows up, even if tabs take turns', () => {
    expect(replay(['tabA', 'tabB', 'attacker'], true).isCut).toBe(true);
    expect(replay(['attacker', 'tabB'], true).isCut).toBe(true);
  });
});

describe('RefreshRotation', () => {
  const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));
  const getTokens = () =>
    within(screen.getByRole('list', { name: 'server' }))
      .getAllByRole('listitem')
      .map(item => item.textContent);

  it('should retire every token and stop taking requests once the login is cut', async () => {
    render(<RefreshRotation />);
    await click('tabA');
    expect(getTokens()).toEqual(['R1 retired', 'R2 active']);

    await click('tabB');
    await click('attacker');
    expect(getTokens()).toEqual(['R1 retired', 'R2 retired']);
    expect(screen.getAllByText('cut')).toHaveLength(3);
    expect(screen.queryByText('arrival 3')).not.toBeInTheDocument();
    for (const name of SENDERS) expect(screen.getByRole('button', { name })).toHaveAttribute('aria-disabled', 'true');
  });

  it('should replay the same order when the switch changes', async () => {
    render(<RefreshRotation />);
    await click('tabA');
    await click('tabB');
    expect(screen.getByText('verdict.reused 1 2')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('switch', { name: 'takeTurns' }));
    expect(screen.getByText('verdict.rotated 2 3')).toBeInTheDocument();
    expect(screen.getAllByText('loggedIn')).toHaveLength(2);

    await click('reset');
    expect(getTokens()).toEqual(['R1 active']);
    expect(screen.getByRole('switch')).toBeChecked();
  });

  it('should show the attacker getting in only after its request arrives first', async () => {
    render(<RefreshRotation />);
    expect(screen.getByText('stolen')).toBeInTheDocument();
    await click('attacker');
    expect(screen.getByText('intruded')).toBeInTheDocument();
  });
});
