import { parseSessionConfig, type SessionConfig } from '@mumak/session/session';

export {
  createSession,
  SESSION_MAX_AGE_SECONDS,
  sessionCookie,
  verifyLoginToken,
  verifySession,
} from '@mumak/session/session';

export type AuthConfig = SessionConfig;

type Environment = Readonly<Record<string, string | undefined>>;

const LOCAL_ORIGIN = /^http:\/\/(?:[a-z0-9-]+\.)*localhost(?::\d+)?$/;
const PORTLESS_INTERVIEW_URL = /^http:\/\/(?:[a-z0-9-]+\.)*interview\.mumak\.localhost:\d+$/;

/**
 * 로컬 SQLite 모드에서는 Portless가 워크스페이스마다 다른 hostname을 주므로, 설정된 로컬 origin 대신
 * 실제로 접속한 Portless URL을 origin으로 쓴다. Vercel이나 https origin에서는 바꾸지 않는다.
 */
function resolveInterviewOrigin(configuredOrigin: string | undefined, env: Environment) {
  const usePortless =
    env.INTERVIEW_LOCAL_STORE === 'sqlite' &&
    !env.VERCEL &&
    LOCAL_ORIGIN.test(configuredOrigin ?? '') &&
    PORTLESS_INTERVIEW_URL.test(env.PORTLESS_URL ?? '');
  return usePortless ? env.PORTLESS_URL : configuredOrigin;
}

/** 설정이 없거나 안전하지 않으면 null. 호출부는 503으로 닫는다. */
export function readAuthConfig(env: Environment = process.env): AuthConfig | null {
  const result = parseSessionConfig(env, {
    originVar: 'INTERVIEW_ORIGIN',
    tokenHashVar: 'INTERVIEW_TOKEN_SHA256',
    secretVar: 'INTERVIEW_SESSION_SECRET',
    cookieName: 'interview',
    resolveOrigin: resolveInterviewOrigin,
  });
  return result.ok ? result.config : null;
}
