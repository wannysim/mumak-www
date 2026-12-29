import { Check } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';

import { Button } from '@mumak/ui/components/button';

import { labDetail } from '@/lib/lab/history';
import { labs, move, present, resumeLab, start } from '@/lib/lab/model';
import type { Step } from '@/lib/lab/scenario';
import { saveLab, useProgress } from '@/lib/progress-store';

export function StepView({ step, previous }: { step: Step; previous?: Step }) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-2 rounded-xl border bg-background p-3 text-sm leading-6 [overflow-wrap:anywhere]">
      <strong className="whitespace-pre-wrap text-primary">{step.action}</strong>
      {previous && previous.state !== step.state && (
        <p className="whitespace-pre-wrap text-xs text-muted-foreground">이전 · {previous.state}</p>
      )}
      <pre className="rounded-lg bg-primary/5 p-2 font-mono font-semibold whitespace-pre-wrap text-primary">
        {previous?.state === step.state && <span>유지 · </span>}
        <span>{step.state}</span>
      </pre>
      <p>{step.why}</p>
    </div>
  );
}

export function LearningLab({ id }: { id: string }) {
  const record = useProgress().progress.labs?.[id];
  const [revealed, setRevealed] = useState(false);
  const session = useMemo(() => ({ ...resumeLab(id, record), revealed }), [id, record, revealed]);
  function set(next: ReturnType<typeof start>) {
    if (next.input.length > 80) return;
    if (revealed && !next.revealed) setRevealed(false);
    saveLab(session, next);
  }
  const view = present(session);
  const { react } = view;
  const focus = useRef<HTMLDivElement>(null);
  const { input, position, steps, prediction, error } = session;
  const field = 'min-w-0 w-full rounded-lg border bg-background px-3 py-2 text-base';
  function go(next: ReturnType<typeof start>) {
    set(next);
    if (next.position > 0 && next.position < next.steps.length) return;
    focus.current?.focus({ preventScroll: true });
    focus.current?.scrollIntoView({ block: 'nearest' });
  }
  return (
    <section
      aria-label="직접 실험"
      className="my-4 grid min-w-0 grid-cols-1 gap-3 rounded-xl bg-muted/60 p-3 text-sm leading-6 [overflow-wrap:anywhere]"
    >
      <div ref={focus} tabIndex={-1} className="flex flex-wrap justify-between gap-1 font-semibold">
        <h4>직접 실험</h4>
        <span className="text-primary">
          {position} / {steps.length} 단계
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{labDetail(record)}</span>
        {(record?.last || record?.mark?.on) && (
          <button
            type="button"
            className="flex min-h-10 items-center gap-1 rounded-full border px-3 font-semibold aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            aria-pressed={!!record.mark?.on}
            title={record.mark?.on ? '다시 누르면 표시를 해제해요' : '내가 직접 남기는 표시예요'}
            onClick={() => saveLab(session, session, true)}
          >
            {record.mark?.on && <Check className="size-3.5" aria-hidden />}
            이해했어요
          </button>
        )}
      </div>
      {labs.get(id)?.code && (
        <label>
          예제 비교
          <select
            className={field}
            value={view.examples.some(item => item.value === input) ? input : ''}
            onChange={e => set(start(id, e.target.value))}
          >
            <option value="" disabled>
              직접 입력
            </option>
            {view.examples.map(({ value, label }, i) => (
              <option key={value} value={value}>
                {i + 1}. {label}
              </option>
            ))}
          </select>
        </label>
      )}
      {!position && (
        <>
          <label>
            {view.label}
            <input
              className={field}
              maxLength={80}
              value={input}
              onChange={e => set({ ...start(id, e.target.value), input: e.target.value })}
            />
          </label>
          {error && (
            <p role="alert" className="text-destructive-foreground">
              {error}
            </p>
          )}
          {react && (
            <div className="grid grid-cols-2 gap-2">
              {[session.initial !== undefined ? '현재 count' : '초기값', '다음 호출 증가량'].map((label, i) => (
                <label key={label}>
                  {label}
                  <input
                    type="number"
                    className={field}
                    value={i === 0 ? react.count : react.amount}
                    onChange={e => {
                      const parts = input.trim().split(/\s+/);
                      parts[i] = e.target.value;
                      if (e.target.value) set(start(id, parts.join(' ')));
                    }}
                  />
                </label>
              ))}
            </div>
          )}
          <p>{view.prompt}</p>
          <label>
            결과 예측 (선택)
            <input
              className={field}
              maxLength={80}
              value={prediction}
              onChange={e => set({ ...session, prediction: e.target.value })}
            />
          </label>
        </>
      )}
      {view.code && (
        <pre className="rounded-lg bg-(--panel) p-3 font-mono text-xs leading-5 whitespace-pre-wrap text-(color:--panel-foreground)">
          {view.code.split('\n').map((line, i) => (
            <span key={i} className={'block ' + (view.step?.line === i + 1 ? 'bg-white/15' : '')}>
              {line}
            </span>
          ))}
        </pre>
      )}
      <div aria-live="polite" className="grid min-w-0 grid-cols-1 gap-2">
        {view.step && <StepView step={view.step} previous={steps[position - 2]} />}
        {view.done && (
          <>
            <strong className="text-primary">{view.feedback}</strong>
            <p>{view.rule}</p>
            <p className="whitespace-pre-line">{view.reflect}</p>
          </>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={!position} onClick={() => go(move(session, -1))}>
          이전 단계
        </Button>
        <Button type="button" disabled={!!error} onClick={() => go(view.done ? view.restart() : move(session, 1))}>
          {view.done ? '다시 실험' : view.next}
        </Button>
      </div>
      {view.done && (
        <div className="grid min-w-0 gap-2">
          <label>
            {view.explanationLabel}
            <textarea
              className={field}
              maxLength={1000}
              rows={3}
              value={session.explanation ?? ''}
              onChange={e => set({ ...session, explanation: e.target.value })}
            />
          </label>
          {record?.memo?.text && !session.explanation && (
            <details>
              <summary className="cursor-pointer py-2">지난 답변 보기</summary>
              <p className="whitespace-pre-wrap">{record.memo.text}</p>
            </details>
          )}
          <button
            type="button"
            aria-expanded={!!view.example}
            className="min-h-10 text-left font-semibold text-primary"
            onClick={() => setRevealed(!revealed)}
          >
            {view.revealLabel}
          </button>
          {view.example && <p>{view.example}</p>}
        </div>
      )}
      <div className="flex flex-wrap gap-2 border-t pt-3">
        {view.controls.map(c => (
          <Button
            className="h-auto min-h-10 max-w-full whitespace-normal"
            type="button"
            key={c.key}
            variant="outline"
            onClick={() => go(c.apply())}
          >
            {c.label}
          </Button>
        ))}
      </div>
    </section>
  );
}
