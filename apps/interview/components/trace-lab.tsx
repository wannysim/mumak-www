import { useEffect, useRef, useState } from 'react';

import { Button } from '@mumak/ui/components/button';

import { StepView } from '@/components/learning-lab';
import { traceCode } from '@/lib/code-runner';
import type { CodeProblem } from '@/lib/curriculum';
import { move, type Replay } from '@/lib/lab/model';
import { freeCode, timeline, traceHelp } from '@/lib/trace';

function TracePlayer({ code, problem, index }: { code: string; problem: CodeProblem; index: number }) {
  const [replay, setReplay] = useState<Replay>();
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  async function execute() {
    const abort = new AbortController();
    controller.current?.abort();
    controller.current = abort;
    setRunning(true);
    setError('');
    setReplay(undefined);
    const outcome = await traceCode(code, index < 0 ? [] : [problem.tests[index]!], abort.signal);
    if (abort.signal.aborted) return;
    setRunning(false);
    const next = timeline(code, outcome);
    setReplay(next);
    setError(outcome.error ?? (next.steps.length ? '' : '기록할 실행 단계가 없어요.'));
  }
  const step = replay?.steps[replay.position - 1];
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={execute} disabled={running}>
          실행 단계 만들기
        </Button>
        {running && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              controller.current?.abort();
              setRunning(false);
            }}
          >
            실행 취소
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-destructive-foreground">
          {error}
        </p>
      )}
      {step && replay && (
        <>
          <div aria-live="polite" className="grid min-w-0 grid-cols-1 gap-2">
            <p>
              {replay.position} / {replay.steps.length} 단계
            </p>
            <StepView step={step} previous={replay.steps[replay.position - 2]} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={replay.position <= 1} onClick={() => setReplay(move(replay, -1))}>
              이전 단계
            </Button>
            <Button disabled={replay.position === replay.steps.length} onClick={() => setReplay(move(replay, 1))}>
              다음 단계
            </Button>
            <Button variant="ghost" onClick={() => setReplay(move(replay, replay.steps.length))}>
              마지막 단계
            </Button>
          </div>
        </>
      )}
    </>
  );
}

export function TraceLab({ problem, draft }: { problem: CodeProblem; draft: string }) {
  const [index, setIndex] = useState(0);
  const [free, setFree] = useState(freeCode);
  const code = index < 0 ? free : draft;
  return (
    <details className="my-4 min-w-0 rounded-xl border bg-card p-4 text-sm leading-6 [overflow-wrap:anywhere]">
      <summary className="cursor-pointer font-semibold">실행 단계 따라가기 · JavaScript</summary>
      <div className="mt-4 grid grid-cols-1 gap-3">
        <p>{traceHelp}</p>
        <select
          className="w-full min-w-0 rounded-lg border bg-background p-2"
          aria-label="실행 입력"
          value={index}
          onChange={e => setIndex(Number(e.target.value))}
        >
          <option value={-1}>자유 실험 · 임시 코드</option>
          {problem.tests.map((test, i) => (
            <option key={i} value={i}>
              초안 · {test.label}
            </option>
          ))}
        </select>
        {index < 0 ? (
          <textarea
            aria-label="자유 실험 코드"
            className="min-h-48 min-w-0 rounded-lg bg-(--panel) p-3 font-mono text-(color:--panel-foreground)"
            spellCheck={false}
            maxLength={20000}
            value={free}
            onChange={e => setFree(e.target.value)}
          />
        ) : (
          <code>입력 {JSON.stringify(problem.tests[index]!.args)}</code>
        )}
        <TracePlayer key={index + ':' + code} problem={problem} index={index} code={code} />
      </div>
    </details>
  );
}
