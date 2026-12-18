import { ArrowLeft, ArrowRight, Check, Eye, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@mumak/ui/components/button';

import { StateChips } from '@/components/principle-guide';
import { EmptyState } from '@/components/ui';
import { codeProblems, questions } from '@/lib/curriculum';
import { principles } from '@/lib/principles';
import { recordRecall, type Progress } from '@/lib/progress';
import { saveProgress } from '@/lib/progress-store';
import { recallPlan } from '@/lib/recall';
import { daysUntil, scheduleOf } from '@/lib/spacing';

const exerciseTitles = new Map([...questions, ...codeProblems].map(item => [item.id, item.title]));
const actionBar =
  'sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] mt-7 border-t bg-background/95 py-4 backdrop-blur-sm lg:bottom-0';

/** Each card and phase mounts a fresh heading, so the new step is announced and starts at the top. */
function enterStep(heading: HTMLHeadingElement | null) {
  if (!heading) return;
  heading.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: 'instant' });
}
function whenLabel(days: number) {
  return days === 0 ? '오늘' : days === 1 ? '내일' : `${days}일 뒤`;
}
/** Where a diagram goes after this result, in the words shown to the learner. */
function nextVisit(progress: Progress, id: string, correct: boolean, now: number) {
  const schedule = scheduleOf([...(progress.recalls ?? []), { id, correct, at: now }], id, now);
  if (schedule.state === 'done') return '다섯 번 떠올렸어요. 이 그림은 졸업이에요.';
  if (schedule.state === 'new' || schedule.streak === 0) return '오늘 다시 만나요.';
  return `${whenLabel(daysUntil(schedule.dueAt, now))} 다시 만나요.`;
}

type Principle = NonNullable<ReturnType<typeof principles.get>>;
type Result = { id: string; correct: boolean; next: string };
type Checked = { at: number; known: boolean; draft: string };

function BackButton({ back }: { back: () => void }) {
  return (
    <Button variant="ghost" onClick={back} className="-ml-3 h-11">
      <ArrowLeft aria-hidden />
      오늘
    </Button>
  );
}

function RecallEmpty({ nextDays, back }: { nextDays?: number; back: () => void }) {
  return (
    <div>
      <div className="mb-8">
        <BackButton back={back} />
      </div>
      <EmptyState
        title="오늘 볼 그림은 다 봤어요"
        text={
          nextDays === undefined
            ? '모든 그림을 졸업했어요. 문제 탭에서 원리를 다시 읽을 수 있어요.'
            : `다음 그림은 ${whenLabel(nextDays)} 돌아와요. 간격을 두고 꺼내야 오래 남아요.`
        }
        action="오늘로 돌아가기"
        onAction={back}
      />
    </div>
  );
}

function RecallSummary({ results, retry, back }: { results: Result[]; retry: () => void; back: () => void }) {
  const passed = results.filter(result => result.correct).length;
  const failed = results.length - passed;
  return (
    <div>
      <div className="mb-8">
        <BackButton back={back} />
      </div>
      <p className="mb-4 text-xs font-semibold tracking-wide text-primary">백지 회상</p>
      <h1 ref={enterStep} tabIndex={-1} className="text-2xl leading-snug font-bold tracking-tight outline-none">
        {failed ? `${passed}장 떠올리고, ${failed}장은 다시 만나요.` : `${passed}장 모두 떠올렸어요.`}
      </h1>
      <ul className="mt-6 divide-y rounded-2xl border bg-card">
        {results.map(result => (
          <li key={result.id} className="flex items-start gap-3 p-4">
            <span
              className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${result.correct ? 'bg-(--success) text-(color:--success-foreground)' : 'bg-(--warning) text-(color:--warning-foreground)'}`}
            >
              {result.correct ? <Check className="size-3.5" aria-hidden /> : <X className="size-3.5" aria-hidden />}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold">{principles.get(result.id)!.title}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{result.next}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className={`${actionBar} grid gap-2`}>
        {failed > 0 && (
          <Button onClick={retry} className="h-13 w-full rounded-xl text-base">
            <RotateCcw aria-hidden />
            놓친 {failed}장 다시 떠올리기
          </Button>
        )}
        <Button variant={failed ? 'outline' : 'default'} onClick={back} className="h-13 w-full rounded-xl text-base">
          오늘로 돌아가기
        </Button>
      </div>
    </div>
  );
}

/** The blank diagram. Mounted fresh per card, so the cue and the draft never leak into the next one. */
function RecallAttempt({ lesson, reveal }: { lesson: Principle; reveal: (known: boolean, draft: string) => void }) {
  const [cue, setCue] = useState(false);
  const [draft, setDraft] = useState('');
  return (
    <>
      <p className="mt-6 text-sm leading-7">
        종이나 머릿속에 그려요. 상태가 변하는 세 단계와, 그 이유가 되는 규칙 한 문장이에요.
      </p>
      <ol aria-label="빈 그림" className="my-4 grid gap-1 rounded-2xl border border-dashed p-3">
        {lesson.steps.map((step, position) => (
          <li key={step.label}>
            {position > 0 && (
              <div aria-hidden className="text-center font-bold text-muted-foreground">
                ↓
              </div>
            )}
            <div className="flex min-h-12 items-center gap-3 rounded-lg bg-muted/60 px-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-card text-xs font-bold">
                {position + 1}
              </span>
              <span className="text-sm font-medium text-muted-foreground">{cue ? step.label : '?'}</span>
            </div>
          </li>
        ))}
        <li className="mt-2 flex min-h-12 items-center rounded-lg bg-muted/60 px-3 text-sm font-medium text-muted-foreground">
          규칙 한 문장
        </li>
      </ol>
      {!cue && (
        <Button variant="ghost" onClick={() => setCue(true)} className="-ml-3 h-11 text-sm">
          <Eye aria-hidden />
          막히면 단계 이름만 보기
        </Button>
      )}
      <label className="mt-4 block">
        <span className="mb-2 block text-sm font-semibold">
          적어 보기 <span className="font-normal text-muted-foreground">· 선택, 저장하지 않아요</span>
        </span>
        <textarea
          value={draft}
          onChange={event => setDraft(event.target.value)}
          rows={3}
          maxLength={600}
          placeholder="종이가 없으면 여기에 한 줄씩"
          className="w-full rounded-xl border border-input bg-card p-4 text-base leading-7 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>
      <div className={`${actionBar} grid grid-cols-[auto_1fr] gap-2`}>
        <Button variant="outline" onClick={() => reveal(false, draft)} className="h-13 rounded-xl px-4 text-base">
          모르겠어요
        </Button>
        <Button onClick={() => reveal(true, draft)} className="h-13 rounded-xl text-base">
          정본과 대조하기
          <ArrowRight aria-hidden />
        </Button>
      </div>
    </>
  );
}

/** The answer sheet. Every part starts as recalled unless the learner gave up, so only misses need a tap. */
function RecallCheck({
  lesson,
  checked,
  progress,
  grade,
}: {
  lesson: Principle;
  checked: Checked;
  progress: Progress;
  grade: (correct: boolean) => void;
}) {
  const [missed, setMissed] = useState<ReadonlySet<number>>(() => new Set(checked.known ? [] : [0, 1, 2, 3]));
  const parts = [
    ...lesson.steps.map(step => ({ label: step.label, body: <StateChips state={step.state} /> })),
    { label: '규칙', body: <span className="text-sm leading-6">{lesson.rule}</span> },
  ];
  function toggle(part: number) {
    setMissed(current => {
      const next = new Set(current);
      if (!next.delete(part)) next.add(part);
      return next;
    });
  }
  return (
    <>
      <p className="mt-6 mb-3 text-sm font-semibold">놓친 부분만 눌러 표시해요</p>
      {checked.draft && (
        <div className="mb-3 rounded-xl border border-dashed p-4">
          <p className="text-xs font-semibold text-muted-foreground">내가 적은 것</p>
          <p className="mt-2 text-sm leading-6 whitespace-pre-wrap [overflow-wrap:anywhere]">{checked.draft}</p>
        </div>
      )}
      <ul aria-label="정본" className="grid gap-2">
        {parts.map((part, position) => {
          const lost = missed.has(position);
          return (
            <li key={part.label}>
              <button
                type="button"
                aria-pressed={lost}
                onClick={() => toggle(position)}
                className={`flex min-h-16 w-full items-center gap-3 rounded-xl border p-4 text-left transition-colors ${lost ? 'border-(color:--warning-foreground)/45 bg-(--warning)' : 'bg-card'}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="mb-1.5 block text-xs font-medium text-muted-foreground">{part.label}</span>
                  {part.body}
                </span>
                <span
                  className={`flex shrink-0 items-center gap-1 text-xs font-semibold ${lost ? 'text-(color:--warning-foreground)' : 'text-(color:--success-foreground)'}`}
                >
                  {lost ? <X className="size-4" aria-hidden /> : <Check className="size-4" aria-hidden />}
                  {lost ? '놓침' : '떠올림'}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-6 border-l-2 border-primary pl-4 text-sm leading-6">
        <p className="font-semibold">{lesson.prompt}</p>
        <details className="mt-1">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-primary">
            예측한 뒤 이유 확인
          </summary>
          <p>{lesson.answer}</p>
        </details>
      </div>
      <div className={actionBar}>
        <p role="status" className="mb-3 text-center text-xs text-muted-foreground">
          {nextVisit(progress, lesson.id, missed.size === 0, checked.at)}
        </p>
        <Button onClick={() => grade(missed.size === 0)} className="h-13 w-full rounded-xl text-base">
          {missed.size ? `${missed.size}곳 놓침 · 기록하고 다음` : '다 떠올렸어요 · 다음'}
          <ArrowRight aria-hidden />
        </Button>
      </div>
    </>
  );
}

function stepTone(position: number, index: number) {
  if (position < index) return 'bg-primary';
  return position === index ? 'bg-primary/50' : 'bg-border';
}

export function BlankRecall({ progress, back }: { progress: Progress; back: () => void }) {
  const [opened] = useState(() => {
    const now = Date.now();
    const plan = recallPlan(progress, now);
    return { queue: plan.queue, nextDays: plan.nextDueAt === undefined ? undefined : daysUntil(plan.nextDueAt, now) };
  });
  const [queue, setQueue] = useState(opened.queue);
  const [index, setIndex] = useState(0);
  const [checked, setChecked] = useState<Checked>();
  const [results, setResults] = useState<Result[]>([]);
  const lesson = principles.get(queue[index] ?? '');

  function grade(id: string, at: number, correct: boolean) {
    setResults(current => [...current, { id, correct, next: nextVisit(progress, id, correct, at) }]);
    saveProgress(p => recordRecall(p, id, correct, at));
    setChecked(undefined);
    setIndex(index + 1);
  }
  function retryMissed() {
    setQueue(results.filter(result => !result.correct).map(result => result.id));
    setResults([]);
    setIndex(0);
  }

  if (!queue.length) return <RecallEmpty nextDays={opened.nextDays} back={back} />;
  if (!lesson) return <RecallSummary results={results} retry={retryMissed} back={back} />;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-3">
        <BackButton back={back} />
        <p className="text-xs font-semibold text-muted-foreground tabular-nums" aria-label="진행">
          {index + 1} / {queue.length}
        </p>
      </div>
      <div className="mb-6 flex gap-1" aria-hidden>
        {queue.map((item, position) => (
          <span key={item} className={`h-1.5 flex-1 rounded-full ${stepTone(position, index)}`} />
        ))}
      </div>
      <p className="mb-3 text-xs font-semibold tracking-wide text-primary">
        {lesson.chapter} · {checked ? '정본과 대조' : '백지 회상'}
      </p>
      <h1
        key={`${lesson.id}:${checked !== undefined}`}
        ref={enterStep}
        tabIndex={-1}
        className="text-2xl leading-snug font-bold tracking-tight outline-none sm:text-3xl"
      >
        {lesson.title}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">관련 문제 · {exerciseTitles.get(lesson.id)}</p>
      {checked ? (
        <RecallCheck
          lesson={lesson}
          checked={checked}
          progress={progress}
          grade={correct => grade(lesson.id, checked.at, correct)}
        />
      ) : (
        <RecallAttempt
          key={lesson.id}
          lesson={lesson}
          reveal={(known, draft) => setChecked({ at: Date.now(), known, draft: draft.trim() })}
        />
      )}
    </div>
  );
}
