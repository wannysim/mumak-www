import { ArrowLeft, ArrowRight, Check, Clock3, Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@mumak/ui/components/button';

import { PrincipleGuide } from '@/components/principle-guide';
import { ReviewToggle } from '@/components/review-toggle';
import { UnsureButton } from '@/components/unsure-button';
import type { Question } from '@/lib/curriculum';
import { markForReview, recordAttempt, remainingSeconds, type Progress } from '@/lib/progress';
import { saveProgress } from '@/lib/progress-store';

export function QuestionPractice({
  question,
  progress,
  back,
  next,
  finish,
}: {
  question: Question;
  progress: Progress;
  back: () => void;
  next: () => void;
  finish: () => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const session = progress.session;
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const interval = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  const seconds = session ? remainingSeconds(session, now) : 0;
  const prediction = question.format === 'prediction';
  const feedback = useRef<HTMLElement>(null);
  useEffect(() => {
    if (checked) feedback.current?.focus();
  }, [checked]);
  const codeBlock = question.code && (
    <pre className="mb-7 overflow-x-auto whitespace-pre-wrap break-words rounded-2xl bg-(--panel) p-5 font-mono text-[13px] leading-7 text-(color:--panel-foreground) sm:p-7">
      <code>{question.code}</code>
    </pre>
  );
  function answer(index: number | null) {
    if (checked) return;
    setSelected(index);
    setChecked(true);
    if (index !== null) {
      saveProgress(p => ({
        ...recordAttempt(p, question.id, index === question.answer),
        lastExplanation: question.id,
      }));
    } else {
      saveProgress(p => markForReview(p, question.id));
    }
  }
  function pause() {
    saveProgress(p =>
      p.session
        ? {
            ...p,
            session: {
              ...p.session,
              remaining: remainingSeconds(p.session, Date.now()),
              deadline: p.session.deadline ? null : Date.now() + remainingSeconds(p.session, Date.now()) * 1000,
            },
          }
        : p
    );
    setNow(Date.now());
  }
  return (
    <div>
      <div className="mb-8 flex items-center justify-between gap-2">
        <Button variant="ghost" onClick={back} className="-ml-3 h-11">
          <ArrowLeft aria-hidden />
          문제 목록
        </Button>
        <ReviewToggle id={question.id} progress={progress} />
      </div>
      {session && (
        <div className="mb-7 rounded-xl border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Clock3 className="size-4 text-primary" aria-hidden />
              {seconds === 0 ? `${session.minutes}분이 지났어요` : `${session.minutes}분 여정`}
              <span className="font-mono text-primary tabular-nums">
                {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
              </span>
            </p>
            <div className="flex items-center">
              {seconds > 0 && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={pause}
                  aria-label={session.deadline ? '타이머 일시정지' : '타이머 계속'}
                  className="size-11"
                >
                  {session.deadline ? <Pause /> : <Play />}
                </Button>
              )}
              <Button variant="ghost" onClick={finish} className="h-11 text-xs">
                연습 마치기
              </Button>
            </div>
          </div>
          {seconds === 0 && (
            <p role="status" className="mt-2 text-xs leading-5 text-muted-foreground">
              시간만 잰 것이라 풀이 기록과는 별개예요. 지금 문제를 마저 풀거나 ‘연습 마치기’로 끝낼 수 있어요.
            </p>
          )}
        </div>
      )}
      <p className="mb-4 text-xs font-semibold tracking-wide text-primary">
        {question.topic} · 코드 읽기 · 약 {question.minutes}분
      </p>
      <h1 className="text-2xl leading-snug font-bold tracking-tight sm:text-3xl">{question.title}</h1>
      {prediction ? (
        <>
          {!checked && codeBlock}
          <p className="my-4 font-semibold">{question.prompt}</p>
          {!checked && (
            <div role="group" aria-label="예상 판단" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {question.choices.map((choice, index) => (
                <Button key={choice} className="h-12 rounded-xl" variant="outline" onClick={() => answer(index)}>
                  {choice}
                </Button>
              ))}
              <div className="col-span-2 grid sm:col-span-1">
                <UnsureButton onClick={() => answer(null)} />
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <p className="mt-4 mb-6 text-sm leading-7 text-muted-foreground">{question.prompt}</p>
          {codeBlock}
          <fieldset disabled={checked}>
            <legend className="mb-3 text-sm font-semibold">생각한 답을 골라 주세요</legend>
            <div className="space-y-3">
              {question.choices.map((choice, i) => (
                <label
                  key={choice}
                  className={`flex min-h-15 cursor-pointer items-center gap-3 rounded-xl border p-4 text-sm leading-6 transition-colors ${checked && i === question.answer ? 'border-(color:--success-foreground)/45 bg-(--success)' : selected === i ? 'border-primary bg-accent' : 'bg-card hover:border-primary/40'}`}
                >
                  <input
                    type="radio"
                    name="answer"
                    value={i}
                    checked={selected === i}
                    onChange={() => setSelected(i)}
                    className="size-4 shrink-0 accent-primary"
                  />
                  <span className="flex-1">{choice}</span>
                  {checked && i === question.answer && (
                    <Check className="size-4 text-(color:--success-foreground)" aria-label="정답" />
                  )}
                </label>
              ))}
            </div>
          </fieldset>
        </>
      )}
      {checked && (
        <section ref={feedback} tabIndex={-1} role="status" className="mt-7 rounded-2xl border bg-card p-6">
          <p
            className={`mb-3 text-lg font-bold ${selected === question.answer ? 'text-(color:--success-foreground)' : 'text-primary'}`}
          >
            {selected === null
              ? '다시 보기에 담았어요.'
              : prediction
                ? selected === question.answer
                  ? '예상대로예요.'
                  : '예상과 달라요.'
                : selected === question.answer
                  ? '좋아요, 한 걸음 더.'
                  : '이 문제, 다시 만나봐요.'}
          </p>
          <p className="text-sm leading-7">{question.explanation}</p>
          {selected === question.answer && (
            <Button
              variant="outline"
              disabled={progress.review.includes(question.id)}
              onClick={() => saveProgress(p => markForReview(p, question.id))}
            >
              {progress.review.includes(question.id) ? '다시 보기에 담았어요' : '찍어서 맞혔어요 · 다시 보기'}
            </Button>
          )}
          {question.followup && (
            <div className="mt-5 border-t pt-5">
              <h2 className="mb-2 text-xs font-bold text-primary">면접관이 한 번 더 묻는다면</h2>
              <p className="text-sm leading-6 text-muted-foreground">{question.followup}</p>
            </div>
          )}
        </section>
      )}
      {checked && <PrincipleGuide key={question.id} exerciseId={question.id} />}
      {prediction && checked && (
        <details className="my-4">
          <summary className="cursor-pointer py-3 text-sm font-semibold">코드 다시 보기</summary>
          {codeBlock}
        </details>
      )}
      {(!prediction || checked) && (
        <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] mt-7 border-t bg-background/95 py-4 backdrop-blur-sm lg:bottom-0">
          {checked ? (
            <Button onClick={next} className="h-13 w-full rounded-xl text-base">
              다음 문제로
              <ArrowRight aria-hidden />
            </Button>
          ) : (
            <div role="group" aria-label="답변 선택" className="grid grid-cols-2 items-center gap-2">
              <UnsureButton onClick={() => answer(null)} />
              <Button
                disabled={selected === null}
                onClick={() => answer(selected)}
                className="h-12 rounded-xl text-base"
              >
                답 확인하기
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
