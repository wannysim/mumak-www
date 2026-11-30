import { hasValidSession as hasValidSessionCookie, type SessionConfig } from '@mumak/session/session';

export { createSession, SESSION_MAX_AGE_SECONDS, sessionCookie, verifySession } from '@mumak/session/session';

/** Request/`next/headers`의 Headers에서 admin 세션 쿠키가 정확히 하나 있고 유효한지 확인한다. */
export function hasValidSession(headers: Pick<Headers, 'get'>, config: SessionConfig, now = Date.now()) {
  return hasValidSessionCookie(headers.get('cookie'), config, now);
}
