import { parseSessionConfig, type SessionConfig } from '@mumak/session/session';

type AdminAuthConfig = SessionConfig;

type Environment = Readonly<Record<string, string | undefined>>;

/** 설정이 없거나 안전하지 않으면 `Missing <VAR>` / `Invalid <VAR>`로 throw한다. 호출부는 503으로 닫는다. */
function readAdminAuthConfig(env: Environment = process.env): AdminAuthConfig {
  const result = parseSessionConfig(env, {
    originVar: 'MEDIA_ADMIN_ORIGIN',
    tokenHashVar: 'MEDIA_ADMIN_TOKEN_SHA256',
    secretVar: 'MEDIA_ADMIN_SESSION_SECRET',
    cookieName: 'mumak-admin-session',
    // 운영 token 길이 규약이 정해진 적이 없어 기존처럼 길이 하한을 두지 않는다.
    minTokenLength: 1,
  });
  if (!result.ok) throw new Error(`${result.reason === 'missing' ? 'Missing' : 'Invalid'} ${result.variable}`);
  return result.config;
}

export { readAdminAuthConfig };
export type { AdminAuthConfig };
