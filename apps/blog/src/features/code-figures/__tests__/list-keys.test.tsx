import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';

import { ListKeys } from '../ui/list-keys';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, string>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}));

const INDEX = 'key={i}';
const ID = 'key={todo.id}';

/** 실제 페이지처럼 서버 HTML에 붙인다. 서버가 그린 입력칸은 새로 만든 입력칸과 달리 defaultValue를 따라 바뀐다. */
function hydrateFigure() {
  const container = document.body.appendChild(document.createElement('div'));
  container.innerHTML = renderToString(<ListKeys />);
  render(<ListKeys />, { container, hydrate: true });
}

const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));

/** 줄마다 [이름, 입력칸에 실제로 든 값, 주인이 다르다는 표시]. */
function readRows(title: string) {
  return within(screen.getByRole('list', { name: title }))
    .getAllByRole('listitem')
    .map(row => [
      within(row).getByText(/^name\./).textContent,
      within(row).getByRole<HTMLInputElement>('textbox').value,
      within(row).queryByText(/^stray/)?.textContent,
    ]);
}

const getFirstInput = (title: string) => within(screen.getByRole('list', { name: title })).getAllByRole('textbox')[0]!;

const MILK = ['name.milk', 'memo.milk', undefined];
const CLEAN = ['name.clean', 'memo.clean', undefined];
const RUN = ['name.run', 'memo.run', undefined];

describe('ListKeys', () => {
  beforeEach(hydrateFigure);

  it('should leave the notes behind only in the index list when the first todo is removed', async () => {
    expect(readRows(INDEX)).toEqual([MILK, CLEAN, RUN]);
    expect(readRows(ID)).toEqual([MILK, CLEAN, RUN]);

    await click('removeFirst');
    expect(readRows(INDEX)).toEqual([
      ['name.clean', 'memo.milk', 'stray name.milk'],
      ['name.run', 'memo.clean', 'stray name.clean'],
    ]);
    expect(readRows(ID)).toEqual([CLEAN, RUN]);
  });

  it('should move the notes with their todos only in the id list when reversed', async () => {
    await click('reverse');
    expect(readRows(INDEX)).toEqual([
      ['name.run', 'memo.milk', 'stray name.milk'],
      CLEAN,
      ['name.milk', 'memo.run', 'stray name.run'],
    ]);
    expect(readRows(ID)).toEqual([RUN, CLEAN, MILK]);
  });

  it('should treat a typed note as belonging to the todo it was typed for', async () => {
    await click('removeFirst');
    await userEvent.clear(getFirstInput(INDEX));
    await userEvent.type(getFirstInput(INDEX), 'mine');
    expect(readRows(INDEX)[0]).toEqual(['name.clean', 'mine', undefined]);

    await click('reverse');
    expect(readRows(INDEX)[0]).toEqual(['name.run', 'mine', 'stray name.clean']);
  });

  it('should keep the last todo', async () => {
    for (let i = 0; i < 3; i++) await click('removeFirst');
    expect(readRows(ID)).toEqual([RUN]);
    expect(screen.getByRole('button', { name: 'removeFirst' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('should bring every todo and note back on reset, even a rewritten one', async () => {
    await click('removeFirst');
    await userEvent.type(getFirstInput(INDEX), ' mine');
    await userEvent.type(getFirstInput(ID), ' mine');

    await click('reset');
    expect(readRows(INDEX)).toEqual([MILK, CLEAN, RUN]);
    expect(readRows(ID)).toEqual([MILK, CLEAN, RUN]);
  });
});
