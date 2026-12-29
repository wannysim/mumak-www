'use client';

import { useTranslations } from 'next-intl';
import * as React from 'react';

import { Button } from '@mumak/ui/components/button';

import { applyQueue, STEP, type Update } from '../lib/state-queue';

const MAX_UPDATES = 4;
const INITIAL_QUEUE: Update[] = [{ type: 'value', value: STEP }, { type: 'updater' }];

interface StateQueueProps {
  /** 노트의 설명 문장. Obsidian처럼 컴포넌트를 그리지 못하는 곳에서도 이 문장은 남는다. */
  children?: React.ReactNode;
}

function StateQueue({ children }: StateQueueProps) {
  const t = useTranslations('stateQueue');
  const [count, setCount] = React.useState(0);
  const [queue, setQueue] = React.useState(INITIAL_QUEUE);
  const [isRendered, setIsRendered] = React.useState(false);

  const results = applyQueue(count, queue);
  const next = results.at(-1) ?? count;
  const shownCount = isRendered ? next : count;
  const isFull = !isRendered && queue.length === MAX_UPDATES;

  const add = (toUpdate: (current: number) => Update) => {
    if (isFull) return;
    setCount(shownCount);
    setQueue([...(isRendered ? [] : queue), toUpdate(shownCount)]);
    setIsRendered(false);
  };
  const reset = () => {
    setCount(0);
    setQueue(INITIAL_QUEUE);
    setIsRendered(false);
  };

  return (
    <figure data-slot="state-queue" className="not-prose my-6 rounded-lg border border-border p-4">
      {children ? <figcaption className="mb-3 text-sm text-muted-foreground">{children}</figcaption> : null}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          aria-disabled={isFull}
          onClick={() => add(current => ({ type: 'value', value: current + STEP }))}
          className="h-11 px-3 font-mono text-xs aria-disabled:opacity-50"
        >
          {`setCount(count + ${STEP})`}
        </Button>
        <Button
          variant="outline"
          aria-disabled={isFull}
          onClick={() => add(() => ({ type: 'updater' }))}
          className="h-11 px-3 font-mono text-xs aria-disabled:opacity-50"
        >
          {'setCount(c => c + 1)'}
        </Button>
      </div>

      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <div className="rounded-md border border-border p-2">
          <p className="text-xs text-muted-foreground">{t('queue')}</p>
          <ol aria-label={t('queue')} className="mt-1 min-h-32 space-y-1">
            {queue.map((update, i) => (
              <li key={i} className="flex justify-between gap-2 rounded-sm bg-muted px-2 py-1 font-mono text-xs">
                <span>{update.type === 'value' ? update.value : 'c => c + 1'}</span>
                {isRendered ? <span>{`→ ${results[i]}`}</span> : null}
              </li>
            ))}
          </ol>
        </div>
        <div className="flex w-24 flex-col rounded-md border border-border p-2">
          <p className="text-xs text-muted-foreground">{t('screen')}</p>
          <output aria-label={t('screen')} aria-live="off" className="m-auto font-mono text-3xl tabular-nums">
            {shownCount}
          </output>
        </div>
      </div>

      <p aria-live="polite" className="mt-3 min-h-16 text-sm">
        {isRendered ? t('rendered', { count: next }) : t('queued', { count, size: queue.length })}
      </p>
      <div className="flex gap-2">
        <Button
          size="lg"
          aria-disabled={isRendered}
          onClick={() => setIsRendered(true)}
          className="h-11 px-4 aria-disabled:opacity-50"
        >
          {t('render')}
        </Button>
        <Button size="lg" variant="outline" onClick={reset} className="h-11 px-4">
          {t('reset')}
        </Button>
      </div>
    </figure>
  );
}

export { StateQueue };
