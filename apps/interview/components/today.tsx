import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronRight,
  Code2,
  Footprints,
  Headphones,
  MessageCircle,
  PencilLine,
  Route,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@mumak/ui/components/button';

import { codeProblems, questions, resources, topics } from '@/lib/curriculum';
import { nextStop, stopCount, weekOf } from '@/lib/interview-stops';
import {
  localDateKey,
  practiceCount,
  resumableCodeProblems,
  reviewQueue,
  understoodIds,
  type Progress,
} from '@/lib/progress';
import { recallPlan } from '@/lib/recall';
import { daysUntil } from '@/lib/spacing';

function recallStatus(recall: ReturnType<typeof recallPlan>, now: number) {
  if (recall.queue.length) {
    return recall.due ? `다시 떠올릴 그림 ${recall.due}장이 기다려요.` : '보지 않고 원리를 그려 보고, 정본과 대조해요.';
  }
  if (recall.nextDueAt === undefined) return '모든 그림을 졸업했어요.';
  const days = daysUntil(recall.nextDueAt, now);
  return `오늘 볼 그림은 다 봤어요. 다음은 ${days === 1 ? '내일이에요' : `${days}일 뒤예요`}.`;
}

function RecallCard({ progress, now, open }: { progress: Progress; now: number; open: () => void }) {
  const recall = recallPlan(progress, now);
  return (
    <section className="my-5 rounded-2xl border bg-card p-5 sm:p-6" aria-labelledby="recall-title">
      <div className="flex items-start gap-4">
        <span className="rounded-xl bg-accent p-3 text-primary">
          <PencilLine aria-hidden className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="recall-title" className="font-bold">
            백지에서 꺼내기
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{recallStatus(recall, now)}</p>
        </div>
      </div>
      <Button
        onClick={open}
        variant={recall.queue.length ? 'default' : 'outline'}
        className="mt-4 h-13 w-full rounded-xl px-6 text-base sm:w-auto"
      >
        {recall.queue.length ? `백지 회상 시작 · ${recall.queue.length}장` : '백지 회상 일정 보기'}
        <ArrowRight aria-hidden />
      </Button>
      <p className="mt-3 text-xs text-muted-foreground">
        1일, 3일, 7일, 21일 간격으로 돌아와요 · 졸업 {recall.retired} / {recall.total}
      </p>
    </section>
  );
}

export function Today({
  progress,
  minutes,
  setMinutes,
  start,
  openStop,
  openRecall,
  openCode,
  openStories,
  openReview,
}: {
  progress: Progress;
  minutes: number;
  setMinutes: (minutes: number) => void;
  start: () => void;
  openStop: (id: string) => void;
  openRecall: () => void;
  openCode: (id?: string) => void;
  openStories: () => void;
  openReview: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    const timeout = window.setTimeout(refresh, Math.max(0, midnight.getTime() - Date.now()));
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [now]);
  const todayKey = localDateKey(now);
  const week = weekOf(now);
  const stops = stopCount(progress, now);
  const weeklyCard = progress.cards?.findLast(c => weekOf(c.at) === week);
  const solved = understoodIds(progress);
  const resumable = resumableCodeProblems(progress);
  const lastGradedConcept = progress.attempts.findLast(a => questions.some(q => q.id === a.id));
  const lastId = progress.lastExplanation ?? lastGradedConcept?.id;
  const last = questions.find(q => q.id === lastId) ?? codeProblems.find(p => p.id === lastId);
  const done = questions.filter(q => solved.has(q.id)).length;
  const reviewIds = reviewQueue(progress, now);
  const reviewCount = reviewIds.length;
  const today = practiceCount(progress, todayKey);
  return (
    <div>
      <section className="relative overflow-hidden rounded-[28px] bg-sidebar-accent px-7 py-9 sm:p-10 lg:p-12">
        <div className="relative z-10 max-w-lg">
          <p className="mb-5 flex items-center gap-2 text-sm font-semibold text-primary">
            <Footprints className="size-4" aria-hidden />
            작은 연습, 다음 기회
          </p>
          <h1 className="text-[36px] leading-[1.2] font-bold tracking-[-0.045em] sm:text-5xl">
            이동 중에도,
            <br />한 문제만 더.
          </h1>
          <p className="mt-5 font-semibold">이번 주 {stops} / 3 정거장</p>
          <div className="mt-2 flex max-w-48 gap-1.5" aria-hidden>
            {[1, 2, 3].map(n => (
              <span key={n} className={`h-2 flex-1 rounded-full ${n <= stops ? 'bg-primary' : 'bg-foreground/15'}`} />
            ))}
          </div>
          <p className="mt-4 text-sm">
            질문 답변, 문제 풀이, 백지 회상 중 하나만 해도 그날 한 칸이에요. 맞고 틀림은 상관없어요. 일주일에 세 칸이면
            도착이에요.
          </p>
          <Button
            onClick={() => openStop(nextStop(progress, Date.now()).id)}
            className="mt-5 min-h-13 rounded-xl px-6 text-base"
          >
            오늘의 한 정거장 시작
            <ArrowRight aria-hidden />
          </Button>
          <div className="mt-2 flex flex-wrap gap-3">
            <Button variant="link" onClick={() => openStop('today-at-work')}>
              오늘 한 일로 연습
            </Button>
            {stops === 3 && weeklyCard && (
              <Button variant="link" onClick={() => openStop(weeklyCard.topic)}>
                보너스 · 지난 답변 다시 도전
              </Button>
            )}
          </div>
        </div>
        <svg
          viewBox="0 0 280 320"
          className="pointer-events-none absolute -right-12 -bottom-18 hidden w-72 text-primary/20 sm:block xl:right-2 xl:bottom-3 xl:w-80"
          aria-hidden
        >
          <path
            d="M18 25h120a52 52 0 0 1 0 104H98a52 52 0 0 0 0 104h125"
            fill="none"
            stroke="currentColor"
            strokeWidth="22"
          />
          <path
            d="M18 25h120a52 52 0 0 1 0 104H98a52 52 0 0 0 0 104h125"
            fill="none"
            className="stroke-card"
            strokeWidth="2"
            strokeDasharray="5 9"
          />
          <circle cx="35" cy="25" r="15" className="fill-primary stroke-sidebar-accent" strokeWidth="8" />
          <circle cx="98" cy="129" r="17" className="fill-(--panel-accent) stroke-sidebar-accent" strokeWidth="8" />
          <circle cx="223" cy="233" r="17" className="fill-foreground stroke-sidebar-accent" strokeWidth="8" />
          <text x="35" y="65" className="fill-foreground/80" fontSize="12">
            출발
          </text>
          <text x="183" y="278" className="fill-foreground/80" fontSize="12">
            다음 정거장
          </text>
        </svg>
      </section>
      <RecallCard progress={progress} now={now} open={openRecall} />
      <section className="my-5 rounded-2xl border bg-card p-5 sm:p-6" aria-label="시간을 정해 문제 풀기">
        <div>
          <p className="mb-3 text-sm font-semibold" id="duration-label">
            오늘은 얼마나 이동하나요?
          </p>
          <div
            className="inline-grid max-w-full grid-cols-3 rounded-xl border border-card/70 bg-card/55 p-1"
            role="group"
            aria-labelledby="duration-label"
          >
            {[5, 10, 15].map(n => (
              <button
                key={n}
                aria-pressed={minutes === n}
                onClick={() => setMinutes(n)}
                className={`min-h-11 min-w-11 rounded-lg px-3 text-sm font-semibold transition-colors sm:min-w-18 sm:px-5 ${minutes === n ? 'bg-card text-primary shadow-sm' : 'text-foreground/80 hover:bg-card/60'}`}
              >
                {n}분
              </button>
            ))}
          </div>
        </div>
        <Button onClick={start} className="mt-5 h-13 w-full rounded-xl px-6 text-base shadow-sm sm:w-auto">
          {progress.session ? '하던 연습 이어가기' : `${minutes}분 연습 출발`}
          <ArrowRight className="ml-5" aria-hidden />
        </Button>
        <p className="mt-3 text-xs text-foreground/80">
          {progress.session
            ? '시간을 바꾸려면 연습 화면에서 현재 연습을 마쳐 주세요.'
            : '코드 읽기부터 가볍게 · 중간에 멈춰도 괜찮아요'}
        </p>
      </section>
      {last && (
        <details key={last.id} className="my-5 rounded-xl border bg-card p-5">
          <summary className="cursor-pointer font-semibold">지난 해설 이어 읽기 · {last.title}</summary>
          {'choices' in last ? (
            <>
              <p className="mt-4">{last.prompt}</p>
              {last.code && (
                <pre className="my-3 overflow-x-auto rounded-lg bg-muted p-3">
                  <code>{last.code}</code>
                </pre>
              )}
              <p className="my-3 font-semibold">정답 · {last.choices[last.answer]}</p>
              <p>{last.explanation}</p>
              {last.followup && (
                <details className="mt-4">
                  <summary className="cursor-pointer font-semibold">면접관이 한 번 더 묻는다면</summary>
                  <p className="mt-2">{last.followup}</p>
                </details>
              )}
            </>
          ) : (
            <>
              <p className="mt-4">{last.description}</p>
              <pre className="my-3 overflow-x-auto rounded-lg bg-muted p-3">
                <code>{last.solution}</code>
              </pre>
              <p>{last.complexity}</p>
            </>
          )}
        </details>
      )}
      {resumable.length > 0 && (
        <section className="mt-7 rounded-2xl border bg-card p-5 sm:p-6" aria-labelledby="resume-code-title">
          <h2 id="resume-code-title" className="text-lg font-bold">
            코드·메모 이어가기
          </h2>
          <p className="mt-2 text-xs leading-6 text-muted-foreground">
            저장된 코드와 화이트보드 메모를 바로 열어요. 다른 기기의 초안은 서버 저장이 끝난 뒤 표시돼요.
          </p>
          <ul className="mt-3 divide-y">
            {resumable.slice(0, 3).map(problem => (
              <li key={problem.id}>
                <button
                  onClick={() => openCode(problem.id)}
                  className="flex min-h-14 w-full items-center justify-between gap-3 py-3 text-left text-sm font-semibold hover:text-primary"
                >
                  <span>{problem.title}</span>
                  <ArrowRight className="size-4 shrink-0 text-primary" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <button onClick={() => openCode()} className="mt-2 min-h-11 text-xs font-semibold text-primary underline">
            전체 코드 문제 보기
          </button>
        </section>
      )}
      <div className="my-8 grid grid-cols-3 divide-x border-y py-5">
        <div className="px-2 sm:px-5">
          <p className="text-xs text-muted-foreground">오늘의 연습</p>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {today}
            <span className="ml-1 text-xs font-normal text-muted-foreground">회</span>
          </p>
        </div>
        <div className="px-4 sm:px-7">
          <p className="text-xs text-muted-foreground">맞힌 개념</p>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {done}
            <span className="ml-1 text-xs font-normal text-muted-foreground">/ {questions.length}</span>
          </p>
        </div>
        <button onClick={openReview} className="px-4 text-left sm:px-7">
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            다시 볼 문제
            <ChevronRight className="size-3" aria-hidden />
          </p>
          <p className="mt-2 text-2xl font-bold text-primary tabular-nums">
            {reviewCount}
            <span className="ml-1 text-xs font-normal text-muted-foreground">개</span>
          </p>
        </button>
      </div>
      <div className="mb-5 flex items-end justify-between">
        <h2 className="text-lg font-bold tracking-tight">지금, 나에게 맞는 연습</h2>
        <span className="text-xs text-muted-foreground">어디서든 한 걸음</span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <button
          onClick={start}
          className="group flex items-start gap-4 rounded-2xl border bg-card p-5 text-left transition-colors hover:border-primary/40"
        >
          <span className="rounded-xl bg-accent p-3 text-primary">
            <Headphones aria-hidden className="size-5" />
          </span>
          <div className="flex-1">
            <span className="text-[11px] font-semibold text-primary">서서 가는 길 · 3–5분</span>
            <h3 className="mt-1 font-bold">읽고, 생각하고, 선택하기</h3>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">입력 없이도 익히는 React와 JavaScript</p>
          </div>
          <ArrowUpRight aria-hidden className="size-4 text-muted-foreground" />
        </button>
        <button
          onClick={() => openCode()}
          className="group flex items-start gap-4 rounded-2xl border bg-card p-5 text-left transition-colors hover:border-primary/40"
        >
          <span className="rounded-xl bg-(--warning) p-3 text-(color:--warning-foreground)">
            <Code2 aria-hidden className="size-5" />
          </span>
          <div className="flex-1">
            <span className="text-[11px] font-semibold text-(color:--warning-foreground)">
              짧게 설계 · 15–45분 구현
            </span>
            <h3 className="mt-1 font-bold">설명하며 푸는 라이브 코딩</h3>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">윈도우·연결 리스트부터 비동기 상태 처리까지</p>
          </div>
          <ArrowUpRight aria-hidden className="size-4 text-muted-foreground" />
        </button>
      </div>
      <button
        onClick={openStories}
        className="mt-3 flex w-full items-center gap-4 rounded-2xl border bg-card p-5 text-left hover:border-primary/40"
      >
        <span className="rounded-xl bg-(--success) p-3 text-(color:--success-foreground)">
          <MessageCircle aria-hidden className="size-5" />
        </span>
        <div className="flex-1">
          <h3 className="font-bold">내 경험을, 내 언어로</h3>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            이력서의 한 줄을 면접에서 들려줄 이야기로 바꿔요.
          </p>
        </div>
        <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
      </button>
      <section className="mt-10">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-bold">이번 여정의 정거장</h2>
          <Route aria-hidden className="size-4 text-muted-foreground" />
        </div>
        <div className="grid gap-5 sm:grid-cols-3">
          {topics.map((topic, i) => {
            const group = questions.filter(q => q.topic === topic);
            const count = group.filter(q => solved.has(q.id)).length;
            // A right answer that is due again is not finished: no check, a paler bar, and the count says so.
            const due = group.filter(q => solved.has(q.id) && reviewIds.includes(q.id)).length;
            return (
              <div key={topic} className="border-t-2 pt-4">
                <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="grid size-5 place-items-center rounded-full bg-foreground text-[10px] text-background">
                    {count === group.length && !due ? <Check className="size-3" aria-hidden /> : `0${i + 1}`}
                  </span>
                  {count} / {group.length} 맞힘{due > 0 && ` · 복습할 때 ${due}`}
                </div>
                <h3 className="font-semibold">{topic}</h3>
                <div className="mt-3 flex gap-1" aria-label={`${topic} ${group.length}개 중 ${count}개 맞힘`}>
                  {group.map(q => (
                    <span
                      key={q.id}
                      className={`h-1.5 flex-1 rounded-full ${solved.has(q.id) ? (reviewIds.includes(q.id) ? 'bg-primary/40' : 'bg-primary') : 'bg-border'}`}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>
      <section className="mt-10">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <Bookmark className="size-4" aria-hidden />
          곁에 두고 볼 자료
        </h2>
        {resources.map(resource => (
          <a
            key={resource.url}
            href={resource.url}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-16 items-center justify-between gap-3 border-b py-3 hover:text-primary"
          >
            <div>
              <p className="text-sm font-medium">{resource.title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{resource.description}</p>
            </div>
            <ArrowUpRight className="size-4 shrink-0" aria-hidden />
          </a>
        ))}
      </section>
      <p className="mt-6 text-[11px] leading-5 text-muted-foreground">
        문제 탭에서 기업 공개 기출을 재구성한 문제와 프론트엔드 응용 문제의 원문을 확인할 수 있어요.
      </p>
    </div>
  );
}
