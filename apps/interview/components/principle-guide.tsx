import { useRef, useState } from 'react';

import { LearningLab } from '@/components/learning-lab';
import { principles } from '@/lib/principles';

/** One diagram state: values as chips, arrows between them. */
export function StateChips({ state }: { state: string }) {
  return (
    <code className="flex min-w-0 flex-wrap items-center gap-1.5 text-sm font-bold text-primary">
      {state.split(/\s*([→←⇄↦])\s*/u).map((part, position) =>
        position % 2 ? (
          <span key={position}>{part}</span>
        ) : (
          <span
            key={position}
            className="rounded-md bg-primary/10 px-2 py-1 whitespace-pre-wrap [overflow-wrap:anywhere]"
          >
            {part}
          </span>
        )
      )}
    </code>
  );
}
export function PrincipleGuide({ exerciseId }: { exerciseId: string }) {
  const [relatedId, setRelatedId] = useState<string>();
  const id = relatedId ?? exerciseId;
  const lesson = principles.get(id)!;
  const summary = useRef<HTMLElement>(null);
  function navigate(target: string) {
    setRelatedId(target === exerciseId ? undefined : target);
    summary.current?.focus({ preventScroll: true });
    summary.current?.scrollIntoView({ block: 'start' });
  }
  return (
    <details className="my-5 rounded-2xl border bg-card">
      <summary ref={summary} className="scroll-mt-16 cursor-pointer px-5 py-4 text-sm font-semibold">
        그림으로 보는 원리 · {lesson.chapter}
      </summary>
      <div className="px-5 pb-5">
        <div>
          <p className="border-t pt-4 text-xs font-semibold text-primary">
            원리 {lesson.position} / {lesson.total}
          </p>
          <h3 aria-live="polite" className="mt-2 text-lg font-bold">
            {lesson.title}
          </h3>
          <div hidden={id !== exerciseId}>
            <LearningLab id={exerciseId} />
          </div>
          {id !== exerciseId && <LearningLab key={id} id={id} />}
          <details key={'review-' + id}>
            <summary className="cursor-pointer py-2 font-semibold text-sm">원리 요약으로 복습</summary>
            <ol aria-label="상태 변화" className="my-4 grid gap-1 rounded-xl bg-muted/60 p-3">
              {lesson.steps.map(({ label, state }, index) => (
                <li key={label}>
                  {index > 0 && (
                    <div aria-hidden className="text-center font-bold text-primary">
                      ↓
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2">
                    <span className="text-xs font-medium text-muted-foreground">{label}</span>
                    <StateChips state={state} />
                  </div>
                </li>
              ))}
            </ol>
            <p className="text-sm leading-7">{lesson.rule}</p>
            <div className="mt-5 border-l-2 border-primary pl-4 text-sm leading-6">
              <p className="font-semibold">{lesson.prompt}</p>
              <details key={id} className="mt-1">
                <summary className="cursor-pointer py-2 font-semibold text-primary">예측한 뒤 이유 확인</summary>
                <p>{lesson.answer}</p>
              </details>
            </div>
          </details>
        </div>
        <div className="mt-4 flex flex-wrap justify-between gap-2 border-t pt-2 text-sm">
          <button
            type="button"
            className="min-h-11 disabled:opacity-40"
            disabled={!lesson.previous}
            onClick={() => navigate(lesson.previous!)}
          >
            ← 이전 원리
          </button>
          {id !== exerciseId && (
            <button type="button" className="min-h-11" onClick={() => navigate(exerciseId)}>
              이 문제로
            </button>
          )}
          <button
            type="button"
            className="min-h-11 disabled:opacity-40"
            disabled={!lesson.next}
            onClick={() => navigate(lesson.next!)}
          >
            다음 원리 →
          </button>
        </div>
      </div>
    </details>
  );
}
