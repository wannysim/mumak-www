import { test, expect } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createTestApp } from 'tui';

import { createTerminalLab } from '../lib/terminal-lab';
import { createLabHistory } from '../lib/terminal-lab-history';
import { cloudFixture } from './cloud-fixture';

test('continues a terminal checkpoint in a browser and returns to the same marked run without regrading', async ({
  page,
}) => {
  const cloud = cloudFixture();
  const dir = mkdtempSync(join(tmpdir(), 'interview-playwright-'));
  const history = createLabHistory(join(dir, 'labs.sqlite'), {
    read: async () => cloud.document,
    supportsLabs: () => true,
    save: async (base, update) => {
      cloud.document.revision = crypto.randomUUID();
      cloud.document.progress = update(base.progress);
      return cloud.document;
    },
  });
  try {
    const app = createTestApp({ ...createTerminalLab('state-snapshot', () => {}, history), columns: 110, rows: 44 });
    app.press('g');
    app.press('4');
    app.press('enter');
    for (let i = 0; i < 11; i++) app.press('enter');
    expect(app.find('새 count 4 · 화면 0')).not.toBeNull();
    await history.sync();
    await cloud.attach(page);
    await page.goto('/');
    await page.getByLabel('접속 키', { exact: true }).fill('e2e-only-key-never-for-production-12345678');
    await page.getByRole('button', { name: '연습실 들어가기' }).click();
    await expect(page.getByLabel('동기화 상태')).toHaveText('서버 저장 완료');
    await page
      .getByRole('navigation')
      .filter({ visible: true })
      .getByRole('button', { name: '문제', exact: true })
      .click();
    await page.getByRole('button', { name: /실험 이어하기/ }).click();
    const lab = page.getByRole('region', { name: '직접 실험' });
    await expect(lab.getByText('새 count 4 · 화면 0', { exact: true })).toBeVisible();
    await lab.getByRole('button', { name: '다음 단계' }).click();
    await expect(lab.getByText('예측 일치 · 결과 4')).toBeVisible();
    await lab.getByLabel('면접 답변 연습').fill('클로저가 count를 기억해요');
    await lab.getByRole('button', { name: '이해했어요' }).click();
    await expect(page.getByLabel('동기화 상태')).toHaveText('서버 저장 완료');
    await history.sync();
    app.resize(109, 44);
    expect(app.find('학습 완료 · 1회')).not.toBeNull();
    expect(app.find('클로저가 count를 기억해요')).not.toBeNull();
    app.press('enter');
    expect(app.find('0/12')).not.toBeNull();
    expect(cloud.document.progress.attempts).toEqual([]);
  } finally {
    await history.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
