import { runInBrowser, type RunResult } from '@/lib/code-runner';
import { workerSource } from '@/lib/code-worker';
import type { CodeTest } from '@/lib/curriculum';

export async function runTerminalCode(
  code: string,
  tests: CodeTest[],
  trace = false,
  signal?: AbortSignal
): Promise<RunResult> {
  const script = trace ? (await import('@/lib/instrument')).instrument(code, !tests.length) : { code };
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ chromiumSandbox: true }).catch(() => {
    throw new Error('Chromium 실행 환경이 필요해요. pnpm --filter interview exec playwright install chromium');
  });
  const cancel = () => {
    void browser.close().catch(() => {});
  };
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    signal?.throwIfAborted();
    const context = await browser.newContext({ serviceWorkers: 'block' });
    await context.route('**/*', route => route.abort());
    const page = await context.newPage();
    // Fulfill one secure document locally for Web Crypto and deny every other request.
    const sandbox = 'https://interview-code.invalid/';
    await page.route(sandbox, route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><body>' }), {
      times: 1,
    });
    await page.goto(sandbox);
    const input = JSON.stringify({ ...script, tests, source: workerSource });
    return await page.evaluate<RunResult>(`(${runInBrowser.toString()})(${input})`);
  } finally {
    signal?.removeEventListener('abort', cancel);
    await browser.close();
  }
}
