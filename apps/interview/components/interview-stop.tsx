import { useEffect, useRef, useState } from 'react';

import { Button } from '@mumak/ui/components/button';

import { SpokenAnswer } from '@/components/spoken-answer';
import { answerLimit, stopTopics, stopCount, type AnswerCard } from '@/lib/interview-stops';
import { recordCard, type Progress } from '@/lib/progress';
import { saveProgress } from '@/lib/progress-store';

export function InterviewStop({ topicId, progress, back }: { topicId: string; progress: Progress; back: () => void }) {
  const topic = stopTopics.find(t => t.id === topicId)!;
  const storyNote = progress.notes[`${topicId}:summary`]?.trim() || progress.notes[`${topicId}:0`]?.trim();
  const [answer, setAnswer] = useState('');
  const [followup, setFollowup] = useState('');
  const [pending, setPending] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [card, setCard] = useState<AnswerCard | null>(null);
  const request = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (followup || card) heading.current?.focus();
  }, [followup, card]);
  async function ask(text: string) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setAnswer(text);
    setPending(true);
    try {
      const res = await fetch('/api/interview-followup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: topicId, answer: text }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (typeof data.followup !== 'string' || !data.followup.trim() || data.followup.length > answerLimit)
        throw new Error();
      setFollowup(data.followup.trim());
    } catch {
      if (!controller.signal.aborted) {
        setFallback(true);
        setFollowup(topic.followup);
      }
    } finally {
      if (!controller.signal.aborted) setPending(false);
      request.current = null;
    }
  }
  function finish(reply: string) {
    const result = { topic: topicId, answer, followup, reply, at: Date.now() };
    if (saveProgress(p => recordCard(p, result))) setCard(result);
  }
  const previous = card && progress.cards?.findLast(c => c.topic === topicId && c.at < card.at);
  const count = card ? stopCount(progress, card.at) : 0;
  return (
    <section className="rounded-3xl border bg-card p-5 sm:p-9">
      <Button variant="ghost" className="mb-6 -ml-3" onClick={back}>
        오늘로 돌아가기
      </Button>
      <p className="mb-2 text-sm font-semibold text-primary">
        {card
          ? `이번 주 ${count} / 3 정거장`
          : followup
            ? '두 번째 답변 · 꼬리질문'
            : '첫 번째 답변 · 오늘의 한 정거장'}
      </p>
      <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold leading-snug">
        {card ? '정거장에 도착했어요' : followup || topic.prompt}
      </h1>
      {card ? (
        <>
          <h2 className="mt-6 font-semibold">{topic.title} · 내 답변 카드</h2>
          {previous && (
            <div className="mt-4 rounded-xl bg-muted p-4">
              <p className="text-xs font-semibold">지난번 첫 답변</p>
              <p className="mt-2 whitespace-pre-wrap break-words">{previous.answer}</p>
            </div>
          )}
          <p className="mt-4 text-xs font-semibold">오늘의 첫 답변</p>
          <p className="mt-1 whitespace-pre-wrap break-words">{card.answer}</p>
          <p className="mt-4 text-sm font-semibold">{card.followup}</p>
          <p className="mt-1 whitespace-pre-wrap break-words">{card.reply}</p>
          <Button onClick={back} className="mt-6">
            오늘 연습 마치기
          </Button>
        </>
      ) : (
        <>
          {!followup && storyNote && (
            <details className="mt-4 text-sm">
              <summary className="cursor-pointer font-semibold">내가 남긴 경험 보기</summary>
              <p className="mt-2 whitespace-pre-wrap break-words">{storyNote}</p>
            </details>
          )}
          {!followup && topic.code && (
            <pre className="mt-4 overflow-x-auto rounded-lg bg-muted p-3 text-sm">
              <code>{topic.code}</code>
            </pre>
          )}
          {!followup && (
            <details className="mt-4 text-sm">
              <summary className="cursor-pointer font-semibold">막혔다면 도움말 보기</summary>
              <p className="mt-2">{topic.hint}</p>
            </details>
          )}
          {fallback && (
            <p className="mt-3 text-sm text-muted-foreground">AI에 연결되지 않아 준비해 둔 꼬리질문으로 이어가요.</p>
          )}
          {!followup && (
            <p className="mt-4 text-xs text-muted-foreground">
              꼬리질문을 요청하면 이 문제와 내 답변을 OpenAI에 보내요.
            </p>
          )}
          <SpokenAnswer
            key={followup || 'first'}
            pending={pending}
            label={followup ? '답변 카드 저장' : 'AI 꼬리질문 받기'}
            submit={followup ? finish : ask}
          />
        </>
      )}
    </section>
  );
}
