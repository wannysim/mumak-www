import { Mic, Square } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { Button } from '@mumak/ui/components/button';

import { answerLimit } from '@/lib/interview-stops';

export function SpokenAnswer({
  submit,
  label,
  pending,
}: {
  submit: (answer: string) => void;
  label: string;
  pending: boolean;
}) {
  const [answer, setAnswer] = useState('');
  const [editing, setEditing] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'permission' | 'recording' | 'transcribing'>('idle');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState<Blob | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const lifetime = useRef<AbortController | null>(null);

  const releaseMic = useCallback(() => {
    window.clearTimeout(timer.current);
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
    recorder.current = null;
  }, []);
  useEffect(() => {
    lifetime.current = new AbortController();
    const onVisibilityChange = () => {
      if (document.hidden && recorder.current?.state === 'recording') recorder.current.stop();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      lifetime.current?.abort();
      if (recorder.current?.state === 'recording') recorder.current.stop();
      releaseMic();
    };
  }, [releaseMic]);

  async function transcribe(clip: Blob, signal: AbortSignal) {
    setPhase('transcribing');
    setError('');
    try {
      const res = await fetch('/api/voice-transcript', { method: 'POST', body: clip, signal });
      if (!res.ok) throw new Error();
      const { text } = await res.json();
      if (typeof text !== 'string' || !text.trim()) throw new Error();
      setAnswer(text);
      setEditing(true);
      setRetry(null);
    } catch {
      if (!signal.aborted) {
        setRetry(clip);
        setError('받아쓰지 못했어요. 같은 녹음으로 다시 시도하거나 직접 답할 수 있어요.');
      }
    } finally {
      if (!signal.aborted) setPhase('idle');
    }
  }

  async function record() {
    const signal = lifetime.current?.signal;
    if (!signal || signal.aborted) return;
    setError('');
    setPhase('permission');
    try {
      const type =
        typeof MediaRecorder !== 'undefined' &&
        ['audio/mp4', 'audio/webm', 'audio/ogg'].find(mime => MediaRecorder.isTypeSupported(mime));
      if (!type || !navigator.mediaDevices?.getUserMedia) throw new Error();
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (signal.aborted || document.hidden) {
        if (!signal.aborted) setPhase('idle');
        media.getTracks().forEach(track => track.stop());
        return;
      }
      stream.current = media;
      const active = new MediaRecorder(media, { mimeType: type, audioBitsPerSecond: 64000 });
      recorder.current = active;
      const chunks: Blob[] = [];
      active.addEventListener('dataavailable', event => {
        if (event.data.size) chunks.push(event.data);
      });
      const onStop = () => {
        releaseMic();
        if (signal.aborted) return;
        if (!chunks.length) {
          setPhase('idle');
          setError('녹음된 소리가 없어요. 한 문장을 말한 뒤 녹음을 마쳐 주세요.');
          return;
        }
        void transcribe(new Blob(chunks, { type }), signal);
      };
      active.addEventListener('stop', onStop, { once: true });
      active.addEventListener('error', () => {
        active.removeEventListener('stop', onStop);
        releaseMic();
        if (!signal.aborted) {
          setPhase('idle');
          setEditing(true);
          setError('녹음이 중단됐어요. 다시 녹음하거나 글로 답할 수 있어요.');
        }
      });
      active.start();
      setPhase('recording');
      setRetry(null);
      timer.current = window.setTimeout(() => {
        if (active.state === 'recording') active.stop();
      }, 30000);
    } catch {
      releaseMic();
      if (!signal.aborted) {
        setPhase('idle');
        setEditing(true);
        setError('마이크를 열지 못했어요. 브라우저의 마이크 권한을 확인하거나 글로 답해 주세요.');
      }
    }
  }

  return (
    <div className="mt-6 space-y-3">
      <p className="text-xs leading-5 text-muted-foreground">
        최대 30초 · 녹음을 마치면 OpenAI가 받아써요. 연습 기록에는 글만 남아요.
      </p>
      <div className="flex flex-wrap gap-2">
        {phase === 'recording' ? (
          <Button
            onClick={() => recorder.current?.state === 'recording' && recorder.current.stop()}
            className="min-h-12"
          >
            <Square aria-hidden />
            녹음 마치기
          </Button>
        ) : (
          <Button
            onClick={record}
            disabled={phase !== 'idle' || pending}
            variant={editing ? 'outline' : 'default'}
            className="min-h-12"
          >
            <Mic aria-hidden />
            {answer ? '다시 녹음하기' : '말로 답하기'}
          </Button>
        )}
        {!editing && (
          <Button variant="ghost" disabled={phase !== 'idle' || pending} onClick={() => setEditing(true)}>
            글로 답하기
          </Button>
        )}
        {retry && (
          <Button
            variant="outline"
            disabled={phase !== 'idle' || pending}
            onClick={() => lifetime.current && transcribe(retry, lifetime.current.signal)}
          >
            받아쓰기 재시도
          </Button>
        )}
      </div>
      <p role="status" className="text-sm">
        {phase === 'recording'
          ? '녹음 중 · 다 말하면 녹음을 마쳐 주세요.'
          : phase === 'permission'
            ? '마이크 권한을 기다리고 있어요.'
            : phase === 'transcribing'
              ? '답변을 받아쓰고 있어요…'
              : ''}
      </p>
      {error && (
        <p role="alert" className="text-sm">
          {error}
        </p>
      )}
      {editing && (
        <div>
          <label className="block text-sm font-semibold">
            내 답변
            <textarea
              maxLength={answerLimit}
              readOnly={pending || phase !== 'idle'}
              value={answer}
              onChange={e => setAnswer(e.target.value)}
              className="mt-2 block min-h-24 w-full rounded-xl border bg-background p-3 text-base font-normal leading-6"
            />
          </label>
          {answer.length > answerLimit && <p className="text-sm">답변을 {answerLimit}자 이내로 줄여 주세요.</p>}
          <Button
            className="mt-3 min-h-12"
            disabled={pending || phase !== 'idle' || !answer.trim() || answer.length > answerLimit}
            onClick={() => submit(answer.trim())}
          >
            {pending ? '꼬리질문을 준비하고 있어요…' : label}
          </Button>
        </div>
      )}
    </div>
  );
}
