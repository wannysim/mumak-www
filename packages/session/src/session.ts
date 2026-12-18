import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * 개인용 앱(admin, interview)의 단일 운영자 로그인 세션.
 *
 * - 운영자는 bearer token으로 로그인하고, 서버는 token 원문 대신 sha256 digest만 env로 받는다.
 * - 세션은 `v1.<발급초>.<만료초>.<nonce>.<서명>` 형태의 HMAC-SHA256 서명 값이다. 서명은 origin과
 *   token digest에도 묶이므로 token·secret·origin 중 하나만 바뀌어도 기존 세션은 모두 무효가 된다.
 * - 쿠키는 앱마다 따로 굽는다. https에서는 `__Host-` 접두사로 Domain 지정을 막아, 다른 서브도메인
 *   (blog, Vercel preview 등)으로 세션이 전송되거나 덮어써지지 않게 한다.
 * - 요청 Origin 검사는 앱마다 응답 형태가 달라 각 앱 라우트가 맡는다.
 */

export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

/** Authorization 헤더 상한. `Bearer ` + 512자 token. */
const MAX_AUTHORIZATION_LENGTH = 519;
const MAX_SESSION_LENGTH = 256;
const HEX_64 = /^[0-9a-f]{64}$/;
const SESSION_PATTERN = /^(v1\.(\d{1,12})\.(\d{1,12})\.[0-9a-f]{32})\.([0-9a-f]{64})$/;

type Environment = Readonly<Record<string, string | undefined>>;

export type SessionConfig = {
  /** 앱의 정확한 origin. 서명과 요청 Origin 검사에 쓴다. */
  origin: string;
  tokenHash: Buffer;
  secret: Buffer;
  /** https면 `__Host-` 접두사가 붙은 이름 */
  cookieName: string;
  secure: boolean;
  minTokenLength: number;
};

export type SessionConfigOptions = {
  originVar: string;
  tokenHashVar: string;
  secretVar: string;
  /** `__Host-` 접두사를 뺀 쿠키 이름. 앱마다 다르게 둬 쿠키가 섞이지 않게 한다. */
  cookieName: string;
  /** 로그인 token 최소 길이. 기본 32자. */
  minTokenLength?: number;
  /** 설정된 origin을 실행 환경에 맞게 바꾼다(예: 로컬 Portless 워크스페이스 URL). */
  resolveOrigin?: (configuredOrigin: string | undefined, env: Environment) => string | undefined;
};

export type SessionConfigResult =
  | { ok: true; config: SessionConfig }
  | { ok: false; reason: 'missing' | 'invalid'; variable: string };

function isLocalHostname(hostname: string) {
  return hostname === 'localhost' || hostname.endsWith('.localhost');
}

/** https origin 또는 로컬 http origin(`localhost`, `*.localhost`)만 받는다. 경로·후행 슬래시는 거부한다. */
function parseOrigin(origin: string) {
  try {
    const url = new URL(origin);
    const secure = url.protocol === 'https:';
    if (url.origin !== origin) return null;
    if (!secure && !(url.protocol === 'http:' && isLocalHostname(url.hostname))) return null;
    return { secure };
  } catch {
    return null;
  }
}

export function parseSessionConfig(env: Environment, options: SessionConfigOptions): SessionConfigResult {
  const origin = options.resolveOrigin ? options.resolveOrigin(env[options.originVar], env) : env[options.originVar];
  const tokenHashHex = env[options.tokenHashVar];
  const secretHex = env[options.secretVar];

  for (const [variable, value] of [
    [options.originVar, origin],
    [options.tokenHashVar, tokenHashHex],
    [options.secretVar, secretHex],
  ] as const) {
    if (!value) return { ok: false, reason: 'missing', variable };
  }

  const parsedOrigin = parseOrigin(origin!);
  if (!parsedOrigin) return { ok: false, reason: 'invalid', variable: options.originVar };
  if (!HEX_64.test(tokenHashHex!)) return { ok: false, reason: 'invalid', variable: options.tokenHashVar };
  if (!HEX_64.test(secretHex!)) return { ok: false, reason: 'invalid', variable: options.secretVar };

  return {
    ok: true,
    config: {
      origin: origin!,
      tokenHash: Buffer.from(tokenHashHex!, 'hex'),
      secret: Buffer.from(secretHex!, 'hex'),
      secure: parsedOrigin.secure,
      cookieName: parsedOrigin.secure ? `__Host-${options.cookieName}` : options.cookieName,
      minTokenLength: options.minTokenLength ?? 32,
    },
  };
}

/** `Authorization: Bearer <token>`의 token digest가 설정과 같은지 시간 일정 비교로 확인한다. */
export function verifyLoginToken(authorization: string | null, config: SessionConfig) {
  if (!authorization || authorization.length > MAX_AUTHORIZATION_LENGTH || !authorization.startsWith('Bearer ')) {
    return false;
  }
  const token = authorization.slice('Bearer '.length);
  if (token.length < config.minTokenLength || /\s/.test(token)) return false;
  return timingSafeEqual(createHash('sha256').update(token, 'utf8').digest(), config.tokenHash);
}

function sign(payload: string, config: SessionConfig) {
  return createHmac('sha256', config.secret)
    .update(`${config.origin}\n${config.tokenHash.toString('hex')}\n${payload}`)
    .digest('hex');
}

export function createSession(config: SessionConfig, now = Date.now()) {
  const issuedAt = Math.floor(now / 1000);
  const payload = `v1.${issuedAt}.${issuedAt + SESSION_MAX_AGE_SECONDS}.${randomBytes(16).toString('hex')}`;
  return `${payload}.${sign(payload, config)}`;
}

export function verifySession(value: string | undefined, config: SessionConfig, now = Date.now()) {
  if (!value || value.length > MAX_SESSION_LENGTH) return false;
  const match = SESSION_PATTERN.exec(value);
  if (!match) return false;
  const [, payload, issued, expires, signature] = match;
  const issuedAt = Number(issued);
  const expiresAt = Number(expires);
  const seconds = Math.floor(now / 1000);
  if (issuedAt > seconds || expiresAt <= seconds || expiresAt - issuedAt !== SESSION_MAX_AGE_SECONDS) return false;
  return timingSafeEqual(Buffer.from(signature!, 'hex'), Buffer.from(sign(payload!, config), 'hex'));
}

/** Cookie 헤더에 이 앱의 세션 쿠키가 정확히 하나 있고 유효한지 확인한다. 같은 이름이 둘 이상이면 거부한다. */
export function hasValidSession(cookieHeader: string | null, config: SessionConfig, now = Date.now()) {
  const prefix = `${config.cookieName}=`;
  const matches = (cookieHeader ?? '')
    .split(';')
    .map(value => value.trim())
    .filter(value => value.startsWith(prefix));
  return matches.length === 1 && verifySession(matches[0]!.slice(prefix.length), config, now);
}

/** 세션 Set-Cookie 값. 빈 값을 주면 즉시 만료(로그아웃)시킨다. Domain은 절대 지정하지 않는다. */
export function sessionCookie(config: SessionConfig, value: string) {
  const maxAge = value ? SESSION_MAX_AGE_SECONDS : 0;
  return `${config.cookieName}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${config.secure ? '; Secure' : ''}`;
}
