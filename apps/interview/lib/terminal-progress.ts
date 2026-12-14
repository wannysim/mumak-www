import { randomUUID } from 'node:crypto';

import { parseCloudProgress, type CloudProgress } from '@/lib/cloud-progress';
import { answerLimit } from '@/lib/interview-stops';
import type { Progress } from '@/lib/progress';

export function terminalOrigin(value = 'https://interview.wannysim.com') {
  const url = new URL(value);
  if (
    url.origin === 'null' ||
    (url.protocol !== 'https:' && !/^http:\/\/(?:[a-z0-9-]+\.)*localhost(?::\d+)?$/.test(url.origin)) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  )
    throw new Error('INTERVIEW_TUI_ORIGIN에는 HTTPS 주소 또는 로컬 localhost 주소만 넣어 주세요.');
  return url.origin;
}

export class TerminalSessionExpired extends Error {}

export function createTerminalClient(origin: string, cookie = '', signal?: AbortSignal) {
  async function request(path: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers);
    headers.set('Origin', origin);
    if (cookie) headers.set('Cookie', cookie);
    const timeout = AbortSignal.timeout(25_000);
    try {
      return await fetch(origin + path, {
        ...init,
        headers,
        redirect: 'error',
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
    } catch {
      throw new Error('연습 서버에 연결할 수 없어요. 네트워크와 주소를 확인해 주세요.');
    }
  }

  return {
    async login(secret: string) {
      const response = await request('/api/session', {
        method: 'POST',
        headers: { Authorization: `Bearer ${secret}` },
      });
      if (response.status === 401) throw new Error('접속 키가 올바르지 않아요.');
      const session = response.headers.get('set-cookie')?.split(';', 1)[0];
      if (!response.ok || !session?.startsWith('interview=')) throw new Error('로그인할 수 없어요.');
      cookie = session;
      return session;
    },
    async read() {
      const response = await request('/api/progress');
      if (response.status === 401) return null;
      if (!response.ok) throw new Error('서버에서 학습 기록을 읽을 수 없어요.');
      return parseCloudProgress(await response.json());
    },
    async save(base: CloudProgress, update: (progress: Progress) => Progress, saved: (progress: Progress) => boolean) {
      for (let attempt = 0; attempt < 3; attempt++) {
        // Reapply just this exercise to the latest document when another client saves first.
        if (saved(base.progress)) return base;
        const body = JSON.stringify({
          baseRevision: base.revision,
          revision: randomUUID(),
          progress: update(base.progress),
        });
        const put = () =>
          request('/api/progress', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body,
          });
        // A lost response may follow a successful save. Retry the same revision.
        const response = await put().catch(put);
        if (response.ok) return parseCloudProgress(await response.json());
        if (response.status === 401) throw new TerminalSessionExpired('세션이 만료됐어요. 닫고 다시 로그인해 주세요.');
        if (response.status !== 409) throw new Error('서버가 학습 기록 저장을 완료하지 못했어요.');
        base = parseCloudProgress(await response.json());
      }
      throw new Error('다른 기기에서 기록을 수정 중이에요. 잠시 뒤 다시 시도해 주세요.');
    },
    async followup(topic: string, answer: string) {
      const response = await request('/api/interview-followup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, answer }),
      });
      if (!response.ok) return null;
      const result: unknown = await response.json();
      if (
        result &&
        typeof result === 'object' &&
        'followup' in result &&
        typeof result.followup === 'string' &&
        result.followup.length <= answerLimit
      )
        return result.followup.trim() || null;
      return null;
    },
  };
}
