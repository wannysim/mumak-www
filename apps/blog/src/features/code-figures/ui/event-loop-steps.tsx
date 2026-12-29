'use client';

import { useTranslations } from 'next-intl';
import * as React from 'react';

import { Button } from '@mumak/ui/components/button';
import { cn } from '@mumak/ui/lib/utils';

import { PROGRAMS, trace, type ExampleName, type Job, type StepKind } from '../lib/event-loop';

interface EventLoopStepsProps {
  example: ExampleName;
  /** 노트의 코드 블록. Obsidian처럼 컴포넌트를 그리지 못하는 곳에서도 코드는 남는다. */
  children: React.ReactNode;
}

type Lane = 'stack' | 'micro' | 'tasks' | 'output';

/** 그 단계에서 내용이 바뀐 칸. */
const CHANGED_LANE: Partial<Record<StepKind, Lane>> = {
  log: 'output',
  timer: 'tasks',
  micro: 'micro',
  call: 'stack',
  await: 'micro',
  awaitPending: 'stack',
  settle: 'micro',
  runMicro: 'stack',
  runTask: 'stack',
};

function LanePanel({ title, items, changed }: { title: string; items: string[]; changed: boolean }) {
  return (
    <div className={cn('min-w-0 rounded-md border p-2', changed ? 'border-primary bg-accent' : 'border-border')}>
      <p className="text-xs text-muted-foreground">{title}</p>
      <ol aria-label={title} className="mt-1 min-h-14 space-y-1">
        {items.map((item, i) => (
          <li key={`${i}-${item}`} className="rounded-sm bg-muted px-1.5 py-0.5 font-mono text-xs break-keep">
            {item}
          </li>
        ))}
      </ol>
    </div>
  );
}

function EventLoopSteps({ example, children }: EventLoopStepsProps) {
  const t = useTranslations('eventLoop');
  const codeRef = React.useRef<HTMLDivElement>(null);
  const [index, setIndex] = React.useState(0);

  const steps = React.useMemo(() => trace(PROGRAMS[example]), [example]);
  const step = steps[index]!;
  const isFirst = index === 0;
  const isLast = index === steps.length - 1;
  const changedLane = CHANGED_LANE[step.kind];
  const toLabel = ({ name, resumed }: Job) => (resumed ? t('rest', { name }) : name);

  // 코드 블록은 서버가 그린 MDX라서 지금 실행하는 줄은 DOM에 직접 표시한다.
  React.useEffect(() => {
    const line = step.line ? codeRef.current?.querySelectorAll('.code-line')[step.line - 1] : undefined;
    line?.setAttribute('data-active', '');
    return () => line?.removeAttribute('data-active');
  }, [step.line]);

  return (
    <figure data-slot="event-loop-steps" className="not-prose my-6 rounded-lg border border-border p-4">
      <div
        ref={codeRef}
        className="[&_.code-line]:block [&_.code-line]:px-3 [&_.code-line[data-active]]:bg-primary/15 [&_code]:block [&_code]:w-max [&_code]:min-w-full [&_code]:p-0 [&_code]:text-xs [&_pre]:my-0 [&_pre]:px-0 [&_pre]:py-3"
      >
        {children}
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <LanePanel title={t('stack')} items={step.stack.toReversed()} changed={changedLane === 'stack'} />
        <LanePanel title={t('micro')} items={step.micro.map(toLabel)} changed={changedLane === 'micro'} />
        <LanePanel title={t('tasks')} items={step.tasks.map(toLabel)} changed={changedLane === 'tasks'} />
      </div>
      <div
        className={cn(
          'mt-2 flex items-center gap-3 rounded-md border p-2',
          changedLane === 'output' ? 'border-primary bg-accent' : 'border-border'
        )}
      >
        <span className="text-xs text-muted-foreground">{t('output')}</span>
        {/* 바뀐 내용은 아래 설명이 읽어 준다. */}
        <output aria-live="off" className="min-h-5 font-mono text-sm">
          {step.output.join(' ')}
        </output>
      </div>

      <p aria-live="polite" className="mt-3 min-h-16 text-sm">
        {t(`why.${step.kind}`, { subject: step.subject })}
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="lg"
          aria-disabled={isFirst}
          onClick={() => setIndex(current => Math.max(0, current - 1))}
          className="h-11 px-4 aria-disabled:opacity-50"
        >
          {t('previous')}
        </Button>
        <Button size="lg" className="h-11 px-4" onClick={() => setIndex(isLast ? 0 : index + 1)}>
          {isLast ? t('restart') : t('next')}
        </Button>
        <span className="ml-auto text-xs text-muted-foreground tabular-nums">
          {index} / {steps.length - 1}
        </span>
      </div>
    </figure>
  );
}

export { EventLoopSteps };
