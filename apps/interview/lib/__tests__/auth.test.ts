import { createHash } from 'node:crypto';

import { createSession, readAuthConfig, sessionCookie, verifyLoginToken, verifySession } from '../auth';

// 세션 서명·만료·쿠키 속성의 세부 규칙은 @mumak/session이 검증한다. 여기서는 interview의 env 계약만 본다.
const token = 'unit-test-only-not-a-real-key-123456789';
const env = {
  INTERVIEW_ORIGIN: 'https://practice.example.com',
  INTERVIEW_TOKEN_SHA256: createHash('sha256').update(token).digest('hex'),
  INTERVIEW_SESSION_SECRET: 'ab'.repeat(32),
};
const config = readAuthConfig(env)!;

describe('private access boundary', () => {
  it('fails closed for missing or unsafe configuration', () => {
    expect(readAuthConfig({})).toBeNull();
    for (const origin of [
      'http://example.com',
      'https://practice.example.com/',
      'not-url',
      'https://practice.example.com/path',
    ])
      expect(readAuthConfig({ ...env, INTERVIEW_ORIGIN: origin })).toBeNull();
    expect(readAuthConfig({ ...env, INTERVIEW_SESSION_SECRET: 'short' })).toBeNull();
    expect(readAuthConfig({ ...env, INTERVIEW_ORIGIN: 'http://interview.mumak.localhost:1355' })?.secure).toBe(false);
    expect(readAuthConfig({ ...env, INTERVIEW_ORIGIN: 'http://localhost:3008' })?.cookieName).toBe('interview');
  });

  it('uses the active Portless workspace origin only for local SQLite sessions', () => {
    const local = {
      ...env,
      INTERVIEW_LOCAL_STORE: 'sqlite',
      INTERVIEW_ORIGIN: 'http://localhost:3008',
      PORTLESS_URL: 'http://feature.interview.mumak.localhost:1355',
    };
    expect(readAuthConfig(local)?.origin).toBe(local.PORTLESS_URL);
    expect(readAuthConfig({ ...local, VERCEL: '1' })?.origin).toBe(local.INTERVIEW_ORIGIN);
    expect(readAuthConfig({ ...local, INTERVIEW_ORIGIN: env.INTERVIEW_ORIGIN })?.origin).toBe(env.INTERVIEW_ORIGIN);
    expect(readAuthConfig({ ...local, PORTLESS_URL: 'https://example.com' })?.origin).toBe(local.INTERVIEW_ORIGIN);
  });

  it('accepts only the configured key of at least 32 characters', () => {
    expect(verifyLoginToken(`Bearer ${token}`, config)).toBe(true);
    expect(verifyLoginToken(`Bearer ${token}x`, config)).toBe(false);
    expect(verifyLoginToken('Bearer short', config)).toBe(false);
  });

  it('issues sessions bound to the interview origin under its own host-only cookie', () => {
    const session = createSession(config);
    expect(verifySession(session, config)).toBe(true);
    expect(verifySession(session, { ...config, origin: 'https://other.example.com' })).toBe(false);
    expect(sessionCookie(config, session)).toMatch(/^__Host-interview=.*; HttpOnly; SameSite=Strict; .*; Secure$/);
  });
});
