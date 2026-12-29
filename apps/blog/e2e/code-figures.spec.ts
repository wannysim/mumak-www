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
