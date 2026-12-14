import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ProgressWrite } from '@/lib/cloud-progress';
import { emptyProgress, recordAttempt } from '@/lib/progress';
import { createTerminalClient, parseTerminalCookie, terminalOrigin } from '@/lib/terminal-progress';

describe('terminal progress', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['https://interview.example.com', '__Host-interview', '1797250000'],
    ['https://interview.example.com', '__Host-interview', '1797250000.1797854800'],
    ['http://localhost:3008', 'interview', '1797250000.1797854800'],
  ])('accepts and reloads the session cookie for %s (%s)', async (origin, name, timestamps) => {
    const cookie = `${name}=v1.${timestamps}.${'a'.repeat(32)}.${'b'.repeat(64)}`;
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      if (init.method === 'POST') {
        const headers = new Headers();
        headers.append('Set-Cookie', 'other=ignored; Path=/');
        headers.append('Set-Cookie', `${cookie}; Path=/; HttpOnly`);
        return new Response(null, { status: 204, headers });
      }
      expect(new Headers(init.headers).get('Cookie')).toBe(cookie);
      return Response.json({ revision: null, progress: emptyProgress() });
    });
    vi.stubGlobal('fetch', fetchMock);
    const client = createTerminalClient(origin);
    const stored = await client.login('test-only-key');
    expect(stored).toBe(cookie);
    expect(await client.read()).toEqual({ revision: null, progress: emptyProgress() });
    expect(await createTerminalClient(origin, parseTerminalCookie(origin, stored)).read()).not.toBeNull();
    const otherOrigin = origin.startsWith('https:') ? 'http://localhost:3008' : 'https://interview.example.com';
    expect(parseTerminalCookie(otherOrigin, stored)).toBe('');
  });

  it('reapplies a single terminal attempt to a concurrent web save', async () => {
    const oldRevision = '11111111-1111-1111-1111-111111111111';
    const webRevision = '22222222-2222-2222-2222-222222222222';
    const webProgress = {
      ...emptyProgress(),
      version: 2 as const,
      notes: { 'ownership:0': '웹에서 남긴 메모' },
      cards: [{ topic: 'race', at: 123, answer: '첫 답변', followup: '꼬리질문?', reply: '두 번째 답변' }],
    };
    const writes: ProgressWrite[] = [];
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      expect(new Headers(init.headers).get('Cookie')).toBe('interview=fixture');
      expect(init.redirect).toBe('error');
      if (init.method !== 'PUT') return Response.json({ revision: oldRevision, progress: emptyProgress() });
      const write = JSON.parse(String(init.body)) as ProgressWrite;
      writes.push(write);
      return write.baseRevision === oldRevision
        ? Response.json({ revision: webRevision, progress: webProgress }, { status: 409 })
        : Response.json({ revision: write.revision, progress: write.progress });
    });
    const client = createTerminalClient('https://interview.example.com', 'interview=fixture');
    const base = await client.read();
    expect(base).not.toBeNull();
    const saved = await client.save(
      base!,
      progress => recordAttempt(progress, 'race', true, 456),
      progress => progress.attempts.some(attempt => attempt.id === 'race' && attempt.at === 456)
    );
    expect(writes.map(write => write.baseRevision)).toEqual([oldRevision, webRevision]);
    expect(saved.progress).toMatchObject({
      notes: webProgress.notes,
      cards: webProgress.cards,
      attempts: [{ id: 'race', at: 456, correct: true }],
    });
  });

  it('writes the legacy progress format when a quiz completes the third practice day', async () => {
    const before = {
      revision: null,
      progress: {
        ...emptyProgress(),
        attempts: [
          { id: 'race', correct: true, at: new Date(2026, 11, 14, 12).getTime() },
          { id: 'race', correct: true, at: new Date(2026, 11, 15, 12).getTime() },
        ],
      },
    };
    const cookie = `__Host-interview=v1.1797250000.${'a'.repeat(32)}.${'b'.repeat(64)}`;
    const write = vi.fn(async (_url: string, init: RequestInit) => {
      const write = JSON.parse(String(init.body)) as ProgressWrite;
      expect(write.progress.version).toBe(1);
      expect(write.progress.completedWeeks).toBeUndefined();
      return Response.json({ revision: write.revision, progress: write.progress });
    });
    vi.stubGlobal('fetch', write);
    const client = createTerminalClient('https://interview.example.com', cookie);
    expect(client.supportsCards()).toBe(false);
    const after = await client.save(
      before,
      progress => recordAttempt(progress, 'race', true, new Date(2026, 11, 16, 12).getTime()),
      () => false
    );
    expect(after.progress.attempts).toHaveLength(3);
  });

  it('retries a lost save response with the same revision and payload', async () => {
    const writes: string[] = [];
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      const body = String(init.body);
      writes.push(body);
      if (writes.length === 1) throw new TypeError('connection reset');
      const write = JSON.parse(body) as ProgressWrite;
      return Response.json({ revision: write.revision, progress: write.progress });
    });
    const client = createTerminalClient('https://interview.example.com');
    const result = await client.save(
      { revision: null, progress: emptyProgress() },
      progress => recordAttempt(progress, 'race', false, 456),
      () => false
    );
    expect(writes).toEqual([writes[0], writes[0]]);
    expect(result.progress.attempts).toEqual([{ id: 'race', at: 456, correct: false }]);
  });

  it('accepts HTTPS and local development origins and rejects credentials or a remote HTTP origin', () => {
    expect(terminalOrigin('http://interview.mumak.localhost:1355')).toBe('http://interview.mumak.localhost:1355');
    expect(() => terminalOrigin('http://interview.example.com')).toThrow('INTERVIEW_TUI_ORIGIN');
    expect(() => terminalOrigin('https://secret@example.com')).toThrow('INTERVIEW_TUI_ORIGIN');
  });
});
