import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { blockMainThread, LANES } from '../lib/render-pipeline';
import { RenderPipeline } from '../ui/render-pipeline';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('../lib/render-pipeline', async importOriginal => ({
  ...(await importOriginal<typeof import('../lib/render-pipeline')>()),
  blockMainThread: vi.fn(),
}));

const getSwitch = () => screen.getByRole('switch', { name: 'move' });

describe('blockMainThread', () => {
  it('should not return before the given time has passed', async () => {
    const actual = await vi.importActual<typeof import('../lib/render-pipeline')>('../lib/render-pipeline');
    const start = performance.now();
    actual.blockMainThread(30);
    expect(performance.now() - start).toBeGreaterThanOrEqual(30);
  });
});

describe('RenderPipeline', () => {
  it.each(LANES)('should move the $property box by its $property', ({ property, animation }) => {
    const { container } = render(<RenderPipeline />);
    expect(animation).toContain(`[render-pipeline-${property}_`);
    expect(container.querySelector('style')).toHaveTextContent(
      `@keyframes render-pipeline-${property} { to { ${property}:`
    );
  });

  it('should wait for the reader before moving, and stop again', async () => {
    const { container } = render(<RenderPipeline />);
    const getPaused = () => container.querySelectorAll('[class*="animation-play-state:paused"]');
    expect(getPaused()).toHaveLength(2);

    await userEvent.click(getSwitch());
    expect(getPaused()).toHaveLength(0);

    await userEvent.click(getSwitch());
    expect(getPaused()).toHaveLength(2);
  });

  it('should say it is blocking before the main thread is blocked, then explain', async () => {
    let shownWhenBlocked: string | null = null;
    vi.mocked(blockMainThread).mockImplementation(() => {
      shownWhenBlocked = screen.getByText('blocking').textContent;
    });
    render(<RenderPipeline />);

    await userEvent.click(screen.getByRole('button', { name: 'block' }));
    expect(getSwitch()).toBeChecked();
    expect(screen.getByText('mainBlocked')).toBeInTheDocument();

    expect(await screen.findByText('done')).toBeInTheDocument();
    expect(shownWhenBlocked).toBe('blocking');
    expect(blockMainThread).toHaveBeenCalledExactlyOnceWith(1000);
    expect(screen.queryByText('mainBlocked')).not.toBeInTheDocument();
  });

  it('should keep moving until the block is over when switched off midway', async () => {
    vi.mocked(blockMainThread).mockReset();
    const { container } = render(<RenderPipeline />);
    const getPaused = () => container.querySelectorAll('[class*="animation-play-state:paused"]');

    await userEvent.click(screen.getByRole('button', { name: 'block' }));
    await userEvent.click(getSwitch());
    expect(getPaused()).toHaveLength(0);

    expect(await screen.findByText('done')).toBeInTheDocument();
    expect(getPaused()).toHaveLength(2);
  });

  it('should stop moving when it leaves the screen', async () => {
    let notify: (isIntersecting: boolean) => void = () => {};
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
          notify = isIntersecting => callback([{ isIntersecting }]);
        }
        observe() {}
        disconnect() {}
      }
    );
    render(<RenderPipeline />);
    await userEvent.click(getSwitch());

    act(() => notify(true));
    expect(getSwitch()).toBeChecked();

    act(() => notify(false));
    expect(getSwitch()).not.toBeChecked();
    vi.unstubAllGlobals();
  });
});
