import { authorizeRequest } from '@/lib/authorize-request';
import { readBody } from '@/lib/interview-ai';

const formats = new Map([
  ['audio/webm', 'webm'],
  ['audio/mp4', 'mp4'],
  ['audio/ogg', 'ogg'],
]);

export async function POST(request: Request) {
  const status = await authorizeRequest(request);
  if (status !== 200) return new Response(null, { status });
  const type = request.headers.get('content-type')?.split(';')[0] ?? '';
  const extension = formats.get(type);
  if (!extension) return new Response(null, { status: 415 });
  const key = process.env.OPENAI_API_KEY;
  if (!key) return new Response(null, { status: 503 });
  const bytes = await readBody(request, 2_000_000);
  if (bytes instanceof Response) return bytes;
  if (!bytes.length) return new Response(null, { status: 400 });
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(bytes)], { type }), `answer.${extension}`);
  form.append('model', 'gpt-transcribe');
  form.append('languages[]', 'ko');
  try {
    const upstream = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}` },
      body: form,
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(30000)]),
    });
    if (!upstream.ok) return new Response(null, { status: upstream.status === 429 ? 429 : 502 });
    const { text } = await upstream.json();
    if (typeof text !== 'string' || !text.trim()) return new Response(null, { status: 422 });
    return Response.json({ text: text.trim() }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return new Response(null, { status: 502 });
  }
}
