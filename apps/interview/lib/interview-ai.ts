// Server-side helpers shared by the interview routes.
export async function readBody(request: Request, limit: number) {
  const reader = request.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > limit) {
      await reader.cancel();
      return new Response(null, { status: 413 });
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export async function generateInterviewText(
  request: Request,
  instructions: string,
  input: string,
  field: 'summary' | 'followup'
) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return new Response(null, { status: 503 });
  try {
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(field === 'followup' ? { model: 'gpt-6-luna', reasoning: { effort: 'none' } } : { model: 'gpt-4.1-mini' }),
        store: false,
        max_output_tokens: 200,
        instructions,
        input,
      }),
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(20000)]),
    });
    if (!response.ok) return new Response(null, { status: response.status === 429 ? 429 : 502 });
    const data = await response.json();
    if (data.status !== 'completed' || !Array.isArray(data.output)) throw Error();
    for (const item of data.output) {
      if (item?.type !== 'message' || !Array.isArray(item.content)) continue;
      for (const part of item.content) {
        if (part?.type === 'output_text' && typeof part.text === 'string' && part.text.trim())
          return Response.json(
            { [field]: part.text.trim().replace(/\s+/g, ' ') },
            { headers: { 'Cache-Control': 'no-store' } }
          );
      }
    }
  } catch {
    return new Response(null, { status: 502 });
  }
  return new Response(null, { status: 502 });
}
