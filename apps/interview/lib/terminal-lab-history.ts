import { randomUUID } from 'node:crypto';
import { mkdirSync, closeSync, openSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { mergeLabs, recordLab, type LabRecords } from '@/lib/lab/history';
import type { Session } from '@/lib/lab/model';
import { emptyProgress, parseProgress, type Progress } from '@/lib/progress';
import type { createTerminalClient } from '@/lib/terminal-progress';

type Client = Pick<ReturnType<typeof createTerminalClient>, 'read' | 'save' | 'supportsLabs'>;
type Cache = { generation: number; device: string; labs: LabRecords; pending: string[] };
export type LabHistory = ReturnType<typeof createLabHistory>;

function parseCache(raw: string): Cache {
  const { generation = 0, device, labs, pending } = JSON.parse(raw);
  const parsed = parseProgress(JSON.stringify({ ...emptyProgress(), version: 2, labs })).labs;
  if (
    !Number.isSafeInteger(generation) ||
    !parsed ||
    typeof device !== 'string' ||
    !/^[a-f0-9-]{36}$/.test(device) ||
    !Array.isArray(pending) ||
    !pending.every(id => typeof id === 'string' && Object.hasOwn(parsed, id))
  )
    throw new Error();
  return { generation, device, labs: parsed, pending };
}

// Read and change the latest cache in one short transaction across terminal processes.
// A network request must never hold this lock.
function transact(file: string, edit?: (current: Cache) => void): Cache {
  let db: DatabaseSync | undefined;
  try {
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    closeSync(openSync(file, 'a', 0o600));
    db = new DatabaseSync(file, { timeout: 1500 });
    db.exec('CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY, data TEXT NOT NULL)');
    db.exec('BEGIN IMMEDIATE');
    const raw = db.prepare('SELECT data FROM history WHERE id=1').get()?.data;
    const current: Cache =
      raw === undefined ? { generation: 0, device: randomUUID(), labs: {}, pending: [] } : parseCache(String(raw));
    edit?.(current);
    if (edit || raw === undefined)
      db.prepare('INSERT OR REPLACE INTO history VALUES(1,?)').run(JSON.stringify(current));
    db.exec('COMMIT');
    return current;
  } catch (error) {
    throw new Error('실험 기록을 저장하거나 읽을 수 없어 원본을 보존했어요. 파일을 확인해 주세요. ' + file, {
      cause: error,
    });
  } finally {
    db?.close();
  }
}

function pendingLabs(cache: Cache) {
  return Object.fromEntries(cache.pending.map(id => [id, cache.labs[id]!]));
}
export function createLabHistory(file: string, client?: Client) {
  let cache = transact(file);
  let status = client ? '동기화 대기' : '기기 저장 · 로그인 시 동기화';
  let failed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let active: Promise<void> | undefined;
  let redraw = () => {};
  async function exchange() {
    if (!client) return;
    try {
      const sending = transact(file);
      const base = await client.read();
      if (!base) {
        status = '기기 저장 · 로그인 필요';
        return;
      }
      if (!client.supportsLabs()) {
        status = '기기 저장 · 서버 업데이트 필요';
        return;
      }
      const sent = pendingLabs(sending);
      const merged = (p: Progress) => mergeLabs(p.labs, sent);
      const saved = (p: Progress) => JSON.stringify(merged(p)) === JSON.stringify(p.labs ?? {});
      const result = sending.pending.length
        ? await client.save(base, p => ({ ...p, version: 2, labs: merged(p) }), saved)
        : base;
      if (!saved(result.progress)) throw new Error('Missing lab acknowledgement');
      // Keep changes made while the PUT was in flight.
      cache = transact(file, current => {
        // A second terminal may already have stored a newer response.
        if (current.device !== sending.device || current.generation !== sending.generation) return;
        current.generation++;
        current.pending = current.pending.filter(
          id => sent[id]?.at !== current.labs[id]?.at || sent[id]?.mark?.at !== current.labs[id]?.mark?.at
        );
        current.labs = mergeLabs(result.progress.labs, pendingLabs(current));
      });
      status = cache.pending.length ? '동기화 대기' : '동기화 완료';
    } catch {
      status = '기기 저장 · 재시도 대기';
    }
  }
  function sync() {
    active ??= exchange().finally(() => {
      active = undefined;
      redraw();
    });
    return active;
  }
  let interval: ReturnType<typeof setInterval> | undefined;
  return {
    get labs() {
      return cache.labs;
    },
    get status() {
      return failed ? '기기 저장 실패' : status;
    },
    write(before: Session, next: Session, toggle = false) {
      const id = next.id;
      try {
        cache = transact(file, current => {
          const previous = current.labs[id];
          // Another window might already have finished its own run.
          const prior = previous && { ...previous, finished: cache.labs[id]?.finished ?? false };
          current.labs[id] = recordLab(prior, before, next, current.device, toggle);
          if (!current.pending.includes(id)) current.pending.push(id);
        });
        failed = false;
      } catch {
        failed = true;
        return;
      }
      if (client) {
        status = '동기화 대기';
        clearTimeout(timer);
        timer = setTimeout(() => void sync(), 800);
      }
    },
    logout() {
      cache = transact(file, current => {
        current.labs = pendingLabs(current);
        current.device = randomUUID();
      });
    },
    sync,
    start(update = () => {}) {
      if (!client) return;
      redraw = update;
      interval = setInterval(() => void sync(), 30000);
      void sync();
    },
    async close() {
      clearInterval(interval);
      clearTimeout(timer);
      redraw = () => {};
      if (!client || !cache.pending.length) return;
      // Local writes are durable. Do not keep an offline terminal open for a network timeout.
      const timeout = AbortSignal.timeout(1500);
      await Promise.race([
        active ? active.then(() => (cache.pending.length ? sync() : undefined)) : sync(),
        new Promise<void>(resolve => timeout.addEventListener('abort', () => resolve())),
      ]);
    },
  };
}
