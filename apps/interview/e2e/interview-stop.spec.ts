import { expect, test, type Page } from '@playwright/test';

import { cloudFixture } from './cloud-fixture';

async function enter(page: Page, cloud = cloudFixture()) {
  await cloud.attach(page);
  await page.goto('/');
  await page.getByLabel('접속 키', { exact: true }).fill('e2e-only-key-never-for-production-12345678');
  await page.getByRole('button', { name: '연습실 들어가기' }).click();
  await page.getByRole('button', { name: '오늘의 한 정거장 시작' }).click();
  return cloud;
}

test('records two answers, retries the same clip, and restores the completed card', async ({ page, browserName }) => {
  // The headless Linux Firefox and WebKit runners cannot record the Web Audio stream.
  // Replace the device boundary there. Chromium and macOS exercise the native encoder.
  const useFixtureRecorder = process.platform === 'linux' && browserName !== 'chromium';
  await page.addInitScript(useFixture => {
    const nativeFetch = window.fetch;
    window.fetch = async (resource, init) => {
      if (resource === '/api/voice-transcript' && init?.body instanceof Blob) {
        const bytes = await init.body.arrayBuffer();
        const fingerprint = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))).join('.');
        const uploads = JSON.parse(sessionStorage.getItem('test-clips') ?? '[]') as unknown[];
        sessionStorage.setItem('test-clips', JSON.stringify([...uploads, { size: bytes.byteLength, fingerprint }]));
      }
      return nativeFetch(resource, init);
    };
    if (useFixture) {
      let recording = 0;
      Object.defineProperty(navigator, 'mediaDevices', {
        value: { getUserMedia: async () => ({ getTracks: () => [] }) },
      });
      class FixtureRecorder extends EventTarget {
        static isTypeSupported(type: string) {
          return type === 'audio/webm';
        }
        state = 'inactive';
        start() {
          recording++;
          this.state = 'recording';
          document.documentElement.dataset.sampleReady = 'true';
        }
        stop() {
          this.state = 'inactive';
          const data = new Blob([`fixture recording ${recording}`], { type: 'audio/webm' });
          this.dispatchEvent(Object.assign(new Event('dataavailable'), { data }));
          this.dispatchEvent(new Event('stop'));
        }
      }
      Object.defineProperty(window, 'MediaRecorder', { value: FixtureRecorder });
      return;
    }
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: async () => {
          delete document.documentElement.dataset.sampleReady;
          const context = new AudioContext();
          const source = context.createOscillator();
          const sink = context.createMediaStreamDestination();
          source.connect(sink);
          source.addEventListener('ended', () => {
            document.documentElement.dataset.sampleReady = 'true';
          });
          source.start();
          await context.resume();
          source.stop(context.currentTime + 0.6);
          return sink.stream;
        },
      },
    });
  }, useFixtureRecorder);
  let uploads = 0;
  await page.route('**/api/voice-transcript', route => {
    expect(route.request().headers()['content-type']).toMatch(/^audio\/(mp4|webm|ogg)/);
    uploads += 1;
    if (uploads === 1) return route.fulfill({ status: 503 });
    return route.fulfill({ json: { text: uploads === 2 ? '요청을 취소해요.' : '최신 ID를 비교해요.' } });
  });
  await page.route('**/api/interview-followup', route => {
    expect(route.request().postDataJSON()).toEqual({ topic: 'race', answer: '요청을 취소해요.' });
    return route.fulfill({ json: { followup: '취소 전에 도착하면 어떻게 하죠?' } });
  });
  const cloud = await enter(page);
  const speak = page.getByRole('button', { name: '말로 답하기' });
  const stop = page.getByRole('button', { name: '녹음 마치기' });
  await speak.click();
  await expect(stop).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-sample-ready', 'true');
  await stop.click();
  await page.getByRole('button', { name: '받아쓰기 재시도' }).click();
  await expect(page.getByLabel('내 답변')).toHaveValue('요청을 취소해요.');
  const clips = await page.evaluate(() => JSON.parse(sessionStorage.getItem('test-clips')!));
  expect(clips[0].size).toBeGreaterThan(0);
  expect(clips[1]).toEqual(clips[0]);
  await page.getByRole('button', { name: 'AI 꼬리질문 받기' }).click();
  await expect(page.getByRole('heading', { name: '취소 전에 도착하면 어떻게 하죠?' })).toBeFocused();
  await speak.click();
  await expect(stop).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-sample-ready', 'true');
  await stop.click();
  await page.getByRole('button', { name: '답변 카드 저장' }).click();
  await expect(page.getByRole('heading', { name: '정거장에 도착했어요' })).toBeVisible();
  await expect(page.getByLabel('동기화 상태')).toHaveText('서버 저장 완료');
  expect(cloud.document.progress.cards?.[0]?.reply).toBe('최신 ID를 비교해요.');
  await page.reload();
  await expect(page.getByText('이번 주 1 / 3 정거장')).toBeVisible();
  await page.getByRole('navigation').filter({ visible: true }).getByRole('button', { name: '기록' }).click();
  await page.getByText(/· 검색 결과가 과거로 돌아간다면/).click();
  await expect(page.getByText('최신 ID를 비교해요.')).toBeVisible();
});

test('a denied microphone and unavailable AI still allow a complete practice session', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: () => Promise.reject(new DOMException('denied', 'NotAllowedError')),
      },
    })
  );
  await page.route('**/api/interview-followup', route => route.fulfill({ status: 503 }));
  await enter(page);
  await page.getByRole('button', { name: '말로 답하기' }).click();
  await expect(page.getByRole('alert').filter({ hasText: '마이크를 열지 못했어요' })).toBeVisible();
  await page.getByLabel('내 답변').fill('요청 ID를 써요.');
  await page.getByRole('button', { name: 'AI 꼬리질문 받기' }).click();
  await expect(page.getByText(/준비해 둔 꼬리질문/)).toBeVisible();
  await page.getByRole('button', { name: '글로 답하기' }).click();
  await page.getByLabel('내 답변').fill('이전 요청이 로딩을 종료할 수 있어서예요.');
  await page.getByRole('button', { name: '답변 카드 저장' }).click();
  await expect(page.getByRole('heading', { name: '정거장에 도착했어요' })).toBeVisible();
});

test('compares a repeated answer, completes three distinct days and refreshes the route on Monday', async ({
  page,
}) => {
  // Noon UTC is Sunday in both our CI and local browser time zones.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2026-12-06T12:00:00Z') });
  const cloud = cloudFixture();
  cloud.document.progress.version = 2;
  cloud.document.progress.cards = [
    {
      topic: 'race',
      at: Date.parse('2026-11-27T12:00:00Z'),
      answer: 'debounce를 걸어요.',
      followup: '이미 출발한 요청은요?',
      reply: '취소해요.',
    },
  ];
  cloud.document.progress.attempts = ['2026-12-01', '2026-12-04'].map(day => ({
    id: 'race',
    correct: false,
    at: Date.parse(day + 'T12:00:00Z'),
  }));
  await page.route('**/api/interview-followup', route => route.fulfill({ json: { followup: '오류 응답이면요?' } }));
  await enter(page, cloud);
  await page.getByRole('button', { name: '글로 답하기' }).click();
  await page.getByLabel('내 답변').fill('마지막 요청 ID와 비교해요.');
  await page.getByRole('button', { name: 'AI 꼬리질문 받기' }).click();
  await page.getByRole('button', { name: '글로 답하기' }).click();
  await page.getByLabel('내 답변').fill('이전 오류도 무시해요.');
  await page.getByRole('button', { name: '답변 카드 저장' }).click();
  await expect(page.getByText('debounce를 걸어요.', { exact: true })).toBeVisible();
  await expect(page.getByText('마지막 요청 ID와 비교해요.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '오늘 연습 마치기' }).click();
  await expect(page.getByText('이번 주 3 / 3 정거장')).toBeVisible();
  await expect(page.getByRole('button', { name: /지난 답변 다시 도전/ })).toBeVisible();
  await expect(page.getByLabel('동기화 상태')).toHaveText('서버 저장 완료');
  await page.clock.fastForward('24:00:00');
  await expect(page.getByText('이번 주 0 / 3 정거장')).toBeVisible();
  expect(cloud.document.progress.completedWeeks).toEqual(['2026-11-30']);
});
