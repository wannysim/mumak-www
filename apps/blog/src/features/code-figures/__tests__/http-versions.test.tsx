import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { PROBLEMS, receiveFiles, VERSIONS, type Problem } from '../lib/http-versions';
import { HttpVersions } from '../ui/http-versions';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, number>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}));

type Version = (typeof VERSIONS)[number];

/** 문제가 없을 때보다 늦게 끝난 파일들. */
function getLateFiles(version: Version, problem: Problem) {
  const usual = receiveFiles(version, 'none');
  return receiveFiles(version, problem)
    .filter(({ doneAt }, i) => doneAt > usual[i]!.doneAt)
    .map(({ file }) => file);
}

describe('receiveFiles', () => {
  it('should delay the files behind a slow CSS only in 1.1', () => {
    expect(getLateFiles('1.1', 'slow')).toEqual(['css', 'image', 'js']);
    expect(getLateFiles('2', 'slow')).toEqual(['css']);
    expect(getLateFiles('3', 'slow')).toEqual(['css']);
  });

  it('should delay every file in 2 but only the CSS in 3 when a CSS packet is lost', () => {
    expect(getLateFiles('1.1', 'loss')).toEqual(['css', 'image', 'js']);
    expect(getLateFiles('2', 'loss')).toEqual(['css', 'image', 'js']);
    expect(getLateFiles('3', 'loss')).toEqual(['css']);
  });

  it('should treat 2 and 3 the same until a packet is lost', () => {
    expect(receiveFiles('2', 'none')).toEqual(receiveFiles('3', 'none'));
    expect(receiveFiles('2', 'slow')).toEqual(receiveFiles('3', 'slow'));
  });

  it('should finish at the same time in every version when nothing goes wrong', () => {
    const ends = VERSIONS.map(version => Math.max(...receiveFiles(version, 'none').map(({ doneAt }) => doneAt)));
    expect(new Set(ends).size).toBe(1);
  });

  it('should bring the same packets in 2 and 3 after a loss and hold the other files only in 2', () => {
    const arrivals = (version: Version) =>
      receiveFiles(version, 'loss').map(({ packets }) => packets.map(({ arrivesAt }) => arrivesAt));
    const heldFiles = (version: Version) =>
      receiveFiles(version, 'loss').flatMap(({ file, packets }) => (packets.some(({ isHeld }) => isHeld) ? file : []));

    expect(arrivals('2')).toEqual(arrivals('3'));
    expect(heldFiles('2')).toEqual(['css', 'image', 'js']);
    expect(heldFiles('3')).toEqual(['css']);
  });

  it.each(VERSIONS.flatMap(version => PROBLEMS.map(problem => ({ version, problem }))))(
    'should receive at most one packet per slot in $version with $problem',
    ({ version, problem }) => {
      const slots = receiveFiles(version, problem).flatMap(({ packets }) => packets.map(({ arrivesAt }) => arrivesAt));
      expect(new Set(slots).size).toBe(slots.length);
    }
  );
});

describe('HttpVersions', () => {
  const getRows = (version: Version) =>
    within(screen.getByRole('list', { name: `HTTP/${version}` }))
      .getAllByRole('listitem')
      .map(row => row.textContent);

  it('should compare the late files of all versions for the chosen problem', async () => {
    render(<HttpVersions />);
    expect(getRows('2')).toEqual(['CSS', 'image', 'JS']);

    await userEvent.click(screen.getByRole('button', { name: 'loss' }));
    expect(screen.getByRole('button', { name: 'loss' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'none' })).toHaveAttribute('aria-pressed', 'false');
    expect(getRows('2').every(row => row?.includes('late'))).toBe(true);
    expect(getRows('3')).toEqual([expect.stringContaining('late'), 'imageonTime', 'JSonTime']);
    expect(screen.getByText('why.loss')).toBeInTheDocument();
  });
});
