import { createHash } from 'node:crypto';

import {
  createSession,
  hasValidSession,
  parseSessionConfig,
  SESSION_MAX_AGE_SECONDS,
  type SessionConfig,
  type SessionConfigOptions,
  sessionCookie,
  verifyLoginToken,
  verifySession,
} from '../session';

const token = 'unit-test-only-not-a-real-key-123456789';
const options: SessionConfigOptions = {
  originVar: 'APP_ORIGIN',
  tokenHashVar: 'APP_TOKEN_SHA256',
  secretVar: 'APP_SESSION_SECRET',
  cookieName: 'app-session',
};
const env = {
  APP_ORIGIN: 'https://app.example.com',
  APP_TOKEN_SHA256: createHash('sha256').update(token).digest('hex'),
  APP_SESSION_SECRET: 'ab'.repeat(32),
};
const now = Date.UTC(2026, 8, 9);

function configFor(overrides: Record<string, string | undefined> = {}, extra: Partial<SessionConfigOptions> = {}) {
  const result = parseSessionConfig({ ...env, ...overrides }, { ...options, ...extra });
  if (!result.ok) throw new Error(`unexpected ${result.reason} ${result.variable}`);
  return result.config;
}

const config = configFor();

describe('parseSessionConfig', () => {
  it('reports which variable is missing or unsafe', () => {
    expect(parseSessionConfig({}, options)).toEqual({ ok: false, reason: 'missing', variable: 'APP_ORIGIN' });
    expect(parseSessionConfig({ ...env, APP_SESSION_SECRET: undefined }, options)).toEqual({
      ok: false,
      reason: 'missing',
      variable: 'APP_SESSION_SECRET',
    });
    for (const origin of [
      'http://app.example.com',
      'https://app.example.com/',
      'https://app.example.com/path',
      'not-url',
    ]) {
      expect(parseSessionConfig({ ...env, APP_ORIGIN: origin }, options)).toMatchObject({
        ok: false,
        reason: 'invalid',
        variable: 'APP_ORIGIN',
      });
    }
    expect(parseSessionConfig({ ...env, APP_TOKEN_SHA256: token }, options)).toMatchObject({
      variable: 'APP_TOKEN_SHA256',
    });
    expect(parseSessionConfig({ ...env, APP_SESSION_SECRET: 'short' }, options)).toMatchObject({
      variable: 'APP_SESSION_SECRET',
    });
  });

  it('allows http only for local hostnames and drops the __Host- prefix there', () => {
    expect(config).toMatchObject({ secure: true, cookieName: '__Host-app-session', minTokenLength: 32 });
    for (const origin of ['http://localhost:3008', 'http://app.mumak.localhost:1355']) {
      expect(configFor({ APP_ORIGIN: origin })).toMatchObject({ origin, secure: false, cookieName: 'app-session' });
    }
  });

  it('lets the app resolve the effective origin from the environment', () => {
    const resolved = configFor(
      { APP_ORIGIN: 'http://localhost:3008', OVERRIDE: 'http://feature.app.mumak.localhost:1355' },
      { resolveOrigin: (configured, e) => e.OVERRIDE ?? configured }
    );
    expect(resolved.origin).toBe('http://feature.app.mumak.localhost:1355');
  });
});

describe('verifyLoginToken', () => {
  it('accepts only the configured token as a bearer credential', () => {
    expect(verifyLoginToken(`Bearer ${token}`, config)).toBe(true);
    for (const bad of [
      null,
      '',
      token,
      `Basic ${token}`,
      `Bearer ${token}x`,
      `Bearer ${token} `,
      'Bearer short',
      `Bearer ${'a'.repeat(513)}`,
    ]) {
      expect(verifyLoginToken(bad, config)).toBe(false);
    }
    expect(verifyLoginToken(`Bearer ${token}`, { ...config, tokenHash: Buffer.alloc(32, 2) })).toBe(false);
  });

  it('honours a per-app minimum token length', () => {
    const shortToken = 'correct-token';
    const lenient = configFor(
      { APP_TOKEN_SHA256: createHash('sha256').update(shortToken).digest('hex') },
      { minTokenLength: 1 }
    );
    expect(verifyLoginToken(`Bearer ${shortToken}`, lenient)).toBe(true);
    expect(verifyLoginToken(`Bearer ${shortToken}`, { ...lenient, minTokenLength: 32 })).toBe(false);
  });
});

describe('sessions', () => {
  it('authenticates signed sessions for exactly seven days', () => {
    const value = createSession(config, now);
    expect(verifySession(value, config, now)).toBe(true);
    expect(verifySession(value, config, now + SESSION_MAX_AGE_SECONDS * 1000 - 1)).toBe(true);
    expect(verifySession(value, config, now + SESSION_MAX_AGE_SECONDS * 1000)).toBe(false);
    expect(verifySession(value, config, now - 1000)).toBe(false);
    expect(value).not.toContain(token);
    expect(createSession(config, now)).not.toBe(value);
  });

  it('invalidates sessions on secret, token or origin rotation', () => {
    const value = createSession(config, now);
    const rotated: SessionConfig[] = [
      { ...config, secret: Buffer.alloc(32, 2) },
      { ...config, tokenHash: Buffer.alloc(32, 2) },
      { ...config, origin: 'https://other.example.com' },
    ];
    for (const changed of rotated) expect(verifySession(value, changed, now)).toBe(false);
  });

  it('rejects altered, malformed and stretched sessions', () => {
    const value = createSession(config, now);
    const [version, issued, expires, nonce] = value.split('.');
    for (const bad of [
      undefined,
      '',
      'bad',
      'a'.repeat(257),
      value.slice(0, -1),
      value.replace('v1.', 'v2.'),
      value.replace(/.$/, value.endsWith('0') ? '1' : '0'),
      // 만료 시각만 늘린 값: 서명이 맞지 않고 수명도 7일이 아니다
      `${version}.${issued}.${Number(expires) + 1}.${nonce}.${'0'.repeat(64)}`,
    ]) {
      expect(verifySession(bad, config, now)).toBe(false);
    }
  });

  it('requires exactly one session cookie in the Cookie header', () => {
    const cookie = `${config.cookieName}=${createSession(config, now)}`;
    expect(hasValidSession(cookie, config, now)).toBe(true);
    expect(hasValidSession(`theme=dark; ${cookie}`, config, now)).toBe(true);
    expect(hasValidSession(`${cookie}; ${cookie}`, config, now)).toBe(false);
    expect(hasValidSession(null, config, now)).toBe(false);
    expect(hasValidSession(`other-app=${createSession(config, now)}`, config, now)).toBe(false);
  });
});

describe('sessionCookie', () => {
  it('uses host-only, HttpOnly, Strict, Secure cookies in production and expires them on logout', () => {
    const cookie = sessionCookie(config, createSession(config));
    expect(cookie).toContain('__Host-app-session=');
    expect(cookie).toContain('; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800; Secure');
    expect(cookie).not.toContain('Domain=');
    expect(sessionCookie(config, '')).toContain('Max-Age=0; Secure');
    const local = configFor({ APP_ORIGIN: 'http://app.mumak.localhost:1355' });
    expect(sessionCookie(local, createSession(local))).not.toContain('; Secure');
  });
});
