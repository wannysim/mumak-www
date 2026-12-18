import { verifyLoginToken } from '@mumak/session/session';

import type { AdminAuthConfig } from '@/src/shared/lib/admin-auth-config';
import { hasValidSession } from '@/src/shared/lib/admin-session';

type AuthorizationResult =
  | { authorized: true }
  | { authorized: false; status: 401 | 403; code: 'invalid-origin' | 'unauthorized' };

function authorizeLoginRequest(request: Pick<Request, 'headers'>, config: AdminAuthConfig): AuthorizationResult {
  if (request.headers.get('origin') !== config.origin) {
    return { authorized: false, status: 403, code: 'invalid-origin' };
  }
  return verifyLoginToken(request.headers.get('authorization'), config)
    ? { authorized: true }
    : { authorized: false, status: 401, code: 'unauthorized' };
}

function authorizeUploadRequest(request: Pick<Request, 'headers'>, config: AdminAuthConfig): AuthorizationResult {
  if (request.headers.get('origin') !== config.origin) {
    return { authorized: false, status: 403, code: 'invalid-origin' };
  }
  return hasValidSession(request.headers, config)
    ? { authorized: true }
    : { authorized: false, status: 401, code: 'unauthorized' };
}

export { authorizeUploadRequest, authorizeLoginRequest };
export type { AuthorizationResult };
