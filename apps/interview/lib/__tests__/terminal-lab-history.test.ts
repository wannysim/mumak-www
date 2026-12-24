import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createTestApp } from 'tui';
import { it, expect, vi, afterEach } from 'vitest';

import { emptyCloudProgress, type ProgressWrite } from '../cloud-progress';
import { labDetail, labEntries, labStarted, labStatus, labSummary, mergeLabs, recordLab } from '../lab/history';
import { labs, move, present, resumeLab, start } from '../lab/model';
import { emptyProgress, parseProgress, recordAttempt, understoodIds } from '../progress';
import { createTerminalLab } from '../terminal-lab';
import { createLabBrowser } from '../terminal-lab-browser';
import { createLabHistory } from '../terminal-lab-history';
import { createTerminalClient } from '../terminal-progress';

const id = 'state-snapshot';
const device = '12345678-aaaa-bbbb-cccc-123456789012';
const dirs: string[] = [];
function newFile() {
  const dir = mkdtempSync(join(tmpdir(), 'lab-test-'));
  dirs.push(dir);
  return join(dir, 'progress.sqlite');
}
afterEach(() => {
  vi.unstubAllGlobals();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

it('keeps a lab at 실험 전 until a step is taken, and reserves 이해했어요 for the explicit mark', () => {
  const idle = start('cart');
  // Typing a condition or a prediction saves a record, which alone must not read as studying.
  const typed = recordLab(undefined, idle, { ...idle, prediction: '1' }, device);
  expect(typed.position).toBe(0);
  expect(labStarted(typed)).toBe(false);
  expect(labStatus(typed)).toBe('실험 전');
  expect(labDetail(typed)).toBe('실험 전');
  expect(labStatus(undefined)).toBe('실험 전');
  expect(labEntries({ cart: typed })).toEqual([]);
  const stepped = recordLab(typed, idle, move(idle, 1), device);
  expect(labStatus(stepped)).toBe('실험 중');
  const finished = recordLab(stepped, idle, move(idle, idle.steps.length), device);
  expect(labStatus(finished)).toBe('실험 완료');
  // Finishing never marks: only the learner's toggle does, and it survives a restart to step 0.
  expect(labSummary({ cart: finished }, 46)).toEqual({ completed: 0, text: '이해했어요 0/46 · 실험 완료 1' });
  const marked = recordLab(finished, idle, idle, device, true);
  expect(labStatus(marked)).toBe('이해했어요');
  const restarted = recordLab(marked, move(idle, idle.steps.length), start('cart'), device);
  expect(restarted.position).toBe(0);
  expect(labStatus(restarted)).toBe('이해했어요');
  expect(labSummary({ cart: restarted }, 46).text).toBe('이해했어요 1/46 · 실험 완료 1');
  expect(labStatus(recordLab(restarted, idle, idle, device, true))).toBe('실험 완료');
});

it('restores every simulation from small checkpoints without changing quiz grades or revealing examples', () => {
  const progress = recordAttempt(emptyProgress(), 'race', true);
  for (const [key, lab] of labs) {
    const state = start(key, lab.samples[1]);
    const done = { ...move(state, state.steps.length), prediction: state.answer, explanation: '이유', revealed: true };
    const record = recordLab(undefined, state, done, device, true);
    const backup = parseProgress(JSON.stringify({ ...progress, version: 2, labs: { [key]: record } }));
    const restored = resumeLab(key, backup.labs![key]);
    expect(restored.steps).toEqual(state.steps);
    expect(present(restored).feedback).toContain('예측 일치');
    expect(present(restored).example).toBeUndefined();
    expect(restored.explanation).toBe('이유');
    expect([...understoodIds(backup)]).toEqual(['race']);
    expect(backup.attempts).toEqual(progress.attempts);
  }
  expect(parseProgress(JSON.stringify(emptyProgress()))).toEqual(emptyProgress());
});

it('persists progress offline, counts each run once and keeps marked labs open for unlimited review', () => {
  const file = newFile();
  function open() {
    const history = createLabHistory(file);
    const app = createTestApp({ ...createTerminalLab(id, vi.fn(), history), columns: 105, rows: 48 });
    return { app, history };
  }
  const first = open();
  expect(first.history.labs).toEqual({});
  first.app.press('g');
  first.app.press('4');
  first.app.press('enter');
  for (let i = 0; i < 8; i++) first.app.press('enter');
  expect(statSync(file).mode & 0o777).toBe(0o600);
  const { app, history } = open();
  expect(app.find('8/12')).not.toBeNull();
  expect(history.labs[id]?.prediction).toBe('4');
  for (let i = 0; i < 4; i++) app.press('enter');
  expect(app.find('예측 일치 · 결과 4')).not.toBeNull();
  expect(labSummary(history.labs, 46).completed).toBe(0);
  app.press('m');
  app.input('스냅샷은 유지돼요');
  app.press('ctrl+s');
  app.input('ㅕ');
  app.press('left');
  app.press('right');
  const marked = open();
  expect(marked.app.find('스냅샷은 유지돼요')).not.toBeNull();
  expect(labDetail(marked.history.labs[id])).toContain('이해했어요 · 1회');
  const browser = createTestApp({ ...createLabBrowser(vi.fn(), marked.history), columns: 32, rows: 16 });
  expect(browser.find('이해했어요 1/46')).not.toBeNull();
  browser.type(id);
  browser.press('enter');
  browser.press('enter');
  expect(browser.find('0/12')).not.toBeNull();
  for (let i = 0; i < 12; i++) browser.press('enter');
  expect(labDetail(marked.history.labs[id])).toContain('이해했어요 · 2회');
  expect(marked.history.labs[id]?.memo?.text).toBe('스냅샷은 유지돼요');
  browser.press('u');
  expect(labDetail(marked.history.labs[id])).toContain('실험 완료 · 2회');
  browser.press('n');
  browser.press('enter');
  expect(open().app.find('useState(0)')).not.toBeNull();
  expect(open().history.labs[id]).toMatchObject({ initial: 0, input: '4 1 c1 p1 c3 p1', position: 1 });
});

it('merges offline reviews with a web edit and retries without losing or duplicating completions', async () => {
  const file = newFile();
  const state = start(id);
  const done = move(state, 12);
  const offline = createLabHistory(file);
  offline.write(state, done);
  offline.write(done, done, true);
  let supported = false,
    online = false;
  const cloud = emptyCloudProgress();
  cloud.progress = {
    ...cloud.progress,
    version: 2,
    notes: { 'ownership:0': '웹 기록' },
    labs: { [id]: recordLab(undefined, state, done, device) },
  };
  let puts = 0;
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    if (!online) throw new Error('offline');
    if (init.method === 'PUT') {
      puts++;
      const write = JSON.parse(String(init.body)) as ProgressWrite;
      cloud.progress = write.progress;
      cloud.revision = write.revision;
      if (puts <= 2) throw new Error('lost response');
    }
    return Response.json(cloud, { headers: { 'X-Interview-Labs': supported ? '1' : '0' } });
  });
  const client = createTerminalClient('http://localhost:3008');
  const history = createLabHistory(file, client);
  await history.sync();
  expect(history.status).toContain('재시도');
  online = true;
  await history.sync();
  expect(history.status).toContain('서버 업데이트');
  expect(puts).toBe(0);
  supported = true;
  await history.sync();
  expect(history.status).toContain('재시도');
  const reopened = createLabHistory(file, client);
  await reopened.sync();
  expect(reopened.status).toBe('동기화 완료');
  expect(puts).toBe(2);
  expect(labDetail(cloud.progress.labs?.[id])).toContain('이해했어요 · 2회');
  expect(cloud.progress.notes['ownership:0']).toBe('웹 기록');
  expect(mergeLabs(cloud.progress.labs, reopened.labs)).toEqual(cloud.progress.labs);
  reopened.logout();
  expect(createLabHistory(file).labs).toEqual({});
});

it('does not overwrite corrupt files or accept unknown or oversized checkpoints', () => {
  const file = newFile();
  writeFileSync(file, 'broken');
  expect(() => createLabHistory(file)).toThrow(/원본/);
  expect(readFileSync(file, 'utf8')).toBe('broken');
  const state = start(id);
  const record = recordLab(undefined, state, state, device);
  for (const labs of [
    { unknown: record },
    { [id]: { ...record, position: -1 } },
    { [id]: { ...record, explanation: 'a'.repeat(1001) } },
  ]) {
    expect(() => parseProgress(JSON.stringify({ ...emptyProgress(), version: 2, labs }))).toThrow(/지원하는 연습 기록/);
  }
});

it('serializes writes from two terminals and preserves edits made during a sync', async () => {
  const file = newFile();
  const other = createLabHistory(file);
  const state = start(id);
  const done = move(state, 12);
  const event = start('event-loop');
  const cloud = emptyCloudProgress();
  const first = createLabHistory(file, {
    read: async () => cloud,
    supportsLabs: () => true,
    save: async (base, update) => {
      cloud.progress = update(base.progress);
      other.write(event, move(event, 2));
      return cloud;
    },
  });
  first.write(state, done);
  other.write(event, move(event, 1));
  await first.sync();
  expect(first.labs['event-loop']?.position).toBe(2);
  expect(cloud.progress.labs?.['event-loop']?.position).toBe(1);
  expect(labDetail(createLabHistory(file).labs[id])).toContain('1회');
  first.logout();
  const offline = createLabHistory(file);
  expect(offline.labs['event-loop']?.position).toBe(2);
  expect(offline.labs[id]).toBeUndefined();
  offline.write(state, done);
  expect(labDetail(mergeLabs(cloud.progress.labs, offline.labs)[id])).toContain('2회');
  await first.close();
});

it('ignores a late GET after a different terminal saved and acknowledged the next run', async () => {
  const file = newFile();
  const stale = emptyCloudProgress();
  const cloud = emptyCloudProgress();
  let release!: (value: typeof cloud) => void;
  const delayed = new Promise<typeof cloud>(resolve => {
    release = resolve;
  });
  const client = {
    supportsLabs: () => true,
    read: async () => cloud,
    save: vi.fn<ReturnType<typeof createTerminalClient>['save']>(async (base, update) => {
      cloud.progress = update(base.progress);
      return cloud;
    }),
  };
  const slow = createLabHistory(file, { ...client, read: () => delayed });
  const fast = createLabHistory(file, client);
  const waiting = slow.sync();
  const state = start('cart');
  const done = move(state, 3);
  fast.write(state, done);
  await fast.sync();
  release(stale);
  await waiting;
  const offline = createLabHistory(file);
  expect(labDetail(offline.labs.cart)).toContain('1회');
  offline.write(done, present(done).restart());
  offline.write(state, done);
  expect(labDetail(offline.labs.cart)).toContain('2회');
  await fast.close();
});
