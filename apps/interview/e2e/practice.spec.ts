import { expect, test, type Page } from '@playwright/test';

import { codeProblems } from '../lib/curriculum';
import { recordLab } from '../lib/lab/history';
import { labs, present, start } from '../lib/lab/model';
import { cloudFixture } from './cloud-fixture';

const key = 'e2e-only-key-never-for-production-12345678';
async function login(page: Page, cloud = cloudFixture()) {
  await cloud.attach(page);
  await page.goto('/');
  await page.getByLabel('접속 키', { exact: true }).fill(key);
  await page.getByRole('button', { name: '연습실 들어가기' }).click();
  await expect(page.getByRole('heading', { name: '이동 중에도, 한 문제만 더.' })).toBeVisible();
  await expect(page.getByRole('button', { name: '5분 연습 출발' })).toBeEnabled();
  await expect(page.getByLabel('동기화 상태')).toHaveText('서버 저장 완료');
}
async function tab(page: Page, title: string) {
  await page
    .getByRole('navigation')
    .filter({ visible: true })
    .getByRole('button', { name: title, exact: true })
    .click();
}

test('gate rejects wrong keys and disallows cross-origin session creation', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '다시, 나의 페이스로' })).toBeVisible();
  await expect(
    page.getByText('같은 접속 키로 로그인하면 서버에 저장된 기록을 이어갈 수 있어요.', { exact: false })
  ).toBeVisible();
  await expect(page.getByRole('button', { name: '5분 연습 출발' })).toHaveCount(0);
  await page.getByLabel('접속 키', { exact: true }).fill('wrong');
  await page.getByRole('button', { name: '연습실 들어가기' }).click();
  await expect(page.getByRole('alert').filter({ hasText: '접속 키를 다시 확인' })).toBeVisible();
  const response = await request.post('/api/session', {
    headers: { Origin: 'https://other.example.com', Authorization: `Bearer ${key}` },
  });
  expect(response.status()).toBe(403);
  const html = await request.get('/');
  expect(html.headers()['x-robots-tag']).toContain('noindex');
});

test('quiz, review, timer and notes survive reload; layout fits the viewport', async ({ page }) => {
  await login(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole('button', { name: '5분 연습 출발' }).click();
  await page.getByRole('button', { name: '아니야', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('예상과 달라요');
  await page.getByRole('button', { name: '타이머 일시정지' }).click();
  await expect(page.getByLabel('동기화 상태')).toHaveText('서버 저장 완료');
  await page.reload();
  await page.getByRole('button', { name: '하던 연습 이어가기' }).click();
  await expect(page.getByRole('button', { name: '타이머 계속' })).toBeVisible();
  await page.getByRole('button', { name: '연습 마치기' }).click();
  await expect(page.getByRole('status').filter({ hasText: '이번 연습을 마쳤어요' })).toBeVisible();
  await expect(page.getByRole('button', { name: '5분 연습 출발' })).toBeVisible();
  await tab(page, '문제');
  await page.getByRole('button', { name: '다시 보기', exact: true }).click();
  await expect(page.getByRole('button', { name: /이벤트 루프의 출력 순서/ })).toBeVisible();
  await tab(page, '내 이야기');
  await page.getByRole('button', { name: /내가 끝까지 책임진 문제/ }).click();
  await page.getByLabel('01문제와 맥락').fill('사용자가 입력한 값이 저장 과정에서 사라졌다.');
  await expect(page.getByLabel('동기화 상태')).toHaveText('서버 저장 완료');
  await page.reload();
  await tab(page, '내 이야기');
  await page.getByRole('button', { name: /내가 끝까지 책임진 문제/ }).click();
  await expect(page.getByLabel('01문제와 맥락')).toHaveValue('사용자가 입력한 값이 저장 과정에서 사라졌다.');
});

test('principle diagrams hide transfer answers and connect lessons on quiz and code screens', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await login(page);
  await page.getByRole('button', { name: '5분 연습 출발' }).click();
  await expect(page.getByText(/그림으로 보는 원리/)).toHaveCount(0);
  await page.getByRole('button', { name: '아니야', exact: true }).click();
  await page.getByText(/그림으로 보는 원리/).click();
  await page.getByText('원리 요약으로 복습').click();
  await expect(page.getByText('마이크로태스크', { exact: true })).toBeVisible();
  await expect(page.getByText(/A D C E B/)).toBeHidden();
  await page.getByText('예측한 뒤 이유 확인').click();
  await expect(page.getByText(/A D C E B/)).toBeVisible();
  await page.getByRole('button', { name: '다음 원리 →' }).click();
  await expect(page.getByRole('heading', { name: 'await에서 나뉘는 함수' })).toBeVisible();
  await page.getByRole('button', { name: '이 문제로', exact: true }).click();
  await expect(page.getByText(/A D C E B/)).toBeHidden();
  await page.getByRole('button', { name: '연습 마치기' }).click();
  await tab(page, '문제');
  await page.getByRole('button', { name: /장바구니 합계 계산/ }).click();
  await page.getByText(/그림으로 보는 원리/).click();
  await page.getByText('원리 요약으로 복습').click();
  await expect(page.getByText('250 − 80 = 170')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('320px layout keeps controls reachable and shows keyboard focus in search', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await login(page);
  const duration = page.getByRole('group', { name: '오늘은 얼마나 이동하나요?' });
  const groupBounds = await duration.boundingBox();
  const availableBounds = await duration.locator('..').boundingBox();
  expect.soft(groupBounds!.width).toBeLessThanOrEqual(availableBounds!.width);
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

  await tab(page, '문제');
  const recommendation = page.getByText('추천 순서 · 윈도우와 연결 리스트 집중 훈련', { exact: true });
  expect.soft((await recommendation.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const search = page.getByRole('textbox', { name: '문제 검색' });
  await search.focus();
  await expect(search).toBeFocused();
  await expect.soft(search.locator('..')).toHaveCSS('outline-style', 'solid', { timeout: 1000 });
});

test('system color scheme updates the app surfaces and matching browser theme color', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await login(page);

  const html = page.locator('html');
  const dock = page.getByRole('navigation', { name: '모바일 주요 메뉴' }).locator('..');
  await expect(html).toHaveClass('dark');
  await expect(html).toHaveCSS('background-color', 'rgb(16, 24, 39)');
  await expect(dock).toHaveCSS('background-color', 'rgb(16, 24, 39)');

  await tab(page, '문제');
  const search = page.getByRole('textbox', { name: '문제 검색' });
  await expect(search.locator('..')).toHaveCSS('background-color', 'rgb(23, 34, 53)');

  const activeThemeColor = () =>
    page
      .locator('meta[name="theme-color"]')
      .evaluateAll(tags =>
        tags.find(tag => matchMedia(tag.getAttribute('media') ?? '').matches)?.getAttribute('content')
      );
  expect(await activeThemeColor()).toBe('#101827');

  await page.emulateMedia({ colorScheme: 'light' });
  await expect(html).toHaveClass('light');
  await expect(html).toHaveCSS('background-color', 'rgb(244, 247, 251)');
  await expect(dock).toHaveCSS('background-color', 'rgb(244, 247, 251)');
  await expect(search).toBeVisible();
  expect(await activeThemeColor()).toBe('#f4f7fb');

  await page.getByRole('button', { name: /장바구니 합계 계산/ }).click();
  const editor = page.getByRole('textbox', { name: 'JavaScript 코드' });
  await expect(editor).toHaveCSS('background-color', 'rgb(23, 43, 77)');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(editor).toHaveCSS('background-color', 'rgb(12, 20, 34)');
});

test('real code execution, timeout, network isolation and subsequent recovery', async ({ page }) => {
  await login(page);
  await tab(page, '문제');
  await page.getByRole('button', { name: /장바구니 합계 계산/ }).click();
  const editor = page.getByRole('textbox', { name: 'JavaScript 코드' });
  await page.getByRole('button', { name: '코드 실행하기' }).click();
  await expect(page.getByText('실패 · 여러 품목과 쿠폰')).toBeVisible();
  await editor.fill(codeProblems[0]!.solution);
  await page.getByRole('button', { name: '코드 실행하기' }).click();
  await expect(page.getByText('통과 · 여러 품목과 쿠폰')).toBeVisible();
  await editor.fill('function solve() { while (true) {} }');
  await page.getByRole('button', { name: '코드 실행하기' }).click();
  await expect(page.getByText(/2초 실행 제한에 도달/)).toBeVisible();
  const requests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/api/session')) requests.push(request.url());
  });
  await editor.fill('async function solve() { await fetch("http://localhost:3008/api/session"); }');
  await page.getByRole('button', { name: '코드 실행하기' }).click();
  await expect(page.getByText(/Failed to fetch|Load failed|NetworkError|Invalid URL|URL is invalid/i)).toBeVisible();
  expect(requests).toEqual([]);
  await editor.fill(codeProblems[0]!.solution);
  await page.getByRole('button', { name: '코드 실행하기' }).click();
  await expect(page.getByText('통과 · 합계보다 큰 쿠폰')).toBeVisible();
  expect(await page.locator('iframe').count()).toBe(0);
});

test('exports and restores an actual note backup', async ({ page }) => {
  await login(page);
  await tab(page, '내 이야기');
  await page.getByRole('button', { name: /내가 끝까지 책임진 문제/ }).click();
  await page.getByLabel('01문제와 맥락').fill('백업으로 다시 만날 내 이야기');
  await tab(page, '기록');
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: '백업 내려받기' }).click();
  const backup = await downloaded;
  const path = await backup.path();
  expect(path).toBeTruthy();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: '전체 기록 초기화' }).click();
  page.once('dialog', dialog => dialog.accept());
  await page.getByLabel('기록 백업 파일').setInputFiles(path!);
  await expect(page.getByRole('status')).toContainText('백업을 불러왔어요');
  await tab(page, '내 이야기');
  await page.getByRole('button', { name: /내가 끝까지 책임진 문제/ }).click();
  await expect(page.getByLabel('01문제와 맥락')).toHaveValue('백업으로 다시 만날 내 이야기');
});

test('storage quota failure is visible and unsaved edits remain exportable', async ({ page }) => {
  await login(page);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
  });
  await tab(page, '내 이야기');
  await page.getByRole('button', { name: /내가 끝까지 책임진 문제/ }).click();
  await page.getByLabel('01문제와 맥락').fill('저장 실패에도 유지할 초안');
  await expect(page.getByRole('alert').filter({ hasText: '기기에 저장하지 못했어요' })).toBeVisible();
  await expect(page.getByLabel('01문제와 맥락')).toHaveValue('저장 실패에도 유지할 초안');
  await tab(page, '기록');
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: '백업 내려받기' }).click();
  const backup = await downloaded;
  const stream = await backup.createReadStream();
  let content = '';
  for await (const chunk of stream) content += chunk.toString();
  expect(JSON.parse(content).notes['ownership:0']).toBe('저장 실패에도 유지할 초안');
});

test('queue runner enforces concurrency, and every reference solution passes', async ({ page }) => {
  await login(page);
  for (const problem of codeProblems.filter(p => ['events', 'queue'].includes(p.id))) {
    await tab(page, '문제');
    await page.getByRole('button', { name: new RegExp(problem.title) }).click();
    if (problem.id === 'queue') {
      await page
        .getByRole('textbox', { name: 'JavaScript 코드' })
        .fill('async function solve(tasks) { return tasks.map((_, i) => i); }');
      await page.getByRole('button', { name: '코드 실행하기' }).click();
      await expect(page.getByText('실패 · 최대 2개 실행 · 입력 순서 유지')).toBeVisible();
      await page.getByRole('textbox', { name: 'JavaScript 코드' }).fill(problem.starter);
      await page.getByRole('button', { name: '코드 실행하기' }).click();
      await expect(page.getByText('실패 · 최대 2개 실행 · 입력 순서 유지')).toBeVisible();
      await page
        .getByRole('textbox', { name: 'JavaScript 코드' })
        .fill(problem.solution.replace('new Array(tasks.length)', 'new Array(tasks.length + 1)'));
      await page.getByRole('button', { name: '코드 실행하기' }).click();
      await expect(page.getByText('실패 · 빈 작업 목록')).toBeVisible();
    }
    await page.getByRole('textbox', { name: 'JavaScript 코드' }).fill(problem.solution);
    await page.getByRole('button', { name: '코드 실행하기' }).click();
    for (const item of problem.tests)
      await expect(page.getByText(`통과 · ${item.label}`, { exact: true })).toBeVisible();
  }
});

test('corrupt data stays protected; malformed imports do not overwrite records', async ({ page }) => {
  await login(page);
  await page.evaluate(() => localStorage.setItem('next-stop:cloud:v1', 'broken'));
  await expect(page.getByLabel('동기화 상태')).toHaveText('서버 저장 완료');
  await page.reload();
  await expect(page.getByRole('heading', { name: '어떤 기록으로 이어갈까요?' })).toBeVisible();
  await page.getByRole('button', { name: '기록 복원·초기화 열기' }).click();
  await page
    .getByLabel('기록 백업 파일')
    .setInputFiles({ name: 'bad.txt', mimeType: 'text/plain', buffer: Buffer.from('{}') });
  await expect(page.getByRole('status')).toContainText('기존 기록은 유지');
  expect(await page.evaluate(() => localStorage.getItem('next-stop:cloud:v1'))).toBe('broken');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: '서버 기록 사용' }).click();
  await expect(page.getByRole('heading', { name: '어떤 기록으로 이어갈까요?' })).toHaveCount(0);
  await expect(page.getByLabel('동기화 상태')).toHaveText('서버 저장 완료');
  await page.getByRole('button', { name: '로그아웃', exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole('heading', { name: '다시, 나의 페이스로' })).toBeVisible();
});

test('first load failure offers a retry and recovers in place', async ({ page }) => {
  const cloud = cloudFixture();
  cloud.offline = true;
  await cloud.attach(page);
  await page.goto('/');
  await page.getByLabel('접속 키', { exact: true }).fill(key);
  await page.getByRole('button', { name: '연습실 들어가기' }).click();
  await expect(page.getByRole('alert').filter({ hasText: '처음 불러오지 못했어요' })).toBeVisible();
  await expect(page.getByText('나의 연습실을 준비하고 있어요…')).toHaveCount(0);
  cloud.offline = false;
  await page.getByRole('button', { name: '기록 다시 불러오기' }).click();
  await expect(page.getByRole('button', { name: '5분 연습 출발' })).toBeVisible();
});

test('uncertain prediction can be reread without grading a second attempt', async ({ page }) => {
  await login(page);
  await page.getByRole('button', { name: '5분 연습 출발' }).click();
  await page.getByRole('button', { name: '잘 모르겠어' }).click();
  await expect(page.getByRole('status')).toContainText('다시 보기에 담았어요');
  const reread = page.getByText('코드 다시 보기', { exact: true });
  const snippet = page.locator('details').filter({ has: reread }).locator('pre');
  await expect(snippet).toContainText("console.log('A')");
  await expect(snippet).toBeHidden();
  await expect(page.getByRole('status')).toBeFocused();
  await reread.press('Enter');
  await expect(snippet).toBeVisible();
  await reread.press('Space');
  await expect(snippet).toBeHidden();
  await expect(page.getByRole('button', { name: '저장됨' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '다음 문제로' }).click();
  await expect(page.getByRole('button', { name: '답 확인하기' })).toBeDisabled();
  await page.getByRole('button', { name: '연습 마치기' }).click();
  await expect(page.getByText('0회', { exact: true })).toBeVisible();
});

test('an unsure answer can be reread from home after reload', async ({ page }) => {
  await login(page);
  await tab(page, '문제');
  await page.getByRole('button', { name: /세 번 눌렀는데/ }).click();
  await page.getByRole('button', { name: '잘 모르겠어요', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('다시 보기에 담았어요');
  await expect(page.getByLabel('동기화 상태')).toHaveText('서버 저장 완료');
  await page.reload();
  await tab(page, '오늘');
  await page.getByText(/지난 해설 이어 읽기 · 세 번 눌렀는데/).click();
  await expect(page.getByText(/^정답 · /)).toBeVisible();
  await expect(page.getByText('0회', { exact: true })).toBeVisible();
});

test('story summary is requested on demand, edited and saved', async ({ page }) => {
  const inputs: string[] = [];
  await page.route('**/api/story-summary', route => {
    inputs.push(route.request().postData() ?? '');
    return route.fulfill({ json: { summary: '재시도 기능을 추가했다.' } });
  });
  await login(page);
  await tab(page, '내 이야기');
  await page.getByRole('button', { name: /내가 끝까지 책임진 문제/ }).click();
  await page.getByLabel('01문제와 맥락').fill('동기화 실패 후 재시도 기능을 추가했다.');
  expect(inputs).toHaveLength(0);
  await page.getByRole('button', { name: '한 문장으로 줄이기' }).click();
  await expect(page.getByLabel('요약 초안')).toHaveValue('재시도 기능을 추가했다.');
  expect(inputs).toHaveLength(1);
  expect(inputs[0]).toContain('동기화 실패 후 재시도 기능을 추가했다.');
  await page.getByLabel('요약 초안').fill('실패한 요청을 다시 보낼 수 있게 했다.');
  await page.getByRole('button', { name: '요약 저장' }).click();
  await expect(page.getByLabel('동기화 상태')).toHaveText('서버 저장 완료');
  await page.reload();
  await tab(page, '내 이야기');
  await page.getByRole('button', { name: /내가 끝까지 책임진 문제/ }).click();
  await expect(page.getByText('실패한 요청을 다시 보낼 수 있게 했다.', { exact: true })).toBeVisible();
});

test('a lucky guess appears in review and code solutions can be reread from home', async ({ page }) => {
  await login(page);
  await tab(page, '문제');
  await page.getByRole('button', { name: /세 번 눌렀는데/ }).click();
  await page.getByRole('radio', { name: '1', exact: true }).check();
  await page.getByRole('button', { name: '답 확인하기' }).click();
  await page.getByRole('button', { name: /찍어서 맞혔어요/ }).click();
  await page.getByRole('button', { name: '문제 목록' }).click();
  await page.getByRole('button', { name: '다시 보기', exact: true }).click();
  await expect(page.getByRole('button', { name: /세 번 눌렀는데/ })).toBeVisible();
  await page.getByRole('button', { name: '코드 작성', exact: true }).click();
  await page.getByRole('button', { name: /장바구니 합계 계산/ }).click();
  await page.getByRole('button', { name: /잘 모르겠어요 · 풀이 보기/ }).click();
  await expect(page.getByText('충분히 생각한 뒤 풀이 보기')).toBeFocused();
  await tab(page, '오늘');
  await page.getByText(/지난 해설 이어 읽기 · 장바구니/).click();
  await expect(page.locator('details[open] code')).toContainText('function solve');
});

test('replays a single React event, commits and clicks again at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await login(page);
  await page.getByRole('button', { name: '5분 연습 출발' }).click();
  await page.getByRole('button', { name: '아니야', exact: true }).click();
  await page.getByText(/그림으로 보는 원리/).click();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: '다음 원리 →' }).click();
  const lab = page.getByRole('region', { name: '직접 실험' });
  await lab.getByLabel('결과 예측').fill('4');
  await expect(lab.getByText(/예측 일치/)).toHaveCount(0);
  const state = start('state-snapshot');
  for (const step of state.steps) {
    await lab.getByRole('button', { name: /^(실험 시작|다음 단계|다음 렌더링)$/ }).click();
    await expect(lab.getByText(step.action, { exact: true })).toBeVisible();
    await expect(lab.getByText(step.state, { exact: true })).toBeVisible();
    await expect(lab.getByText(step.why, { exact: true })).toBeVisible();
  }
  await expect(lab.getByText('예측 일치 · 결과 4')).toBeVisible();
  await lab.getByLabel('면접 답변 연습').fill('같은 렌더의 count는 0이에요.');
  await expect(lab.getByText(/교체 이후부터/)).toHaveCount(0);
  await lab.getByRole('button', { name: '답변 예시 확인' }).click();
  await expect(lab.getByText(/교체 이후부터/)).toBeVisible();
  await lab.getByRole('button', { name: '이전 단계' }).click();
  await expect(lab.getByText('새 count 4 · 화면 0', { exact: true })).toBeVisible();
  await lab.getByRole('button', { name: '다음 단계' }).click();
  await lab.getByRole('button', { name: '새 렌더에서 다시 클릭' }).click();
  await lab.getByRole('button', { name: '실험 시작' }).click();
  await expect(lab.getByText(/핸들러 4 · 화면 4/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('replays drafts and isolated scripts, discards stale frames and cancels on navigation', async ({ page }) => {
  await login(page);
  await tab(page, '문제');
  await page.getByRole('button', { name: /장바구니 합계 계산/ }).click();
  const editor = page.getByRole('textbox', { name: 'JavaScript 코드' });
  await editor.fill('function solve(items){ return items.length; }');
  await page.getByText(/실행 단계 따라가기/).click();
  const run = page.getByRole('button', { name: '실행 단계 만들기' });
  await run.click();
  await expect(page.getByText(/1행 · 함수 진입/)).toBeVisible();
  await page.getByRole('button', { name: '마지막 단계' }).click();
  await expect(
    page.getByText('실행 결과 → ' + (codeProblems[0]!.tests[0]!.args[0] as unknown[]).length, { exact: true })
  ).toBeVisible();
  await editor.fill('function solve(){return 1}');
  await expect(page.getByRole('button', { name: '마지막 단계' })).toHaveCount(0);
  await page.getByLabel('실행 입력').selectOption('-1');
  const free = page.getByLabel('자유 실험 코드');
  await free.fill('let x = 1;\nx += 7;\nconsole.log(x);');
  await run.click();
  await expect(page.getByText('x = 1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '다음 단계' }).click();
  await expect(page.getByText('x = 8', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '이전 단계' }).click();
  await expect(page.getByText('x = 1', { exact: true })).toBeVisible();
  await free.fill("const a = await Promise.resolve(2); await Promise.reject(Error('awaited'));");
  await run.click();
  await expect(page.getByRole('alert').filter({ hasText: 'awaited' })).toBeVisible();
  await free.fill('while(true){}');
  await run.click();
  await expect(page.getByText(/2초 실행 제한에 도달/)).toBeVisible();
  await run.click();
  await page.getByRole('button', { name: '실행 취소' }).click();
  await expect(page.locator('iframe')).toHaveCount(0);
  await run.click();
  await expect(page.locator('iframe')).toHaveCount(1);
  await page.getByRole('button', { name: '문제 목록', exact: true }).click();
  await expect(page.locator('iframe')).toHaveCount(0);
});

test('shows annotated event-loop code and returns to the callback line at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await login(page);
  await page.getByRole('button', { name: '5분 연습 출발' }).click();
  await page.getByRole('button', { name: '아니야', exact: true }).click();
  await page.getByText(/그림으로 보는 원리/).click();
  const lab = page.getByRole('region', { name: '직접 실험' });
  const promise = lab.getByText("Promise.resolve().then(() => console.log('C')); // 마이크로태스크 등록", {
    exact: true,
  });
  await expect(lab.getByText("console.log('A'); // 동기 출력", { exact: true })).toBeVisible();
  await expect(promise).toBeVisible();
  const inactive = await promise.evaluate(line => getComputedStyle(line).backgroundColor);
  for (let i = 0; i < 6; i++) await lab.getByRole('button', { name: /^(실험 시작|다음 단계)$/ }).click();
  await expect(lab.getByText("console.log('C'); // Promise 콜백 실행", { exact: true })).toBeVisible();
  await expect(promise).not.toHaveCSS('background-color', inactive);
  await lab.getByRole('button', { name: '다음 단계' }).click();
  await expect(promise).toHaveCSS('background-color', inactive);
  await expect(lab.getByText('결과 A D C B', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('resumes offline labs and keeps the learned flag across repeated reviews without grading', async ({ page }) => {
  const cloud = cloudFixture();
  const prior = start('event-loop');
  cloud.document.progress.version = 2;
  cloud.document.progress.labs = { 'event-loop': recordLab(undefined, prior, prior, crypto.randomUUID()) };
  await page.setViewportSize({ width: 320, height: 700 });
  await login(page, cloud);
  await tab(page, '문제');
  // A lab whose input was saved but never run is still 실험 전, and is offered as a start, not a review.
  await expect(page.getByRole('button', { name: /실험 시작하기 · 실험 전/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /이벤트 루프의 출력 순서/ })).toContainText('실험 전');
  await page.getByRole('button', { name: /장바구니 합계 계산/ }).click();
  await page.getByText(/그림으로 보는 원리/).click();
  const lab = page.getByRole('region', { name: '직접 실험' });
  const state = start('cart');
  const advance = () => lab.getByRole('button', { name: /^(실험 시작|다음 단계)$/ }).click();
  cloud.offline = true;
  await lab.getByLabel('결과 예측').fill(state.answer);
  await expect(lab.getByLabel('결과 예측')).toHaveValue('170');
  await advance();
  await page.getByRole('button', { name: '문제 목록', exact: true }).click();
  await page.getByRole('button', { name: /실험 이어하기/ }).click();
  await expect(lab.getByText(state.steps[0]!.state, { exact: true })).toBeVisible();
  for (let i = 1; i < state.steps.length; i++) await advance();
  await expect(lab.getByText(/예측 일치/)).toBeVisible();
  await lab.getByLabel('면접 답변 연습').fill('각 품목부터 계산');
  const mark = lab.getByRole('button', { name: '이해했어요' });
  await mark.click();
  await expect(page.getByRole('progressbar', { name: '이해했어요 표시' })).toHaveAttribute('value', '1');
  expect(cloud.document.progress.labs?.cart).toBeUndefined();
  // Another device has saved an unrelated note during the offline review.
  cloud.document.revision = crypto.randomUUID();
  delete cloud.document.progress.labs;
  cloud.document.progress.notes['ownership:0'] = '다른 기기 메모';
  cloud.offline = false;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(() => cloud.document.progress.labs?.cart?.mark?.on).toBe(true);
  expect(cloud.document.progress.notes['ownership:0']).toBe('다른 기기 메모');
  // The automatic lab merge pulled in the other device's note, which is announced like any other arrival.
  await expect(page.getByRole('group', { name: '가져온 기록' })).toContainText(
    '다른 기기·터미널·탭에서 바뀐 기록을 가져왔어요 · 메모·코드'
  );
  expect(cloud.document.progress.labs).not.toHaveProperty('event-loop');
  await page.reload();
  await tab(page, '문제');
  await page.getByRole('button', { name: /실험 복습하기/ }).click();
  await expect(mark).toHaveAttribute('aria-pressed', 'true');
  await expect(lab.getByLabel('면접 답변 연습')).toHaveValue('각 품목부터 계산');
  await lab.getByRole('button', { name: '다시 실험' }).click();
  await expect(lab.getByLabel('결과 예측')).toHaveValue('');
  await expect(mark).toHaveAttribute('aria-pressed', 'true');
  for (let i = 0; i < state.steps.length; i++) await advance();
  await expect(lab.getByText(/이해했어요 · 2회/)).toBeVisible();
  await lab.getByText('지난 답변 보기').click();
  await expect(lab.getByText('각 품목부터 계산')).toBeVisible();
  await mark.click();
  await expect(mark).toHaveAttribute('aria-pressed', 'false');
  await expect(lab.getByText(/실험 완료 · 2회/)).toBeVisible();
  await expect(page.getByLabel('동기화 상태')).toHaveText('서버 저장 완료');
  expect(cloud.document.progress.attempts).toEqual([]);
  await tab(page, '기록');
  await expect(page.getByRole('heading', { name: '직접 실험 기록' })).toBeVisible();
  await page.getByText(/장바구니 합계 계산/).click();
  await expect(page.getByText(/내 답변 · 각 품목부터 계산/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('matches the console of the displayed event-loop and await examples in a real browser', async ({ page }) => {
  const output: string[] = [];
  page.on('console', message => {
    if (message.type() === 'log') output.push(message.text());
  });
  // Only the fixed curriculum examples, in a fresh browser page.
  for (const id of ['event-loop', 'await-order']) {
    for (const input of labs.get(id)!.samples) {
      const session = start(id, input);
      output.length = 0;
      await page.addScriptTag({ content: present(session).code! });
      await expect.poll(() => output.join(' ')).toBe(session.answer);
    }
  }
});

test('grades the await question and compares its examples at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await login(page);
  await tab(page, '문제');
  await page.getByRole('button', { name: /await 다음 줄은 언제 실행될까/ }).click();
  await page.getByRole('radio', { name: '6 1 2 3 5 4' }).check();
  await page.getByRole('button', { name: '답 확인하기' }).click();
  await expect(page.getByRole('status')).toContainText('미뤄지는 것은 await 다음 줄인 2뿐이에요.');
  await page.getByText(/그림으로 보는 원리/).click();
  const lab = page.getByRole('region', { name: '직접 실험' });
  const next = () => lab.getByRole('button', { name: /^(실험 시작|다음 단계)$/ }).click();
  const line = lab.getByText('await save();', { exact: true });
  const inactive = await line.evaluate(node => getComputedStyle(node).backgroundColor);
  for (let i = 0; i < 6; i++) await next();
  await expect(line).not.toHaveCSS('background-color', inactive);
  await expect(
    lab.getByText('스택 script · 마이크로 [load 나머지] · 태스크 [4] · 콘솔 1 3', { exact: true })
  ).toBeVisible();
  await lab.getByRole('combobox', { name: '예제 비교' }).selectOption({ label: '2. await 없이 호출' });
  await expect(line).toHaveCount(0);
  for (let i = 0; i < 11; i++) await next();
  await expect(lab.getByText('결과 1 3 2 6 5 4', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('opens a study note from the exercise tab without overflowing at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await login(page);
  await tab(page, '문제');
  const trace = page.getByRole('region', { name: /손으로 따라가기/ });
  await expect(trace).toBeHidden();
  await page.getByText('요약노트 · async/await 한 장 정리').click();
  await expect(trace).toContainText('pay가 끝나야 그 Promise가 완료되고');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('changes the nesting direction and shows the inner registration as its own step', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await login(page);
  await page.getByRole('button', { name: '5분 연습 출발' }).click();
  await page.getByRole('button', { name: '아니야', exact: true }).click();
  await page.getByText(/그림으로 보는 원리/).click();
  const lab = page.getByRole('region', { name: '직접 실험' });
  const examples = lab.getByRole('combobox', { name: '예제 비교' });
  const next = () => lab.getByRole('button', { name: /^(실험 시작|다음 단계)$/ }).click();
  for (const [label, queued, answer] of [
    ['4. Promise 안의 타이머', '마이크로 [] · 태스크 [D,C]', 'A E B D C'],
    ['5. 타이머 안의 Promise', '마이크로 [C] · 태스크 [D]', 'A E B C D'],
  ] as const) {
    await examples.selectOption({ label });
    await expect(lab.getByLabel('결과 예측')).toHaveValue('');
    await lab.getByLabel('결과 예측').fill(answer);
    for (let i = 0; i < 6; i++) await next();
    const before = lab.getByText('스택 B · 마이크로 [] · 태스크 [D] · 콘솔 A E B', { exact: true });
    await expect(before).toBeVisible();
    await next();
    await expect(lab.getByText('스택 B · ' + queued + ' · 콘솔 A E B', { exact: true })).toBeVisible();
    await expect(lab.getByText(/예측 일치/)).toHaveCount(0);
    await lab.getByRole('button', { name: '이전 단계' }).click();
    await expect(before).toBeVisible();
    for (let i = 0; i < 3; i++) await next();
    await expect(lab.getByText('예측 일치 · 결과 ' + answer)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  }
});

test('a right answer reads as 맞힘, apart from the learner’s own 이해했어요 mark', async ({ page }) => {
  await login(page);
  await page.getByRole('button', { name: '5분 연습 출발' }).click();
  await page.getByRole('button', { name: '맞아', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('예상대로예요');
  await page.getByRole('button', { name: '연습 마치기' }).click();
  await expect(page.getByText('맞힌 개념')).toBeVisible();
  await expect(page.getByText('1 / 5 맞힘')).toBeVisible();
  await expect(page.getByLabel('JavaScript 5개 중 1개 맞힘')).toBeVisible();
  await tab(page, '문제');
  const row = page.getByRole('button', { name: /이벤트 루프의 출력 순서/ });
  await expect(row).toContainText('맞힘');
  // One tap graded the question; the lab has not been touched and nothing is marked as understood.
  await expect(row).toContainText('실험 전');
  await expect(page.getByRole('progressbar', { name: '이해했어요 표시' })).toHaveAttribute('value', '0');
  await expect(page.getByText('이해함')).toHaveCount(0);
  await tab(page, '기록');
  await expect(page.getByText('맞힘', { exact: true })).toBeVisible();
  await expect(page.getByText('이해함')).toHaveCount(0);
});

test('records from another device arrive with a notice that adds up until it is read', async ({ page }) => {
  const cloud = cloudFixture();
  cloud.document.revision = crypto.randomUUID();
  cloud.document.progress.attempts.push({ id: 'event-loop', correct: true, at: Date.now() });
  await login(page, cloud);
  const notice = page.getByRole('group', { name: '가져온 기록' });
  await expect(notice).toContainText('서버에 저장된 기록을 불러왔어요 · 풀이 1건');
  const checked = page.getByText(/마지막 서버 확인/).getByRole('time');
  const firstCheck = await checked.getAttribute('datetime');
  await notice.getByRole('button', { name: '확인' }).click();
  await expect(notice).toHaveCount(0);
  // A terminal session grades a question while this tab stays open.
  cloud.document.revision = crypto.randomUUID();
  cloud.document.progress.attempts.push({ id: 'race', correct: true, at: Date.now() });
  await page.getByRole('button', { name: '지금 동기화' }).click();
  await expect(notice).toContainText('다른 기기·터미널·탭에서 바뀐 기록을 가져왔어요 · 풀이 1건');
  await expect(checked).not.toHaveAttribute('datetime', firstCheck!);
  // A bookmark made elsewhere changes the screen but is bookkeeping: the unread notice stays as it was.
  cloud.document.revision = crypto.randomUUID();
  cloud.document.progress.review.push('money');
  await page.getByRole('button', { name: '지금 동기화' }).click();
  await expect(page.getByRole('button', { name: /다시 볼 문제/ })).toContainText('1');
  await expect(notice).toContainText('가져왔어요 · 풀이 1건');
  // More work arriving before the notice is read adds to it instead of replacing it.
  cloud.document.revision = crypto.randomUUID();
  cloud.document.progress.attempts.push({ id: 'money', correct: false, at: Date.now() });
  cloud.document.progress.notes['ownership:0'] = '터미널에서 쓴 메모';
  await page.getByRole('button', { name: '지금 동기화' }).click();
  await expect(notice).toContainText('가져왔어요 · 풀이 2건 · 메모·코드');
  // Resetting the whole record here makes that notice stale.
  await tab(page, '기록');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: '전체 기록 초기화' }).click();
  await expect(notice).toHaveCount(0);
});

test('a right answer whose review day has arrived reads 복습할 때, not 맞힘', async ({ page }) => {
  const cloud = cloudFixture();
  cloud.document.revision = crypto.randomUUID();
  cloud.document.progress.attempts.push(
    { id: 'event-loop', correct: true, at: Date.now() - 2 * 86_400_000 },
    { id: 'closures', correct: true, at: Date.now() },
    { id: 'cart', correct: true, at: Date.now() }
  );
  await login(page, cloud);
  // Both are counted as answered right, but the topic is not ticked off while one of them is due again.
  await expect(page.getByText('2 / 5 맞힘 · 복습할 때 1')).toBeVisible();
  await tab(page, '문제');
  const due = page.getByRole('button', { name: /이벤트 루프의 출력 순서/ });
  await expect(due).toContainText('복습할 때');
  await expect(due).not.toContainText('맞힘');
  await expect(page.getByRole('button', { name: /클로저는 값을 기억할까/ })).toContainText('맞힘');
  const code = page.getByRole('button', { name: /장바구니 합계 계산/ });
  await expect(code).toContainText('통과');
  await expect(code).not.toContainText('맞힘');
});

test('an expired timer says the time passed without calling the practice done', async ({ page }) => {
  const cloud = cloudFixture();
  cloud.document.revision = crypto.randomUUID();
  cloud.document.progress.session = { minutes: 5, remaining: 0, deadline: null, questionId: 'event-loop' };
  await cloud.attach(page);
  await page.goto('/');
  await page.getByLabel('접속 키', { exact: true }).fill(key);
  await page.getByRole('button', { name: '연습실 들어가기' }).click();
  await page.getByRole('button', { name: '하던 연습 이어가기' }).click();
  await expect(page.getByText('5분이 지났어요')).toBeVisible();
  await expect(page.getByRole('status')).toContainText('풀이 기록과는 별개');
  await expect(page.getByText(/집중 시간 완료|수고했어요/)).toHaveCount(0);
});
