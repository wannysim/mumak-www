import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Mock } from 'vitest';

import { ImageLibrary } from '../image-library';

const asset = 'a'.repeat(64);
const file = (extension: string, bytes = 1024) => ({
  key: `blog/${asset}/content-v1/image.${extension}`,
  bytes,
  modifiedAt: '2026-09-18T00:00:00.000Z',
  url: `https://img.wannysim.com/blog/${asset}/content-v1/image.${extension}`,
});
const response = (files: ReturnType<typeof file>[], cursor: string | null = null) => ({
  ok: true,
  json: async () => ({ files, cursor }),
});
let fetchMock: Mock;
beforeEach(() => {
  fetchMock = vi.fn();
  Object.defineProperty(global, 'fetch', { configurable: true, value: fetchMock });
});
afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(global, 'fetch');
});

it('merges pages without counting renditions as images and browses the actual folder path', async () => {
  const user = userEvent.setup();
  fetchMock
    .mockResolvedValueOnce(response([file('jpg')], 'next+/='))
    .mockResolvedValueOnce(response([file('jpg'), file('webp')]));
  render(<ImageLibrary onSessionExpired={vi.fn()} />);
  expect(await screen.findByText('1장 · 1개 파일 · 1.0 KiB (불러온 기준)')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '더 불러오기' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: '더 불러오기' })).not.toBeInTheDocument());
  expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/images/library?cursor=next%2B%2F%3D');
  await user.click(screen.getByRole('button', { name: `${asset} 폴더 열기` }));
  await user.click(screen.getByRole('button', { name: 'content-v1 폴더 열기' }));
  expect(screen.getByText('1장 · 2개 파일 · 2.0 KiB')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'image.jpg 새 창에서 보기' })).toHaveAttribute('href', file('jpg').url);
  expect(screen.getByRole('textbox', { name: 'image.webp 공개 주소' })).toHaveValue(file('webp').url);
  await user.click(screen.getByRole('button', { name: 'image.webp 주소 복사' }));
  expect(await navigator.clipboard.readText()).toBe(file('webp').url);
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('denied'));
  await user.click(screen.getByRole('button', { name: 'image.jpg 주소 복사' }));
  expect(screen.getByText('복사하지 못했습니다. 아래 주소를 직접 복사하세요.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /^blog$/ }));
  expect(screen.getByRole('button', { name: `${asset} 폴더 열기` })).toBeVisible();
  fetchMock.mockResolvedValueOnce(response([]));
  await user.click(screen.getByRole('button', { name: '새로고침' }));
  expect(await screen.findByText('이 폴더에 저장된 이미지가 없습니다.')).toBeInTheDocument();
});

it('retries failed pagination without losing already loaded files', async () => {
  const user = userEvent.setup();
  fetchMock
    .mockResolvedValueOnce(response([file('jpg')], 'next'))
    .mockResolvedValueOnce({ ok: false })
    .mockResolvedValueOnce(response([file('webp')]));
  render(<ImageLibrary onSessionExpired={vi.fn()} />);
  await user.click(await screen.findByRole('button', { name: '더 불러오기' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('이미지 목록을 불러오지 못했습니다.');
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  expect(screen.getAllByText('1장 · 2개 파일 · 2.0 KiB')).toHaveLength(2);
});

it('returns to login for an expired session without consuming the response body', async () => {
  const expired = vi.fn();
  const json = vi.fn();
  fetchMock.mockResolvedValueOnce({ status: 401, json });
  render(<ImageLibrary onSessionExpired={expired} />);
  await waitFor(() => expect(expired).toHaveBeenCalledTimes(1));
  expect(json).not.toHaveBeenCalled();
});

it('aborts an outstanding request when navigating away', async () => {
  fetchMock.mockImplementation(
    (_url, { signal }) =>
      new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))))
  );
  const { unmount } = render(<ImageLibrary onSessionExpired={vi.fn()} />);
  expect(screen.getByRole('status')).toHaveTextContent('불러오는 중');
  unmount();
  expect(fetchMock.mock.calls[0]?.[1].signal.aborted).toBe(true);
});

it('handles an empty filtered page that has more results', async () => {
  fetchMock.mockResolvedValue(response([], 'next'));
  render(<ImageLibrary onSessionExpired={vi.fn()} />);
  expect(await screen.findByText('아직 표시할 이미지가 없습니다. 더 불러와 주세요.')).toBeInTheDocument();
});

it('distinguishes initial loading from refresh, pagination and retry while guarding each request', async () => {
  const user = userEvent.setup();
  let finish!: (value: ReturnType<typeof response> | { ok: false }) => void;
  fetchMock.mockImplementation(
    () =>
      new Promise(resolve => {
        finish = resolve;
      })
  );
  render(<ImageLibrary onSessionExpired={vi.fn()} />);
  const refresh = screen.getByRole('button', { name: '새로고침' });
  expect(refresh).toBeDisabled();
  expect(refresh).toHaveAttribute('aria-busy', 'false');
  await act(async () => finish(response([file('jpg')], 'next')));
  await user.click(refresh);
  expect(refresh).toHaveAccessibleName('새로고침 중…');
  expect(refresh).toHaveFocus();
  fireEvent.click(refresh);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  await act(async () => finish(response([file('jpg')], 'next')));
  const more = screen.getByRole('button', { name: '더 불러오기' });
  await user.click(more);
  expect(more).toHaveAccessibleName('더 불러오는 중…');
  expect(refresh).toHaveAttribute('aria-busy', 'false');
  expect(refresh).toBeDisabled();
  fireEvent.click(more);
  expect(fetchMock).toHaveBeenCalledTimes(3);
  await act(async () => finish({ ok: false }));
  const retry = screen.getByRole('button', { name: '다시 시도' });
  await user.click(retry);
  expect(retry).toHaveFocus();
  expect(retry).toHaveAccessibleName('재시도 중…');
  fireEvent.click(retry);
  expect(fetchMock).toHaveBeenCalledTimes(4);
  expect(fetchMock.mock.calls[3]?.[0]).toBe('/api/images/library?cursor=next');
  await act(async () => finish(response([file('webp')])));
  expect(retry).not.toBeInTheDocument();
  expect(refresh).toHaveFocus();
});
