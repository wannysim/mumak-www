import { POST as followup } from '../../app/api/interview-followup/route';
import { POST as transcribe } from '../../app/api/voice-transcript/route';
import { authorizeRequest } from '../authorize-request';

vi.mock('../authorize-request');
beforeEach(() => {
  vi.stubEnv('OPENAI_API_KEY', 'test');
  vi.mocked(authorizeRequest).mockResolvedValue(200);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
function post(type: string, body: BodyInit) {
  return new Request('https://example.com', { method: 'POST', headers: { 'Content-Type': type }, body });
}

it('rejects unauthenticated and oversized requests before any upstream call', async () => {
  const upstream = vi.spyOn(global, 'fetch');
  vi.mocked(authorizeRequest).mockResolvedValue(401);
  expect((await transcribe(post('audio/webm', 'sound'))).status).toBe(401);
  expect((await followup(post('application/json', '{}'))).status).toBe(401);
  vi.mocked(authorizeRequest).mockResolvedValue(200);
  expect((await transcribe(post('audio/wav', 'sound'))).status).toBe(415);
  expect((await transcribe(post('audio/mp4', new Uint8Array(2_000_001)))).status).toBe(413);
  expect((await followup(post('application/json', JSON.stringify({ topic: 'race', answer: ' ' })))).status).toBe(400);
  expect(upstream).not.toHaveBeenCalled();
});

it('uploads Korean audio using the matching extension and handles empty transcripts', async () => {
  const upstream = vi
    .spyOn(global, 'fetch')
    .mockResolvedValueOnce(Response.json({ text: ' 요청 ID ' }))
    .mockResolvedValueOnce(Response.json({ text: '' }));
  expect(await (await transcribe(post('audio/mp4;codecs=mp4a', 'sample'))).json()).toEqual({ text: '요청 ID' });
  const form = upstream.mock.calls[0]![1]!.body as FormData;
  expect((form.get('file') as File).name).toBe('answer.mp4');
  expect(form.get('model')).toBe('gpt-transcribe');
  expect(form.get('languages[]')).toBe('ko');
  expect((await transcribe(post('audio/webm', 'sample'))).status).toBe(422);
});

it('only sends the current answer and curriculum to the interviewer', async () => {
  const upstream = vi.spyOn(global, 'fetch').mockResolvedValue(
    Response.json({
      status: 'completed',
      output: [{ type: 'message', content: [{ type: 'output_text', text: '왜 이 방법인가요?' }] }],
    })
  );
  const result = await followup(
    post(
      'application/json',
      JSON.stringify({ topic: 'race', answer: '요청 ID를 비교합니다.', unrelated: 'private history' })
    )
  );
  expect(await result.json()).toEqual({ followup: '왜 이 방법인가요?' });
  const data = JSON.parse(String(upstream.mock.calls[0]![1]!.body));
  expect(data.input).toContain('요청 ID를 비교합니다.');
  expect(data.input).not.toContain('private history');
  expect(JSON.parse(data.input)).not.toHaveProperty('guide');
  expect(data).toMatchObject({ store: false, model: 'gpt-6-luna', reasoning: { effort: 'none' } });
});
