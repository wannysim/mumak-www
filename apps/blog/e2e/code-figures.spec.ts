import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
});

test('이벤트 루프 노트에서 끝까지 넘기면 퀴즈의 답이 콘솔에 찍힌다', async ({ page }) => {
  await page.goto('/ko/garden/js-event-loop');

  const figures = page.locator('[data-slot="event-loop-steps"]');
  await expect(figures).toHaveCount(2);
  const overflows = await figures.evaluateAll(nodes => nodes.map(node => node.scrollWidth - node.clientWidth));
  expect(overflows).toEqual([0, 0]);

  const quiz = figures.nth(1);
  const next = quiz.getByRole('button', { name: '다음' });
  const restart = quiz.getByRole('button', { name: '처음부터' });
  const activeLine = quiz.locator('.code-line[data-active]');

  // 핸들러가 붙기 전의 클릭은 사라지므로 첫 줄이 켜질 때까지 다시 누른다.
  await expect(async () => {
    await next.click();
    await expect(activeLine).toHaveCount(1, { timeout: 500 });
  }).toPass();

  await expect(async () => {
    await next.click({ timeout: 500 });
    await expect(restart).toBeVisible({ timeout: 50 });
  }).toPass({ intervals: [0] });
  await expect(quiz.getByRole('status')).toHaveText('1 4 6 3 5 2');
});

test('상태 배칭 노트에서 다음 렌더를 눌러야 화면의 count가 바뀐다', async ({ page }) => {
  await page.goto('/ko/garden/react-state-batching-and-rerender');

  const figure = page.locator('[data-slot="state-queue"]');
  const queue = figure.getByRole('listitem');
  await expect(queue).toHaveCount(2);
  expect(await figure.evaluate(node => node.scrollWidth - node.clientWidth)).toBe(0);

  await expect(async () => {
    await figure.getByRole('button', { name: 'setCount(c => c + 1)' }).click();
    await expect(queue).not.toHaveCount(2, { timeout: 500 });
  }).toPass();
  await expect(figure.getByRole('status')).toHaveText('0');

  await figure.getByRole('button', { name: '다음 렌더' }).click();
  await expect(figure.getByRole('status')).not.toHaveText('0');
});

test('CORS 노트에서 폼 POST를 JSON으로 바꾸면 본 요청이 서버에 닿지 않는다', async ({ page }) => {
  await page.goto('/ko/garden/cors-explained');

  const figure = page.locator('[data-slot="cors-request"]');
  // [JS가 읽었나, 서버에서 실행됐나]
  const answers = figure.getByRole('definition');
  await expect(answers).toHaveText(['아니요', '예']);
  expect(await figure.evaluate(node => node.scrollWidth - node.clientWidth)).toBe(0);

  await expect(async () => {
    await figure.getByRole('button', { name: 'POST JSON' }).click();
    await expect(answers).toHaveText(['아니요', '아니요'], { timeout: 500 });
  }).toPass();
  await expect(figure.getByText('POST는 떠나지 않는다')).toBeVisible();

  await figure.getByRole('button', { name: 'https://app.com' }).click();
  await expect(answers).toHaveText(['예', '예']);
});

test('토큰 노트에서 탭끼리 줄을 세우면 같은 순서로도 로그인이 유지된다', async ({ page }) => {
  await page.goto('/ko/garden/access-refresh-token-pattern');

  const figure = page.locator('[data-slot="refresh-rotation"]');
  const tokens = figure.getByRole('list', { name: '서버가 아는 것' }).getByRole('listitem');
  await expect(tokens).toHaveText(['R1 사용 중']);
  expect(await figure.evaluate(node => node.scrollWidth - node.clientWidth)).toBe(0);

  // 핸들러가 붙기 전의 클릭은 사라진다. 이미 보낸 탭은 다시 눌러도 그대로다.
  await expect(async () => {
    await figure.getByRole('button', { name: '내 탭 A' }).click({ force: true });
    await expect(tokens).toHaveCount(2, { timeout: 500 });
  }).toPass();

  await figure.getByRole('button', { name: '내 탭 B' }).click();
  await expect(tokens).toHaveText(['R1 폐기됨', 'R2 폐기됨']);
  await expect(figure.getByText('끊김')).toHaveCount(3);

  await figure.getByRole('switch', { name: '탭끼리 줄 세우기' }).click();
  await expect(tokens).toHaveText(['R1 폐기됨', 'R2 폐기됨', 'R3 사용 중']);
  await expect(figure.getByText('로그인 유지')).toHaveCount(2);
});

test('HTTP 버전 노트에서 패킷을 잃으면 HTTP/2는 모든 파일이, HTTP/3은 CSS만 늦는다', async ({ page }) => {
  await page.goto('/ko/garden/http-versions');

  const figure = page.locator('[data-slot="http-versions"]');
  const loss = figure.getByRole('button', { name: '패킷 유실' });
  await expect(loss).toHaveAttribute('aria-pressed', 'false');

  await expect(async () => {
    await loss.click();
    await expect(loss).toHaveAttribute('aria-pressed', 'true', { timeout: 500 });
  }).toPass();
  expect(await figure.evaluate(node => node.scrollWidth - node.clientWidth)).toBe(0);

  const http2 = figure.getByRole('list', { name: 'HTTP/2' }).getByRole('listitem');
  const http3 = figure.getByRole('list', { name: 'HTTP/3' }).getByRole('listitem');
  await expect(http2).toHaveText([/^CSS.*늦음$/, /^이미지.*늦음$/, /^JS.*늦음$/]);
  await expect(http3).toHaveText([/^CSS.*늦음$/, '이미지제때', 'JS제때']);
});

test('렌더링 파이프라인 노트에서 메인 스레드를 막으면 결과를 설명하고, 화면 밖에서는 멈춘다', async ({ page }) => {
  await page.goto('/ko/garden/browser-rendering-pipeline');

  const figure = page.locator('[data-slot="render-pipeline"]');
  const move = figure.getByRole('switch', { name: '움직이기' });
  await expect(move).not.toBeChecked();
  expect(await figure.evaluate(node => node.scrollWidth - node.clientWidth)).toBe(0);

  // check()는 이미 켜져 있으면 누르지 않고, 눌러도 켜지지 않으면 실패한다.
  await expect(async () => {
    await move.check({ timeout: 500 });
  }).toPass();

  await figure.getByRole('button', { name: '메인 스레드 1초 막기' }).click();
  await expect(figure.getByText('건너뛰었다')).toBeVisible();
  await expect(move).toBeChecked();

  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(move).not.toBeChecked();
});

test('재조정 노트에서 맨 앞을 지우면 index key 목록에서만 메모가 다른 할 일에 붙는다', async ({ page }) => {
  await page.goto('/ko/garden/react-virtual-dom-and-reconciliation');

  const figure = page.locator('[data-slot="list-keys"]');
  // 맨 뒤의 할 일은 몇 번을 지워도 남는다.
  const getLastMemo = (title: string) =>
    figure.getByRole('list', { name: title }).getByRole('textbox', { name: '운동 메모' });
  await expect(getLastMemo('key={i}')).toHaveValue('30분 달리기');
  expect(await figure.evaluate(node => node.scrollWidth - node.clientWidth)).toBe(0);

  await expect(async () => {
    await figure.getByRole('button', { name: '맨 앞 삭제' }).click({ timeout: 500 });
    await expect(getLastMemo('key={i}')).not.toHaveValue('30분 달리기', { timeout: 500 });
  }).toPass();
  await expect(getLastMemo('key={todo.id}')).toHaveValue('30분 달리기');
});
