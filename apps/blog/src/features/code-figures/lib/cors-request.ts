/** 도식에서 고르는 요청. form과 json은 Content-Type만 다르고, 본문이 없으면 null이다. */
const REQUESTS = {
  get: { method: 'GET', contentType: null },
  form: { method: 'POST', contentType: 'application/x-www-form-urlencoded' },
  json: { method: 'POST', contentType: 'application/json' },
  delete: { method: 'DELETE', contentType: null },
} as const;

const PAGE_ORIGIN = 'https://app.com';
const API_ORIGIN = 'https://api.com';

/** Fetch 명세의 CORS-safelisted 목록. 여기서 벗어나면 OPTIONS로 먼저 묻는다. */
const SAFE_METHODS: string[] = ['GET', 'HEAD', 'POST'];
const SAFE_CONTENT_TYPES: (string | null)[] = [
  null,
  'application/x-www-form-urlencoded',
  'multipart/form-data',
  'text/plain',
];

interface CorsSettings {
  request: keyof typeof REQUESTS;
  /** credentials: 'include' */
  withCookies: boolean;
  /** Access-Control-Allow-Origin */
  allowOrigin: '*' | typeof PAGE_ORIGIN | null;
  /** Access-Control-Allow-Credentials: true */
  allowCredentials: boolean;
}

type CorsError = 'noOrigin' | 'wildcard' | 'noCredentials';

/** 명세의 CORS check. 브라우저가 OPTIONS 응답과 본 응답에 똑같이 한다. */
function checkResponse({ withCookies, allowOrigin, allowCredentials }: CorsSettings): CorsError | null {
  if (!allowOrigin) return 'noOrigin';
  if (!withCookies) return null;
  if (allowOrigin === '*') return 'wildcard';
  return allowCredentials ? null : 'noCredentials';
}

/** 서버는 두 응답에 같은 헤더를 붙이고, OPTIONS에는 메서드와 헤더도 늘 허용한다고 본다. */
function sendRequest(settings: CorsSettings) {
  const { method, contentType } = REQUESTS[settings.request];
  const hasPreflight = !SAFE_METHODS.includes(method) || !SAFE_CONTENT_TYPES.includes(contentType);
  const error = checkResponse(settings);
  return { method, hasPreflight, error, isSent: !(hasPreflight && error) };
}

export { API_ORIGIN, PAGE_ORIGIN, sendRequest, type CorsSettings };
