/** @vitest-environment node */
import { createHash } from 'node:crypto';

import { readAdminAuthConfig } from '@/src/shared/lib/admin-auth-config';

import { createSession, hasValidSession, sessionCookie } from '../admin-session';
import { authorizeLoginRequest, authorizeUploadRequest } from '../upload-request';

// 세션 서명·만료·변조 거부의 세부 규칙은 @mumak/session이 검증한다. 여기서는 admin 경계만 본다.
const config = readAdminAuthConfig({
  MEDIA_ADMIN_ORIGIN: 'https://admin.example.com',
  MEDIA_ADMIN_TOKEN_SHA256: createHash('sha256').update('test-token').digest('hex'),
  MEDIA_ADMIN_SESSION_SECRET: 'a'.repeat(64),
});

it('reads the admin session cookie from request headers, rejecting duplicates', () => {
  const cookie = `${config.cookieName}=${createSession(config)}`;
  expect(hasValidSession(new Headers({ Cookie: cookie }), config)).toBe(true);
  expect(hasValidSession(new Headers({ Cookie: `${cookie}; ${cookie}` }), config)).toBe(false);
  expect(hasValidSession(new Headers(), config)).toBe(false);
});

it('keeps accepting the existing short operator token', () => {
  const headers = new Headers({ Origin: config.origin, Authorization: 'Bearer test-token' });
  expect(authorizeLoginRequest({ headers }, config)).toEqual({ authorized: true });
});

it('requires cookie and exact Origin for upload mutations; bearer alone no longer uploads', () => {
  const cookie = `${config.cookieName}=${createSession(config)}`;
  const headers = new Headers({ Origin: config.origin, Cookie: cookie });
  expect(authorizeUploadRequest({ headers }, config)).toEqual({ authorized: true });
  headers.delete('Origin');
  expect(authorizeUploadRequest({ headers }, config)).toMatchObject({ status: 403 });
  headers.set('Origin', 'https://evil.example.com');
  expect(authorizeUploadRequest({ headers }, config)).toMatchObject({ status: 403 });
  headers.set('Origin', config.origin);
  headers.delete('Cookie');
  headers.set('Authorization', 'Bearer test-token');
  expect(authorizeUploadRequest({ headers }, config)).toMatchObject({ status: 401 });
});

it('uses its own host-only cookie name, separate from other apps', () => {
  const cookie = sessionCookie(config, createSession(config));
  expect(cookie).toMatch(/^__Host-mumak-admin-session=/);
  expect(cookie).not.toContain('Domain=');
  const local = readAdminAuthConfig({
    MEDIA_ADMIN_ORIGIN: 'http://admin.mumak.localhost:1355',
    MEDIA_ADMIN_TOKEN_SHA256: createHash('sha256').update('test-token').digest('hex'),
    MEDIA_ADMIN_SESSION_SECRET: 'a'.repeat(64),
  });
  expect(local.cookieName).toBe('mumak-admin-session');
});
