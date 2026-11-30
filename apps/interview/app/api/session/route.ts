import { createSession, readAuthConfig, sessionCookie, verifyLoginToken } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const config = readAuthConfig();
  if (!config) return new Response(null, { status: 503 });
  if (request.headers.get('origin') !== config.origin) return new Response(null, { status: 403 });
  if (!verifyLoginToken(request.headers.get('authorization'), config)) return new Response(null, { status: 401 });
  return new Response(null, {
    status: 204,
    headers: { 'Set-Cookie': sessionCookie(config, createSession(config)), 'Cache-Control': 'no-store' },
  });
}

export async function DELETE(request: Request) {
  const config = readAuthConfig();
  if (!config) return new Response(null, { status: 503 });
  if (request.headers.get('origin') !== config.origin) return new Response(null, { status: 403 });
  return new Response(null, {
    status: 204,
    headers: { 'Set-Cookie': sessionCookie(config, ''), 'Cache-Control': 'no-store' },
  });
}
