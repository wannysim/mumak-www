import { expect, test, type Page } from '@playwright/test';

import { questions } from '../lib/curriculum';
import { principles } from '../lib/principles';
import { cloudFixture } from './cloud-fixture';

const total = principles.size;
const lessonIds = [...principles.keys()];
/** Local noon n days ago, so a test never sits on a day boundary. */
function daysAgo(days: number) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() - days);
  return date.getTime();
}
const pass = (id: string, days: number) => ({ id, correct: true, at: daysAgo(days) });
const miss = (id: string, days: number) => ({ id, correct: false, at: daysAgo(days) });
const questionTitle = (id: string) => questions.find(question => question.id === id)!.title;

async function enter(page: Page, cloud = cloudFixture()) {
  await cloud.attach(page);
  await page.goto('/');
  await page.getByLabel('접속 키', { exact: true }).fill('e2e-only-key-never-for-production-12345678');
  await page.getByRole('button', { name: '연습실 들어가기' }).click();
  await expect(page.getByRole('heading', { name: '백지에서 꺼내기' })).toBeVisible();
  await expect(page.getByLabel('동기화 상태')).toHaveText('서버 저장 완료');
  return cloud;
}
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const compare = (page: Page) => page.getByRole('button', { name: '정본과 대조하기' });
const sheet = (page: Page) => page.getByRole('list', { name: '정본' });
const part = (page: Page, label: string | RegExp) => sheet(page).getByRole('group', { name: label });
async function markAll(page: Page) {
  for (const button of await sheet(page).getByRole('button', { name: '떠올림' }).all()) await button.click();
}
async function recallAll(page: Page) {
  await markAll(page);
  await page.getByRole('button', { name: '다 떠올렸어요 · 다음' }).click();
}
const nextVisit = (page: Page, text: string) => page.getByRole('status').filter({ hasText: text });

test('hides the diagram, grades missed parts and schedules the next visit on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const cloud = await enter(page);
  await page.getByRole('button', { name: '백지 회상 시작 · 3장' }).click();
  await expect(page.getByRole('heading', { name: '작업 큐의 우선순위' })).toBeFocused();
  await expect(page.getByText('관련 문제 · 이벤트 루프의 출력 순서')).toBeVisible();
  await expect(page.getByLabel('진행')).toHaveText('1 / 3');
  const blank = page.getByRole('list', { name: '빈 그림' });
  await expect(blank).not.toContainText('동기 실행');
  await expect(page.getByText('A → D')).toHaveCount(0);
  await expect(page.getByText('현재 스크립트가 끝나면')).toHaveCount(0);
  await page.getByRole('button', { name: '막히면 단계 이름만 보기' }).click();
  await expect(blank).toContainText('동기 실행');
  await expect(blank).toContainText('다음 타이머');
  await expect(page.getByText('A → D')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '막히면 단계 이름만 보기' })).toHaveCount(0);
  await page.getByLabel(/적어 보기/).fill('동기 코드 다음에 마이크로태스크');
  // The thumb action stays above the fixed bottom navigation.
  const nav = await page.getByRole('navigation', { name: '모바일 주요 메뉴' }).boundingBox();
  const action = await compare(page).boundingBox();
  expect(action!.y + action!.height).toBeLessThanOrEqual(nav!.y);
  expect(action!.height).toBeGreaterThanOrEqual(44);
  await compare(page).click();

  await expect(page.getByRole('heading', { name: '작업 큐의 우선순위' })).toBeFocused();
  await expect(page.getByText('동기 코드 다음에 마이크로태스크')).toBeVisible();
  // Nothing is judged in advance, so a card can never be recorded as recalled by default.
  await expect(sheet(page).getByRole('button', { pressed: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '4곳 더 표시해 주세요' })).toBeDisabled();
  await markAll(page);
  await expect(nextVisit(page, '내일 다시 만나요.')).toBeVisible();
  const missed = part(page, /^마이크로태스크/).getByRole('button', { name: '놓침' });
  await missed.click();
  await expect(missed).toHaveAttribute('aria-pressed', 'true');
  await expect(nextVisit(page, '오늘 다시 만나요.')).toBeVisible();
  // The transfer question keeps its answer folded until asked for.
  await expect(page.getByText('C 안에서 Promise.resolve().then으로 E를 예약하면?')).toBeVisible();
  await expect(page.getByText('A D C E B.', { exact: false })).toBeHidden();
  await page.getByText('예측한 뒤 이유 확인').click();
  await expect(page.getByText('A D C E B.', { exact: false })).toBeVisible();
  expect(await fits(page)).toBe(true);
  await page.getByRole('button', { name: '1곳 놓침 · 기록하고 다음' }).click();

  await expect(page.getByRole('heading', { name: 'await에서 나뉘는 함수' })).toBeFocused();
  await expect(page.getByLabel('진행')).toHaveText('2 / 3');
  // Each card starts blank again: no typed draft, no cue left over from the previous one.
  await expect(page.getByLabel(/적어 보기/)).toHaveValue('');
  await expect(page.getByRole('button', { name: '막히면 단계 이름만 보기' })).toBeVisible();
  await page.getByRole('button', { name: '모르겠어요' }).click();
  await expect(sheet(page).getByRole('button', { name: '놓침', pressed: true })).toHaveCount(4);
  await expect(page.getByText('내가 적은 것')).toHaveCount(0);
  await page.getByRole('button', { name: '4곳 놓침 · 기록하고 다음' }).click();

  await expect(page.getByRole('heading', { name: '함수가 읽는 변수' })).toBeVisible();
  await compare(page).click();
  await recallAll(page);

  await expect(page.getByRole('heading', { name: '1장 떠올리고, 2장은 다시 만나요.' })).toBeFocused();
  await expect(page.getByRole('listitem').filter({ hasText: '함수가 읽는 변수' })).toContainText('내일 다시 만나요.');
  await expect(page.getByRole('listitem').filter({ hasText: '작업 큐의 우선순위' })).toContainText('오늘 다시 만나요.');
  await expect(page.getByLabel('동기화 상태')).toHaveText('서버 저장 완료');
  expect(cloud.document.progress.recalls?.map(({ id, correct }) => [id, correct])).toEqual([
    ['event-loop', false],
    ['await-order', false],
    ['closures', true],
  ]);
  // Missed cards can be retried at once, and only those.
  await page.getByRole('button', { name: '놓친 2장 다시 떠올리기' }).click();
  await expect(page.getByRole('heading', { name: '작업 큐의 우선순위' })).toBeVisible();
  await expect(page.getByLabel('진행')).toHaveText('1 / 2');
  await compare(page).click();
  await recallAll(page);
  await page.getByRole('button', { name: '모르겠어요' }).click();
  await page.getByRole('button', { name: '4곳 놓침 · 기록하고 다음' }).click();
  await expect(page.getByRole('heading', { name: '1장 떠올리고, 1장은 다시 만나요.' })).toBeVisible();
  // Relearning a missed card the same day brings it back tomorrow, not today.
  await expect(page.getByRole('listitem').filter({ hasText: '작업 큐의 우선순위' })).toContainText('내일 다시 만나요.');
  await page.getByRole('button', { name: '오늘로 돌아가기' }).click();

  // Recall counts as a day of practice and survives a reload.
  await expect(page.getByText('이번 주 1 / 3 정거장')).toBeVisible();
  await expect(page.getByText('다시 떠올릴 그림 1장이 기다려요.')).toBeVisible();
  await expect(page.getByLabel('동기화 상태')).toHaveText('서버 저장 완료');
  await page.reload();
  await expect(page.getByText('다시 떠올릴 그림 1장이 기다려요.')).toBeVisible();
  await expect(page.getByRole('button', { name: '백지 회상 시작 · 4장' })).toBeVisible();
  expect(cloud.document.progress.recalls).toHaveLength(5);
});

test('due diagrams come first, longest overdue first, and each pass climbs the ladder', async ({ page }) => {
  const cloud = cloudFixture();
  cloud.document.progress.version = 2;
  cloud.document.progress.recalls = [miss('closures', 2), pass('event-loop', 1), pass('state-snapshot', 0)];
  await enter(page, cloud);
  await expect(page.getByText('다시 떠올릴 그림 2장이 기다려요.')).toBeVisible();
  // Two due, three new. The diagram recalled today is waiting and stays out.
  await page.getByRole('button', { name: '백지 회상 시작 · 5장' }).click();
  await expect(page.getByRole('heading', { name: '함수가 읽는 변수' })).toBeVisible();
  await compare(page).click();
  await markAll(page);
  await expect(nextVisit(page, '내일 다시 만나요.')).toBeVisible();
  await page.getByRole('button', { name: '다 떠올렸어요 · 다음' }).click();
  await expect(page.getByRole('heading', { name: '작업 큐의 우선순위' })).toBeVisible();
  await compare(page).click();
  await markAll(page);
  await expect(nextVisit(page, '3일 뒤 다시 만나요.')).toBeVisible();
  await page.getByRole('button', { name: '다 떠올렸어요 · 다음' }).click();
  await expect(page.getByRole('heading', { name: 'await에서 나뉘는 함수' })).toBeVisible();
  await expect(page.getByLabel('진행')).toHaveText('3 / 5');
  // Leaving in the middle keeps what was graded and nothing else.
  await page.getByRole('button', { name: '오늘', exact: true }).first().click();
  await expect(page.getByText('보지 않고 원리를 그려 보고, 정본과 대조해요.')).toBeVisible();
  await expect(page.getByRole('button', { name: '백지 회상 시작 · 3장' })).toBeVisible();
  await expect(page.getByLabel('동기화 상태')).toHaveText('서버 저장 완료');
  expect(cloud.document.progress.recalls).toHaveLength(5);
});

test('the fifth successful day retires a diagram, and a miss at the top restarts it', async ({ page }) => {
  const cloud = cloudFixture();
  cloud.document.progress.version = 2;
  cloud.document.progress.recalls = [32, 31, 28, 21].flatMap(days => [
    pass('event-loop', days),
    pass('closures', days),
  ]);
  await enter(page, cloud);
  await expect(page.getByText(`졸업 0 / ${total}`)).toBeVisible();
  await page.getByRole('button', { name: /백지 회상 시작/ }).click();
  await expect(page.getByRole('heading', { name: '작업 큐의 우선순위' })).toBeVisible();
  await compare(page).click();
  await markAll(page);
  await expect(nextVisit(page, '다섯 번 떠올렸어요. 이 그림은 졸업이에요.')).toBeVisible();
  await page.getByRole('button', { name: '다 떠올렸어요 · 다음' }).click();
  await expect(page.getByRole('heading', { name: '함수가 읽는 변수' })).toBeVisible();
  await page.getByRole('button', { name: '모르겠어요' }).click();
  await expect(nextVisit(page, '오늘 다시 만나요.')).toBeVisible();
  await page.getByRole('button', { name: '4곳 놓침 · 기록하고 다음' }).click();
  await page.getByRole('button', { name: '오늘', exact: true }).first().click();
  await expect(page.getByText(`졸업 1 / ${total}`)).toBeVisible();
  await expect(page.getByText('다시 떠올릴 그림 1장이 기다려요.')).toBeVisible();
});

test('says when the next diagram returns once today is done, and when everything is retired', async ({
  page,
  browser,
}) => {
  const cloud = cloudFixture();
  cloud.document.progress.version = 2;
  cloud.document.progress.recalls = lessonIds.map(id => pass(id, 0));
  await enter(page, cloud);
  await expect(page.getByText('오늘 볼 그림은 다 봤어요. 다음은 내일이에요.')).toBeVisible();
  await expect(page.getByRole('button', { name: /백지 회상 시작/ })).toHaveCount(0);
  await page.getByRole('button', { name: '백지 회상 일정 보기' }).click();
  await expect(page.getByRole('heading', { name: '오늘 볼 그림은 다 봤어요' })).toBeVisible();
  await expect(page.getByText('다음 그림은 내일 돌아와요.', { exact: false })).toBeVisible();
  await expect(compare(page)).toHaveCount(0);
  await page.getByRole('button', { name: '오늘로 돌아가기' }).click();
  await expect(page.getByRole('heading', { name: '이동 중에도, 한 문제만 더.' })).toBeVisible();

  const retired = cloudFixture();
  retired.document.progress.version = 2;
  retired.document.progress.recalls = [40, 39, 36, 29, 8].flatMap(days => lessonIds.map(id => pass(id, days)));
  const context = await browser.newContext();
  const second = await context.newPage();
  try {
    await enter(second, retired);
    await expect(second.getByText('모든 그림을 졸업했어요.')).toBeVisible();
    await expect(second.getByText(`졸업 ${total} / ${total}`)).toBeVisible();
    await second.getByRole('button', { name: '백지 회상 일정 보기' }).click();
    await expect(second.getByText('모든 그림을 졸업했어요.', { exact: false })).toBeVisible();
  } finally {
    await context.close();
  }
});

test('marks are reversible from the keyboard and an ungraded card is never recorded', async ({ page }) => {
  const cloud = await enter(page);
  await page.getByRole('button', { name: '백지 회상 시작 · 3장' }).click();
  await compare(page).click();
  await markAll(page);
  const missed = part(page, '규칙').getByRole('button', { name: '놓침' });
  const recalled = part(page, '규칙').getByRole('button', { name: '떠올림' });
  await missed.focus();
  await page.keyboard.press('Space');
  await expect(missed).toHaveAttribute('aria-pressed', 'true');
  await expect(recalled).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('button', { name: '1곳 놓침 · 기록하고 다음' })).toBeVisible();
  await recalled.focus();
  await page.keyboard.press('Enter');
  await expect(missed).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('button', { name: '다 떠올렸어요 · 다음' })).toBeVisible();
  await expect(nextVisit(page, '내일 다시 만나요.')).toBeVisible();
  // Walking away before grading leaves the card new.
  await page.getByRole('button', { name: '오늘', exact: true }).first().click();
  await expect(page.getByRole('button', { name: '백지 회상 시작 · 3장' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: '백지 회상 시작 · 3장' })).toBeVisible();
  expect(cloud.document.progress.recalls).toBeUndefined();
  expect(cloud.document.progress.attempts).toEqual([]);
});

test('a correctly answered question returns on its review day without a bookmark', async ({ page }) => {
  const cloud = cloudFixture();
  cloud.document.progress.attempts = [pass('closures', 1), pass('race', 0), pass('keys', 3), pass('keys', 2)];
  await enter(page, cloud);
  // closures is due after one day; keys waits three days after its second success; race was answered today.
  const reviewCount = page.getByRole('button', { name: /다시 볼 문제/ });
  await expect(reviewCount).toContainText('1');
  await reviewCount.click();
  await expect(page.getByRole('button', { name: questionTitle('closures') })).toBeVisible();
  await expect(page.getByRole('button', { name: questionTitle('race') })).toHaveCount(0);
  await expect(page.getByRole('button', { name: questionTitle('keys') })).toHaveCount(0);
  await page
    .getByRole('navigation')
    .filter({ visible: true })
    .getByRole('button', { name: '오늘', exact: true })
    .click();
  // Timed practice opens the due question before anything unsolved.
  await page.getByRole('button', { name: '5분 연습 출발' }).click();
  await expect(page.getByRole('heading', { name: questionTitle('closures') })).toBeVisible();
  await expect(page.getByLabel('동기화 상태')).toHaveText('서버 저장 완료');
  expect(cloud.document.progress.review).toEqual([]);
});

test('recall and comparison fit narrow phones and wide desktops', async ({ page }) => {
  await enter(page);
  await page.getByRole('button', { name: '백지 회상 시작 · 3장' }).click();
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 700 });
    expect(await fits(page)).toBe(true);
    await expect(compare(page)).toBeInViewport();
  }
  await page.getByRole('button', { name: '막히면 단계 이름만 보기' }).click();
  await page.getByLabel(/적어 보기/).fill('가'.repeat(600));
  await compare(page).click();
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 700 });
    expect(await fits(page)).toBe(true);
    await expect(page.getByRole('button', { name: '4곳 더 표시해 주세요' })).toBeInViewport();
  }
  await recallAll(page);
  await page.getByRole('button', { name: '모르겠어요' }).click();
  await page.getByRole('button', { name: '4곳 놓침 · 기록하고 다음' }).click();
  await compare(page).click();
  await recallAll(page);
  await expect(page.getByRole('button', { name: '놓친 1장 다시 떠올리기' })).toBeInViewport();
  expect(await fits(page)).toBe(true);
});
