import { expect, test } from '@playwright/test';

test.describe('톤 커브 노트', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/ko/garden/tone-curve');
  });

  test('점을 끌면 커브와 장면이 함께 바뀐다', async ({ page }) => {
    const figure = page.getByRole('figure').first();
    const darks = figure.getByRole('slider', { name: '입력 밝기 25% 지점' });
    const filter = figure.locator('feFuncR');
    const before = await filter.getAttribute('tableValues');

    await expect(darks).toHaveAttribute('aria-valuenow', '25');
    await darks.scrollIntoViewIfNeeded();
    const box = (await darks.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;

    // 핸들러가 붙기 전의 입력은 사라지므로 값이 움직일 때까지 끌기를 다시 시도한다.
    await expect(async () => {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y - 60, { steps: 4 });
      await page.mouse.up();
      expect(Number(await darks.getAttribute('aria-valuenow'))).toBeGreaterThan(35);
    }).toPass();

    expect(await filter.getAttribute('tableValues')).not.toBe(before);
  });

  test('폰 화면에서 도식이 가로로 넘치지 않고 점의 조작 영역이 44px 이상이다', async ({ page }) => {
    const figures = page.getByRole('figure');
    await expect(figures).toHaveCount(3);

    const overflows = await figures.evaluateAll(nodes => nodes.map(node => node.scrollWidth - node.clientWidth));
    expect(overflows).toEqual([0, 0, 0]);

    const target = await figures.first().getByRole('slider').first().boundingBox();
    expect(Math.min(target!.width, target!.height)).toBeGreaterThanOrEqual(44);
  });
});

test('히스토그램 노트에서 노출을 올리면 하얗게 날아간 비율이 늘어난다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/ko/garden/histogram');

  const figures = page.locator('[data-slot="histogram"]');
  await expect(figures).toHaveCount(2);
  const overflows = await figures.evaluateAll(nodes => nodes.map(node => node.scrollWidth - node.clientWidth));
  expect(overflows).toEqual([0, 0]);

  const figure = figures.first();
  const exposure = figure.getByRole('slider', { name: '노출' });
  await expect(figure.getByText('하얗게 날아감 0%')).toBeVisible();

  await expect(async () => {
    await exposure.focus();
    await exposure.press('End');
    await expect(figure.getByText('하얗게 날아감 0%')).toBeHidden({ timeout: 500 });
  }).toPass();
});
