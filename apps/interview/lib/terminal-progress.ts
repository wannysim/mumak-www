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

export function parseTerminalCookie(origin: string, value: string) {
  const prefix = origin.startsWith('https://') ? '__Host-interview=' : 'interview=';
  // The older production session has no explicit expiry field. The server verifies both formats.
  if (
    !value.startsWith(prefix) ||
    !/^v1\.\d{10}\.(?:\d{10}\.)?[a-f0-9]{32}\.[a-f0-9]{64}$/.test(value.slice(prefix.length))
  )
    return '';
  return value;
}

export class TerminalSessionExpired extends Error {}

export function createTerminalClient(origin: string, cookie = '', signal?: AbortSignal) {
  let labsSupported = false;
  async function request(path: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers);
    headers.set('Origin', origin);
    headers.set('X-Interview-Labs', '1');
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

  function supportsCards() {
    return cookie.split('.').length !== 4;
  }

  function compatibleProgress(progress: Progress): Progress {
    if (supportsCards() || labsSupported || progress.version === 1) return progress;
    if (progress.cards?.length) throw new Error('답변 카드를 저장하려면 웹 서버의 업데이트가 필요해요.');
    // Older servers can compute the current week from attempts, but cannot store rollups.
    const { completedWeeks: _weeks, cards: _cards, ...legacy } = progress;
    return { ...legacy, version: 1 };
  }

  return {
    supportsCards,
    supportsLabs: () => labsSupported,
    async login(secret: string) {
      const response = await request('/api/session', {
        method: 'POST',
        headers: { Authorization: `Bearer ${secret}` },
      });
      if (response.status === 401) throw new Error('접속 키가 올바르지 않아요.');
      const session = response.headers
        .getSetCookie()
        .map(value => parseTerminalCookie(origin, value.split(';', 1)[0] ?? ''))
        .find(Boolean);
      if (!response.ok || !session) throw new Error('로그인할 수 없어요.');
      cookie = session;
      return session;
    },
    async read() {
      const response = await request('/api/progress');
      if (response.status === 401) return null;
      if (!response.ok) throw new Error('서버에서 학습 기록을 읽을 수 없어요.');
      labsSupported = response.headers.get('X-Interview-Labs') === '1';
      return parseCloudProgress(await response.json());
    },
    async save(base: CloudProgress, update: (progress: Progress) => Progress, saved: (progress: Progress) => boolean) {
      for (let attempt = 0; attempt < 3; attempt++) {
        // Reapply just this exercise to the latest document when another client saves first.
        if (saved(base.progress)) return base;
        const body = JSON.stringify({
          baseRevision: base.revision,
          revision: randomUUID(),
          progress: compatibleProgress(update(base.progress)),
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
    async summarize(input: string) {
      const response = await request('/api/story-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: input,
      });
      if (!response.ok) throw new Error('한 줄 요약을 가져오지 못했어요. 서버 설정과 연결을 확인해 주세요.');
      const data: unknown = await response.json();
      if (
        !data ||
        typeof data !== 'object' ||
        !('summary' in data) ||
        typeof data.summary !== 'string' ||
        !data.summary.trim()
      )
        throw new Error('한 줄 요약이 비어 있어요.');
      return data.summary.trim();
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
