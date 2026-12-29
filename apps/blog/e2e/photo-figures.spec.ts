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

test('고급 커브 노트에서 끝점은 가로로도 움직이고 고른 채널만 바뀐다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/ko/garden/tone-curve-advanced');

  const figures = page.locator('[data-slot="tone-curve"], [data-slot="rgb-curve"]');
  await expect(figures).toHaveCount(5);
  const overflows = await figures.evaluateAll(nodes => nodes.map(node => node.scrollWidth - node.clientWidth));
  expect(overflows).toEqual([0, 0, 0, 0, 0]);

  const blackPoint = figures.first().getByRole('slider', { name: '검정 끝점' });
  await expect(blackPoint).toHaveAttribute('aria-valuetext', '입력 밝기 15%, 출력 밝기 0%');
  await blackPoint.scrollIntoViewIfNeeded();
  await expect(async () => {
    const box = (await blackPoint.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 40, y, { steps: 4 });
    await page.mouse.up();
    await expect(blackPoint).toHaveAttribute('aria-valuetext', /입력 밝기 (2[5-9]|[3-9]\d)%, 출력 밝기 [0-2]%/, {
      timeout: 500,
    });
  }).toPass();

  const rgb = page.locator('[data-slot="rgb-curve"]').first();
  const blueBefore = await rgb.locator('feFuncB').getAttribute('tableValues');
  const redBefore = await rgb.locator('feFuncR').getAttribute('tableValues');
  await rgb.getByRole('slider', { name: '입력 밝기 50% 지점' }).press('PageUp');
  await expect(rgb.locator('feFuncR')).not.toHaveAttribute('tableValues', redBefore!);
  await expect(rgb.locator('feFuncB')).toHaveAttribute('tableValues', blueBefore!);
});

test('화이트밸런스 노트에서 같은 값을 적어도 빛에 따라 파랑이나 주황으로 뜨고, 실제 빛과 같으면 중성이 된다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/ko/garden/white-balance');

  const figure = page.locator('[data-slot="white-balance"]');
  await expect(figure).toHaveCount(1);
  expect(await figure.evaluate(node => node.scrollWidth - node.clientWidth)).toBe(0);

  const entered = figure.getByRole('slider', { name: 'Lightroom에 적는 값' });
  // 이미 5500인 칸에 5500을 다시 적으면 변경으로 치지 않으므로 다른 값을 거친다.
  await expect(async () => {
    await entered.fill('2500');
    await entered.fill('5500');
    await expect(entered).toHaveAttribute('aria-valuetext', '5500K', { timeout: 500 });
  }).toPass();
  await expect(figure.getByText('사진이 파랗게 뜬다')).toBeVisible();

  await figure.getByRole('button', { name: '백열등' }).click();
  await expect(entered).toHaveValue('5500');
  await expect(figure.getByText('사진이 주황으로 뜬다')).toBeVisible();

  await entered.fill('3000');
  await expect(figure.getByText('흰 컵이 하얗게 보인다')).toBeVisible();
});

test('RAW와 JPEG 노트에서 암부를 끌어올리면 JPEG의 줄무늬가 훨씬 뚜렷해진다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/ko/garden/raw-vs-jpeg');

  const figure = page.locator('[data-slot="raw-vs-jpeg"]');
  const lift = figure.getByRole('slider', { name: '암부 끌어올리기' });
  const jpegBands = figure.getByRole('img', { name: /JPEG/ }).locator('rect');
  const rawBands = figure.getByRole('img', { name: /RAW/ }).locator('rect');

  // 끌어올리기 전에는 두 하늘이 같은 수의 띠로 그려진다.
  await expect(jpegBands).toHaveCount(50);
  await expect(rawBands).toHaveCount(50);
  expect(await figure.evaluate(node => node.scrollWidth - node.clientWidth)).toBe(0);

  // 핸들러가 붙기 전의 입력은 사라진다. Home을 먼저 눌러야 다시 시도할 때도 End가 값을 바꾼다.
  await expect(async () => {
    await lift.press('Home');
    await lift.press('End');
    await expect(figure.getByText('JPEG는 줄무늬가 훨씬 뚜렷하다')).toBeVisible({ timeout: 500 });
  }).toPass();

  await expect(lift).toHaveAttribute('aria-valuetext', '+5 stop');
  await expect(jpegBands).toHaveCount(50);
  expect(await rawBands.count()).toBeGreaterThan(200);
});

test('셔터 각도 노트에서 360°까지 열면 모든 fps의 셔터스피드가 한 프레임 시간과 같아진다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/ko/garden/shutter-angle');

  const figure = page.locator('[data-slot="shutter-angle"]');
  await expect(figure.getByRole('listitem')).toHaveText([/1\/48초/, /1\/60초/, /1\/120초/, /1\/240초/]);
  expect(await figure.evaluate(node => node.scrollWidth - node.clientWidth)).toBe(0);

  // 핸들러가 붙기 전의 입력은 사라진다. Home을 먼저 눌러야 다시 시도할 때도 End가 값을 바꾼다.
  const angle = figure.getByRole('slider', { name: '셔터 각도' });
  await expect(async () => {
    await angle.focus();
    await angle.press('Home');
    await angle.press('End');
    await expect(figure.getByText('360 ÷ 360 = 100%')).toBeVisible({ timeout: 500 });
  }).toPass();

  await expect(figure.getByRole('listitem')).toHaveText([/1\/24초/, /1\/30초/, /1\/60초/, /1\/120초/]);
  await expect(figure.getByText('앞 블러가 끝난 곳에서 다음 블러가 시작된다.')).toBeVisible();
});

test('원근 압축 노트에서 줌은 건물과 인물의 비율을 지키고 다가가면 건물만 작아진다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/ko/garden/perspective-compression');

  const figure = page.locator('[data-slot="subject-distance"]');
  const walk = figure.getByRole('button', { name: '걸어서 다가가기' });
  await expect(figure.getByText('사진 속 건물 높이는 인물의 1.05배')).toBeVisible();
  expect(await figure.evaluate(node => node.scrollWidth - node.clientWidth)).toBe(0);

  await expect(async () => {
    await walk.click();
    await expect(walk).toHaveAttribute('aria-pressed', 'true', { timeout: 500 });
  }).toPass();
  await expect(figure.getByText('사진 속 건물 높이는 인물의 0.18배')).toBeVisible();
  await expect(figure.getByText('건물까지 11.0m')).toBeVisible();

  await figure.getByRole('button', { name: '제자리에서 줌인' }).click();
  const size = figure.getByRole('slider', { name: '인물 크기' });
  await size.press('Home');
  await expect(size).toHaveAttribute('aria-valuetext', '초점거리 12mm, 인물까지 11.0m');
  await expect(figure.getByText('사진 속 건물 높이는 인물의 1.05배')).toBeVisible();
});

test('심도 노트에서 인물 크기를 맞추면 또렷한 범위는 그대로고 배경 흐림만 커진다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/ko/garden/depth-of-field');

  const figure = page.locator('[data-slot="depth-of-field"]');
  const focal = figure.getByRole('slider', { name: '초점거리' });
  await expect(async () => {
    await focal.focus();
    await focal.press('Home');
    await focal.press('End');
    await expect(figure.getByText('3.5cm')).toBeVisible({ timeout: 500 });
  }).toPass();
  expect(await figure.evaluate(node => node.scrollWidth - node.clientWidth)).toBe(0);

  await figure.getByRole('switch', { name: '인물 크기 고정' }).click();
  await expect(figure.getByText('26cm')).toBeVisible();
  await expect(figure.getByText('24mm라면 27cm')).toBeVisible();
  await expect(figure.getByText('화면 폭의 5.1%')).toBeVisible();
  await expect(figure.getByText('24mm라면 0.6%')).toBeVisible();
});
